import { useState } from 'preact/hooks';
import { ui, getGame, closePanel, log } from './store';
import { Icon, confirmThen } from './components';
import { skillIcon, glyph } from './icons';
import { bindingLabel } from './hud';
import { CLUSTERS, SKILL_MAX_RANK, type SkillDef } from '../game/content/skills';
import { buildTree, canAllocate, canRefund, clusterOpen, lockedNodes, pointsAbove, pointsEarned, pointsSpent, rankOf, refundCost, type TreeNode } from '../game/rules/tree';
import { skillDef } from '../game/content/classes';
import { BAR_SIZE } from '../game/state/character';
import type { ActionId } from '../engine/bindings';

const SLOT_ACTIONS: ActionId[] = ['slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6'];
const skillCategories = { basic: '基础', core: '核心', defensive: '防御', utility: '辅助', mastery: '精通', ultimate: '终极', mobility: '机动' };
const skillElements = { physical: '物理', fire: '火焰', frost: '寒冰', storm: '雷电', poison: '毒素', shadow: '暗影' };
const nodeKinds = { skill: '技能', key: '关键被动', enhance: '强化', upgrade: '进阶', passive: '被动' };
const PCT_KEYS = new Set(['stunChance', 'potency', 'pct', 'barrierPct', 'chill', 'slow', 'burn', 'bleed', 'poison', 'explodeCoef', 'zoneCoef', 'echo', 'crit', 'vulnChance', 'hasteSelf', 'falloff', 'implodeCoef']);
const SEC_KEYS = new Set(['duration', 'cooldown', 'stun', 'freeze', 'delay', 'vuln', 'burnDur', 'bleedDur', 'poisonDur', 'zoneDur', 'arm', 'barrierDur', 'slowDur']);

export function skillText(def: SkillDef, params: Record<string, number> | null): string {
  const P = params ?? def.params;
  return def.desc.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = P[k];
    if (v === undefined) return '?';
    if (k.startsWith('coef')) return `${Math.round(v * 100)}%`;
    if (PCT_KEYS.has(k)) return `${Math.round(v * 100)}%`;
    if (SEC_KEYS.has(k)) return `${+v.toFixed(1)}`;
    return `${+v.toFixed(1)}`;
  });
}

export function SkillTree() {
  ui.rev.value;
  const g = getGame(), p = g.player, c = p.char, cls = p.build.cls;
  const tree = buildTree(cls);
  const a = c.tree;
  const spent = pointsSpent(a), earned = pointsEarned(c.level, c.bonusPoints), left = earned - spent;
  const [sel, setSel] = useState<string>(c.bar[0] ?? cls.start[0]);
  const node = tree.nodes.get(sel)!;
  const locked = lockedNodes(tree, a);

  const changed = () => { p.dirty = true; g.playerSystem.recompile(true); g.bus.emit('tree:changed'); };
  const learn = (id: string) => {
    const v = canAllocate(tree, a, id, left);
    if (!v.ok) { log(v.reason!); g.bus.emit('deny'); return; }
    a[id] = rankOf(a, id) + 1;
    const n = tree.nodes.get(id)!;
    if (n.kind === 'skill' && a[id] === 1 && !c.bar.includes(id)) { const free = c.bar.indexOf(null); if (free >= 0) c.bar[free] = id; }
    g.bus.emit('ui:click');
    changed();
  };
  const refund = (id: string) => {
    const v = canRefund(tree, a, id, locked);
    if (!v.ok) { log(v.reason!); g.bus.emit('deny'); return; }
    const cost = refundCost(c.level);
    if (c.gold < cost) { log(`退还一点需要 ${cost} 闪金。`); g.bus.emit('deny'); return; }
    c.gold -= cost;
    a[id] = rankOf(a, id) - 1;
    if (a[id] <= 0) { delete a[id]; c.bar = c.bar.map((s) => (s === id ? null : s)); }
    changed();
  };
  const resetAll = () => {
    const cost = refundCost(c.level) * Math.max(0, spent - cls.start.length);
    confirmThen("退还所有技能点？", `退还已分配点数${cost ? `，需要 ${cost} 闪金` : ''}。快捷栏仅保留初始技能。`, "退还全部", () => {
      if (c.gold < cost) { log(`这需要 ${cost} 闪金。`); return; }
      c.gold -= cost;
      for (const k of Object.keys(a)) delete a[k];
      for (const id of cls.start) a[id] = 1;
      c.bar = c.bar.map((s) => (s && a[s] ? s : null));
      changed();
    });
  };
  const assign = (slot: number, id: string) => {
    if (!rankOf(a, id)) { log("请先学习该技能。"); g.bus.emit('deny'); return; }
    const was = c.bar.indexOf(id);
    if (was >= 0) c.bar[was] = c.bar[slot];
    c.bar[slot] = id;
    changed();
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') return;
    if (e.key === 'Backspace' || e.key === '-') { e.preventDefault(); refund(sel); }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); learn(sel); }
    else if (/^[1-6]$/.test(e.key) && node.kind === 'skill') { e.preventDefault(); assign(+e.key - 1, sel); }
  };

  return (
    <section class="overlay plate skilltree" role="dialog" aria-label={`${cls.name}的技能树`} onKeyDown={onKey}>
      <header>
        <h2>{cls.name} 技能</h2>
        <div class="head-actions">
          <span class={left > 0 ? 'points' : 'dim'} aria-live="polite">{left > 0 ? `可分配 ${left} 点` : `已分配 ${spent} 点`}</span>
          <button type="button" class="btn small" onClick={resetAll}>退还全部</button>
          <button type="button" class="x" aria-label="关闭技能树" onClick={() => closePanel('skills')}>×</button>
        </div>
      </header>
      <div class="tree-layout">
        <div class="branches">
          {CLUSTERS.map((cl) => {
            const open = clusterOpen(tree, a, cl.id);
            const ids = tree.byCluster.get(cl.id) ?? [];
            const skills = ids.filter((id) => tree.nodes.get(id)!.kind === 'skill');
            const passives = ids.filter((id) => ['passive', 'key'].includes(tree.nodes.get(id)!.kind));
            return (
              <section class={`branch ${open ? 'open' : 'shut'}`} aria-label={`${cl.name}${open ? '' : `，在前置分支分配 ${cl.req} 点后解锁`}`}>
                <h3>{cl.name}{!open && <small> · {cl.req - pointsAbove(tree, a, cl.id)} 点才能解锁</small>}</h3>
                <div class="nodes">
                  {skills.map((id) => (
                    <div class="skill-group">
                      <NodeButton node={tree.nodes.get(id)!} sel={sel} onSel={setSel} onLearn={learn} big />
                      <div class="subs">
                        <NodeButton node={tree.nodes.get(`${id}+`)!} sel={sel} onSel={setSel} onLearn={learn} />
                        <NodeButton node={tree.nodes.get(`${id}:a`)!} sel={sel} onSel={setSel} onLearn={learn} />
                        <NodeButton node={tree.nodes.get(`${id}:b`)!} sel={sel} onSel={setSel} onLearn={learn} />
                      </div>
                    </div>
                  ))}
                  {passives.map((id) => <NodeButton node={tree.nodes.get(id)!} sel={sel} onSel={setSel} onLearn={learn} />)}
                </div>
              </section>
            );
          })}
        </div>
        <aside class="detail" aria-live="polite">
          <NodeDetail node={node} onLearn={learn} onRefund={refund} onAssign={assign} left={left} />
        </aside>
      </div>
    </section>
  );
}

function NodeButton({ node, sel, onSel, onLearn, big = false }: { node: TreeNode; sel: string; onSel: (id: string) => void; onLearn: (id: string) => void; big?: boolean }) {
  const g = getGame(), c = g.player.char, tree = buildTree(g.player.build.cls);
  const r = rankOf(c.tree, node.id);
  const can = canAllocate(tree, c.tree, node.id, pointsEarned(c.level, c.bonusPoints) - pointsSpent(c.tree)).ok;
  const def = node.skill ? skillDef(node.skill) : null;
  const icon = def ? skillIcon(def.icon, def.element) : glyph(node.icon, node.kind === 'key' ? '#d64634' : '#e2bc82');
  const kind = node.kind === 'enhance' ? '+' : node.kind === 'upgrade' ? (node.id.endsWith(':a') ? 'A' : 'B') : '';
  return (
    <button type="button"
      class={`node k-${node.kind} ${big ? 'big' : ''} ${r > 0 ? 'has' : ''} ${can ? 'can' : ''} ${sel === node.id ? 'sel' : ''}`}
      aria-label={`${node.name}，${nodeKinds[node.kind]}，等级 ${r} / ${node.max}${can ? '，可学习' : ''}`}
      aria-pressed={sel === node.id}
      onClick={() => { if (sel === node.id && can) onLearn(node.id); else onSel(node.id); }}
      onDblClick={() => onLearn(node.id)}
      onFocus={() => onSel(node.id)}>
      <Icon svg={icon} />
      {kind && <span class="tag">{kind}</span>}
      {node.max > 1 && <span class="rank">{r}/{node.max}</span>}
    </button>
  );
}

function NodeDetail({ node, onLearn, onRefund, onAssign, left }: { node: TreeNode; onLearn: (id: string) => void; onRefund: (id: string) => void; onAssign: (slot: number, id: string) => void; left: number }) {
  const g = getGame(), p = g.player, c = p.char, tree = buildTree(p.build.cls);
  const r = rankOf(c.tree, node.id);
  const def = node.skill ? skillDef(node.skill) : null;
  const state = node.skill ? p.build.skills.get(node.skill) : null;
  const can = canAllocate(tree, c.tree, node.id, left);
  const back = canRefund(tree, c.tree, node.id, lockedNodes(tree, c.tree));
  const cost = refundCost(c.level);
  return (
    <div class="node-detail">
      <h3>{node.name}</h3>
      <div class="dim">{node.kind === 'skill' && def ? `${skillCategories[def.category]}技能 · ${skillElements[def.element]}` : node.kind === 'enhance' ? "强化" : node.kind === 'upgrade' ? "进阶（二选一）" : node.kind === 'key' ? "关键被动（选一项）" : "被动"}
        {node.max > 1 ? ` · 等级 ${r} / ${node.max}` : r ? ' · 已学习' : ''}</div>
      {def && node.kind === 'skill' ? <>
        <p>{skillText(def, state?.params ?? null)}</p>
        <div class="sheet small">
          {state?.params.cost ? <div><span>消耗</span>{state.params.cost} {p.build.cls.resource.name}</div> : null}
          {state?.params.generate || def.params.generate ? <div><span>奖励</span>{state?.params.generate ?? def.params.generate} {p.build.cls.resource.name}</div> : null}
          {(state?.params.cooldown ?? def.params.cooldown) ? <div><span>冷却</span>{(state?.params.cooldown ?? def.params.cooldown).toFixed(1)}s</div> : null}
          {state && state.rank > r ? <div><span>等级</span>{state.rank} ({state.rank - r} 来自装备）</div> : null}
        </div>
        {r < SKILL_MAX_RANK && <p class="dim small">每级提高 10% 伤害。</p>}
      </> : <p>{node.desc}</p>}
      <div class="pair">
        <button type="button" class="btn primary" disabled={!can.ok} onClick={() => onLearn(node.id)}>{r ? "分配一点" : "学习"}</button>
        <button type="button" class="btn" disabled={!back.ok} onClick={() => onRefund(node.id)}>退还{cost ? ` · ${cost}` : ''}</button>
      </div>
      {!can.ok && <p class="dim small">{can.reason}</p>}
      {node.kind === 'skill' && r > 0 && <>
        <div class="label">放入快捷栏</div>
        <div class="bar-slots">
          {Array.from({ length: BAR_SIZE }, (_, i) => {
            const id = c.bar[i], d = id ? skillDef(id) : null;
            return <button type="button" class={`btn slotpick ${id === node.id ? 'on' : ''}`} aria-label={`快捷栏 ${i + 1}（${bindingLabel(SLOT_ACTIONS[i])}）：${d ? d.name : '空'}`} onClick={() => onAssign(i, node.id)}>
              <b>{bindingLabel(SLOT_ACTIONS[i])}</b><span>{d ? d.name : '—'}</span>
            </button>;
          })}
        </div>
      </>}
    </div>
  );
}
