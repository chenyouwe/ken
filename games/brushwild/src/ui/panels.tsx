import { venues } from '../world/venues.js';
import { useState } from 'preact/hooks';
import { ui, getGame, log, toast, closePanel, openPanel } from './store';
import { Panel, ItemCell, Icon, rarityColor, confirmThen, useTip, ItemTooltip, Choice } from './components';
import { glyph } from './icons';
import type { EquipSlot } from '../game/types';
import { ATTRS } from '../game/types';
import type { ItemInstance } from '../game/rules/items';
import { affixText, displayName, sellValue, salvageYield } from '../game/rules/items';
import { equipFromBag, unequip, sortBag, freeSlots, type Outcome } from '../game/rules/inventory';
import { AFFIX, MATERIAL, RARITY_INFO, affixValue } from '../game/content/items';
import { ATTRIBUTE_INFO, xpToNext, LEVEL_CAP, RESIST_CAP } from '../game/rules/stats';
import { DIFFICULTY } from '../game/content/monsters';
import { BOONS } from '../game/content/boons';
import { TONIC_TIERS, GAMBLE_KINDS } from '../game/systems/vendors';
import { damageScore, toughScore } from './compare';
import { BAG_SIZE } from '../game/state/character';
import { STASH_TABS } from '../game/save/store';
import { VIEWS } from '../config.js';

const pct = (v: number, d = 0) => `${(v * 100).toFixed(d)}%`;

function act(out: Outcome, ok?: string): boolean {
  const g = getGame();
  if (!out.ok) { if (out.reason) log(out.reason); g.bus.emit('deny'); return false; }
  if (ok) log(ok);
  g.player.dirty = true;
  g.playerSystem.recompile(true);
  g.bus.emit('equipment:changed');
  g.bus.emit('inventory:changed');
  g.bus.emit('ui:click');
  return true;
}

type Sel = { where: 'bag'; i: number } | { where: 'worn'; slot: EquipSlot } | null;

const DOLL: [EquipSlot, string, string][] = [
  ['helm', "头盔", 'helm'], ['amulet', "护符", 'amulet'],
  ['mainhand', "武器", 'sword'], ['chest', "胸甲", 'chest'], ['offhand', "副手", 'shield'],
  ['gloves', "手套", 'gloves'], ['legs', "护腿", 'legs'], ['ring1', "戒指", 'ring'],
  ['boots', "靴子", 'boots'], ['ring2', "戒指", 'ring'],
];

export function InventoryPanel() {
  ui.rev.value;
  const g = getGame(), c = g.player.char;
  const [sel, setSel] = useState<Sel>(null);
  const npc = ui.npc.value;
  const vendor = npc && (npc.role === 'smith' || npc.role === 'alchemist' || npc.role === 'tinker') ? npc : null;
  const stash = npc?.role === 'stash';
  const [tab] = useState(0);
  const item: ItemInstance | null = sel ? (sel.where === 'bag' ? c.bag[sel.i] : c.equipment[sel.slot] ?? null) : null;

  const useBag = (i: number) => {
    const it = c.bag[i];
    if (!it) return;
    if (stash) { act(g.vendors.deposit(i, tab)); return; }
    if (act(equipFromBag(c, i), `已装备${displayName(it)}。`)) setSel(null);
  };
  const useWorn = (slot: EquipSlot) => { if (act(unequip(c, slot))) setSel(null); };
  const sell = (i: number) => {
    const it = c.bag[i];
    if (!it) return;
    const go = () => { if (act(g.vendors.sell(i))) setSel(null); };
    if (g.settings.confirmValuable && (it.rarity === 'legendary' || it.rarity === 'unique')) confirmThen("出售这件物品？", `${displayName(it)}是${RARITY_INFO[it.rarity].name}装备。出售可得 ${sellValue(it)} 闪金，且无法购回。`, "出售", go, true);
    else go();
  };
  const salvage = (i: number) => {
    const it = c.bag[i];
    if (!it) return;
    const go = () => { if (act(g.vendors.salvage(i))) setSel(null); };
    if (g.settings.confirmValuable && (it.rarity === 'legendary' || it.rarity === 'unique')) confirmThen("要分解吗？", `${displayName(it)}将分解为${salvageYield(it).map((m) => `${MATERIAL[m.id].name} ×${m.n}`).join('、')}。分解后无法恢复。`, "分解", go, true);
    else go();
  };
  const drop = (i: number) => {
    const it = c.bag[i];
    if (!it) return;
    const go = () => { c.bag[i] = null; g.loot.discard(it); act({ ok: true }); setSel(null); };
    if (it.rarity !== 'common' && g.settings.confirmValuable) confirmThen("丢弃这件物品？", `${displayName(it)}会留在这里的地上。`, "丢弃", go);
    else go();
  };

  const onGridKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement, i = Number(t.dataset.index);
    if (!Number.isFinite(i)) return;
    const step: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 11, ArrowUp: -11 };
    if (step[e.key] !== undefined) {
      e.preventDefault();
      const n = Math.max(0, Math.min(BAG_SIZE - 1, i + step[e.key]));
      (t.parentElement!.children[n] as HTMLElement)?.focus();
    } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); drop(i); }
    else if (e.key.toLowerCase() === 'j') { const it = c.bag[i]; if (it) { it.junk = !it.junk; g.bus.emit('inventory:changed'); } }
  };

  return (
    <Panel id="inventory" title="物品栏" side="right" wide actions={<button type="button" class="btn small" onClick={() => { sortBag(c); setSel(null); g.bus.emit('inventory:changed'); }}>整理</button>}>
      <div class="doll-row">
        <div class="doll" aria-label="已装备">
          {DOLL.map(([slot, label, ghost]) => (
            <div class={`doll-slot d-${slot}`}>
              <ItemCell item={c.equipment[slot]} label={label} empty={ghost} worn selected={sel?.where === 'worn' && sel.slot === slot}
                onClick={() => setSel(c.equipment[slot] ? { where: 'worn', slot } : null)} onUse={() => useWorn(slot)} />
            </div>
          ))}
        </div>
        <div class="doll-side">
          <div class="sheet small">
            <div><span>伤害</span>{Math.round(damageScore(g.player.build))}</div>
            <div><span>韧性</span>{Math.round(toughScore(g.player.build))}</div>
            <div><span>生命</span>{g.player.maxHp}</div>
            <div><span>护甲</span>{Math.round(g.player.build.derived.armor)}</div>
          </div>
          <div class="row"><span class="coin">{c.gold} 闪金</span><span>{c.potions} {TONIC_TIERS[c.potionTier].name}</span></div>
        </div>
      </div>
      <div class="row"><div class="label">背包 · {BAG_SIZE - freeSlots(c.bag)} / {BAG_SIZE}</div>{vendor && <button type="button" class="btn small" disabled={!c.bag.some((x) => x?.junk)} onClick={() => { const n = g.vendors.sellJunk(); if (n) log(`Sold your junk for <em>${n} glint</em>.`); }}>出售杂物</button>}</div>
      <div class="bag" role="grid" aria-label="背包" onKeyDown={onGridKey}>
        {c.bag.map((it, i) => (
          <ItemCell item={it} index={i} selected={sel?.where === 'bag' && sel.i === i}
            onClick={() => { if (it) { it.fresh = false; setSel({ where: 'bag', i }); } else setSel(null); }}
            onUse={() => (vendor && vendor.role !== 'alchemist' ? sell(i) : useBag(i))} />
        ))}
      </div>
      {item && sel && (
        <div class="sel-actions" aria-label="怎么用">
          <div class="sel-name" style={{ color: rarityColor(item.rarity) }}>{displayName(item)}</div>
          <div class="btns">
            {sel.where === 'bag' && !stash && <button type="button" class="btn primary" onClick={() => useBag(sel.i)}>装备</button>}
            {sel.where === 'worn' && <button type="button" class="btn" onClick={() => useWorn(sel.slot)}>卸下</button>}
            {sel.where === 'bag' && stash && <button type="button" class="btn primary" onClick={() => { act(g.vendors.deposit(sel.i, tab)); setSel(null); }}>放入储物箱</button>}
            {sel.where === 'bag' && vendor && <button type="button" class="btn" onClick={() => sell(sel.i)}>出售 · {sellValue(item)}</button>}
            {sel.where === 'bag' && vendor && vendor.role !== 'alchemist' && <button type="button" class="btn" onClick={() => salvage(sel.i)}>分解</button>}
            {sel.where === 'bag' && <button type="button" class="btn" aria-pressed={!!item.junk} onClick={() => { item.junk = !item.junk; g.bus.emit('inventory:changed'); }}>{item.junk ? "未标为杂物" : "杂物"}</button>}
            {sel.where === 'bag' && <button type="button" class="btn" onClick={() => drop(sel.i)}>丢弃</button>}
          </div>
        </div>
      )}
      <Materials />
      <p class="hint dim">{g.touch ? "点按选择，双击穿戴。" : "点击选择，右键装备或卸下。方向键移动选中位置，J 标记杂物，Delete 丢弃。"}</p>
    </Panel>
  );
}

function Materials() {
  const c = getGame().player.char;
  const ids = Object.keys(c.materials).filter((id) => c.materials[id] > 0);
  if (!ids.length) return null;
  return (
    <div class="mats" aria-label="材料">
      {ids.map((id) => {
        const m = MATERIAL[id];
        return <span class="mat" title={m?.desc}><Icon svg={glyph(id === 'scrap' || id === 'thread' || id === 'inkstone' ? 'gem' : 'pouch', `rgb(${(m?.color ?? [200, 200, 200]).join(',')})`)} />{m?.name ?? id} ×{c.materials[id]}</span>;
      })}
    </div>
  );
}

export function CharacterPanel() {
  ui.rev.value;
  const g = getGame(), p = g.player, c = p.char, d = p.build.derived, cls = p.build.cls;
  const base = p.build.derived.attrs;
  const res = d.resist;
  const avgRes = (res.fire + res.frost + res.storm + res.poison + res.shadow) / 5;
  return (
    <Panel id="character" title="角色" side="left">
      <div class="row"><p><strong>{c.name}</strong> · 等级 {c.level} {cls.name}</p><p class="dim">{c.level >= LEVEL_CAP ? "最高等级" : `${c.xp} / ${xpToNext(c.level)} 经验`}</p></div>
      <div class="attrs">
        {ATTRS.map((a) => (
          <div class={`attr ${a === cls.primary ? 'primary' : ''}`}>
            <div><strong>{ATTRIBUTE_INFO[a].name}</strong><small>{ATTRIBUTE_INFO[a].hint}</small></div>
            <div class="val">{base[a]}</div>
          </div>
        ))}
      </div>
      <div class="label">攻击属性</div>
      <div class="sheet">
        <div><span>武器</span>{d.weapon.min}–{d.weapon.max}</div>
        <div><span>{ATTRIBUTE_INFO[cls.primary].name} 加成</span>×{d.mainMult.toFixed(2)}</div>
        <div><span>暴击几率</span>{pct(d.critChance, 1)}</div>
        <div><span>暴击伤害</span>+{pct(d.critMult - 1)}</div>
        <div><span>攻击速度</span>{pct(d.attackSpeed - 1, 1)}</div>
        <div><span>伤害加成</span>+{pct(p.build.totals.add.damage)}</div>
        <div><span>缩短冷却</span>{pct(d.cdr)}</div>
        <div><span>{cls.resource.name}</span>{d.maxResource}</div>
      </div>
      <div class="label">防御</div>
      <div class="sheet">
        <div><span>生命</span>{p.maxHp}</div>
        <div><span>生命/秒</span>{d.lifeRegen.toFixed(1)}</div>
        <div><span>护甲</span>{Math.round(d.armor)}</div>
        <div><span>翻滚</span>{pct(d.dodge, 1)}</div>
        <div><span>格挡</span>{pct(d.block)}</div>
        <div><span>承受伤害</span>{pct(d.taken)}</div>
        <div title={`火焰 ${pct(res.fire)}，寒冰 ${pct(res.frost)}，雷电 ${pct(res.storm)}，毒素 ${pct(res.poison)}，暗影 ${pct(res.shadow)}。最高可达 ${pct(RESIST_CAP)}。`}><span>抗性</span>{pct(avgRes)}</div>
        <div><span>荆棘</span>{Math.round(d.thorns)}</div>
      </div>
      <div class="label">幸运</div>
      <div class="sheet">
        <div><span>移动速度</span>{pct(d.moveSpeed - 1)}</div>
        <div><span>获得闪金</span>+{pct(d.goldFind - 1)}</div>
        <div><span>更好的战利品</span>+{pct(d.magicFind - 1)}</div>
        <div><span>经验</span>+{pct(d.xpMul - 1)}</div>
      </div>
      <Choice label="难度" hint={p.safe ? DIFFICULTY[c.difficulty].desc : "可在城镇或其他安全地点更改。"} value={c.difficulty}
        options={Object.entries(DIFFICULTY).map(([k, v]) => [k, v.name]) as [typeof c.difficulty, string][]}
        onChange={(v) => {
          if (!p.safe) { log("在城镇或其他安全地点选择难度。"); g.bus.emit('deny'); return; }
          c.difficulty = v; toast(`${DIFFICULTY[v].name}`, DIFFICULTY[v].desc, 3.4); g.bus.emit('build:changed');
        }} />
      <div class="label">旅程</div>
      <div class="sheet">
        <div><span>已击败怪物</span>{c.tally.kills}</div>
        <div><span>精英</span>{c.tally.elites}</div>
        <div><span>首领</span>{c.tally.bosses}</div>
        <div><span>已清理的地牢</span>{c.tally.dungeons}</div>
        <div><span>倒下次数</span>{c.tally.deaths}</div>
        <div><span>游戏时长</span>{Math.floor(c.played / 3600)}h {Math.floor(c.played / 60) % 60}m</div>
      </div>
    </Panel>
  );
}

export function VendorPanel() {
  ui.rev.value;
  const g = getGame(), c = g.player.char, npc = ui.npc.value;
  if (!npc) return null;
  const smith = npc.role === 'smith' || npc.role === 'tinker';
  const alch = npc.role === 'alchemist' || npc.role === 'tinker';
  const next = g.vendors.nextTonic();
  const say = (out: Outcome, ok?: string) => { if (!out.ok) { log(out.reason ?? "不可用。"); g.bus.emit('deny'); } else if (ok) log(ok); };
  const sellableMats = Object.keys(c.materials).filter((id) => !['scrap', 'thread', 'inkstone'].includes(id)).reduce((n, id) => n + (MATERIAL[id]?.value ?? 0) * c.materials[id], 0);
  return (
    <Panel id="vendor" title={`${npc.name}, ${npc.title}`} side="left">
      <p>“{npc.role === 'smith' ? "把你用不到的东西带来，我能派上用场。" : npc.role === 'alchemist' ? "药剂新鲜，价钱公道。" : "零件和药剂，童叟无欺。"}”</p>
      <div class="row"><span class="coin">{c.gold} 闪金</span><span class="dim">选择背包中的物品进行出售或分解。</span></div>
      {alch && <>
        <div class="label">药剂</div>
        <div class="offer"><strong>补充药剂</strong><small>{c.potions} / {g.player.build.derived.potionCharges} 已携带。在任意城镇可免费进行。</small>
          <button type="button" class="btn" disabled={c.potions >= g.player.build.derived.potionCharges} onClick={() => say(g.vendors.refill(), "药剂已补满。")}>补充</button></div>
        {next ? <div class="offer"><strong>炼制 {next.name}</strong><small>治疗 {next.heal} 生命值 · {Object.entries(next.needs).map(([id, n]) => `${MATERIAL[id].name} ${Math.min(c.materials[id] ?? 0, n)}/${n}`).join(', ')}</small>
          <button type="button" class="btn primary" disabled={c.gold < next.glint} onClick={() => say(g.vendors.brewTonic())}>炼制 · {next.glint}</button></div>
          : <p class="dim">药剂已经升到最高级。</p>}
        <div class="offer"><strong>出售材料</strong><small>怪物携带的所有东西。铁匠用的废料、丝线和墨石会保留。</small>
          <button type="button" class="btn" disabled={!sellableMats} onClick={() => { const n = g.vendors.sellMaterials(); if (n) log(`出售材料获得 <em>${n} 闪金</em>。`); }}>出售 · {sellableMats}</button></div>
      </>}
      {smith && <>
        <div class="label">包裹 · {g.vendors.gamblePrice()} 闪金</div>
        <p class="dim small">从所选类别中获得一件可用物品，品质随机。</p>
        <div class="gamble">
          {GAMBLE_KINDS.map((k) => <button type="button" class="btn small" disabled={c.gold < g.vendors.gamblePrice()} onClick={() => say(g.vendors.gamble(k.slot))}>{k.name}</button>)}
        </div>
        <Enchant />
      </>}
    </Panel>
  );
}

function Enchant() {
  const g = getGame(), c = g.player.char;
  const [slot, setSlot] = useState<EquipSlot | null>(null);
  const worn = (Object.keys(c.equipment) as EquipSlot[]).filter((s) => c.equipment[s] && c.equipment[s]!.rarity !== 'unique' && c.equipment[s]!.affixes.length);
  const it = slot ? c.equipment[slot] : null;
  return (
    <div class="enchant">
      <div class="label">附魔 · 更改一条装备词缀</div>
      <div class="gamble">{worn.map((s) => <button type="button" class={`btn small ${s === slot ? 'on' : ''}`} style={{ color: rarityColor(c.equipment[s]!.rarity) }} aria-pressed={s === slot} onClick={() => setSlot(s)}>{displayName(c.equipment[s]!)}</button>)}</div>
      {it && slot && <>
        <p class="dim small">消耗 {g.vendors.enchantCost(it).glint} 闪金和 {g.vendors.enchantCost(it).thread} 镀金丝线（持有 {c.materials.thread ?? 0}). Choose the line to change:</p>
        {it.affixes.map((_, i) => <EnchantLine item={it} index={i} onDo={() => { const out = g.vendors.enchant({ slot }, i); if (!out.ok) { log(out.reason!); g.bus.emit('deny'); } }} />)}
      </>}
      {!worn.length && <p class="dim small">穿戴带词缀的装备才能附魔。</p>}
    </div>
  );
}

function EnchantLine({ item, index, onDo }: { item: ItemInstance; index: number; onDo: () => void }) {
  const tip = useTip(() => <ItemTooltip item={item} compare={false} worn />, true);
  const r = item.affixes[index], a = AFFIX[r.id];
  const text = a ? affixText(a, affixValue(a, r.roll, item.ilvl), r.skill) : r.id;
  return <button type="button" class="btn line" {...tip} onClick={onDo}>更改“{text}”</button>;
}

export function StashPanel() {
  ui.rev.value;
  const g = getGame();
  const [tab, setTab] = useState(0);
  const items = g.stash[tab];
  return (
    <Panel id="stash" title="储物箱" side="left">
      <p class="dim">所有角色共用。点击物品取出，或选择背包物品存入。</p>
      <div class="tabs row" role="tablist" aria-label="储物箱分页">
        {Array.from({ length: STASH_TABS }, (_, i) => <button type="button" role="tab" aria-selected={i === tab} class={`tab ${i === tab ? 'on' : ''}`} onClick={() => setTab(i)}>Tab {i + 1}</button>)}
      </div>
      <div class="bag stash" aria-label={`储物箱第 ${tab + 1} 页`}>
        {items.map((it, i) => <ItemCell item={it} index={i} onClick={() => { if (it) act(g.vendors.withdraw(i, tab)); }} onUse={() => { if (it) act(g.vendors.withdraw(i, tab)); }} />)}
      </div>
    </Panel>
  );
}

export function BountyPanel() {
  ui.rev.value;
  const g = getGame(), j = g.player.char.journey, b = j.bounty, npc = ui.npc.value;
  if (b) {
    const done = b.have >= b.need;
    return (
      <Panel id="bounty" title={npc ? `${npc.name}的悬赏板` : "悬赏"} side="left">
        <p>“{done ? "干得好，这是你的报酬。" : "还在忙吗？完成后再回来吧。"}”</p>
        <div class="offer"><strong>{g.bounties.title(b)}</strong><small>{b.need > 1 ? `${b.have} / ${b.need} · ` : ''}奖励 {b.xp} 经验， {b.glint} 闪金</small>
          {done ? <button type="button" class="btn primary" data-autofocus onClick={() => { g.bounties.claim(); }}>领取</button>
            : <button type="button" class="btn" onClick={() => confirmThen("放弃这份悬赏？", "为这份悬赏收集到的物品会保留。", "放弃", () => g.bounties.abandon())}>放弃</button>}
        </div>
      </Panel>
    );
  }
  return (
    <Panel id="bounty" title={npc ? `${npc.name}的悬赏板` : "悬赏"} side="left">
      <p>“勇士总有活儿干。接一单吧。”</p>
      {g.bounties.offers.filter(Boolean).map((o, i) => (
        <div class="offer"><strong>{g.bounties.title(o!)}</strong><small>奖励 {o!.xp} 经验， {o!.glint} 闪金{o!.x !== undefined ? ' · 已用红色标在地图上' : ''}</small>
          <button type="button" class="btn" onClick={() => { g.bounties.accept(i); closePanel('bounty'); }}>接受</button></div>
      ))}
    </Panel>
  );
}

export function MapPanel() {
  ui.rev.value;
  const g = getGame(), p = g.player, j = p.char.journey;
  const ways = j.ways.map((w, i) => ({ w, i, d: Math.hypot(w.x - p.x, w.z - p.z) })).sort((a, b) => a.d - b.d);
  const known = Object.keys(j.known).length;
  const holes = g.overworld.sites.inRange(p.x, p.z, 700).filter((s: { kind: string; key: string }) => s.kind === 'dungeon' && j.found[s.key]);
  const lands = Object.keys(j.lands).length;
  return (
    <Panel id="map" title="地图和传送石" side="right">
      <div class="row"><p>{g.discover.count()} 处地点已发现</p><p class="dim">{known ? `另有 ${known} 处已标在地图上` : ''}</p></div>
      <div class="label">漫长旅程： {lands} / {g.discover.totalCountries} 地区</div>
      <p class="dim">{g.discover.nextMark() ? `探访 ${g.discover.nextMark()} 个地区后可获得技能点。` : "已探访所有地区。"}</p>
      {j.boon && <p>{BOONS[j.boon.id]?.name}: {BOONS[j.boon.id]?.desc}</p>}
      {g.enterVenue && <>
        <div class="label">炉泽镇地点</div>
        {venues.map(venue => {
          const horizontal = Math.abs(venue.x) < 6 ? '' : venue.x < 0 ? '西' : '东';
          const vertical = Math.abs(venue.z) < 6 ? '' : venue.z < 0 ? '北' : '南';
          return <div class="way" key={venue.id}><strong>{venue.name}</strong><small>广场{vertical}{horizontal}侧</small></div>;
        })}
      </>}
      <div class="label">已激活的传送石</div>
      {ways.map(({ w, i, d }) => (
        <div class="way"><strong>{w.name === 'Hearthmere' ? '炉泽镇' : w.name}</strong><small>{d < 12 ? "你在这里" : `距离 ${Math.round(d)} 步`}</small>
          <button type="button" class="btn" disabled={d < 12} onClick={() => { if (g.discover.travel(i)) closePanel('map'); }}>前往</button></div>
      ))}
      <p class="dim">{ways.length < 2 ? "走到传送石旁激活它。每座城镇和神龛附近都有传送石。" : "传送需要一点时间，且无法在战斗中进行。"}</p>
      {holes.length > 0 && <>
        <div class="label">已发现的地牢</div>
        {holes.map((h: { key: string; name: string; x: number; z: number }) => <div class="way"><strong>{h.name}</strong><small>{j.dungeons[h.key] ? `已清理 ${j.dungeons[h.key].cleared} 次` : "尚未清理"} · {Math.round(Math.hypot(h.x - p.x, h.z - p.z))} 步</small></div>)}
      </>}
    </Panel>
  );
}

export function JournalPanel() {
  ui.rev.value;
  const g = getGame(), c = g.player.char, j = c.journey;
  return (
    <Panel id="journal" title="日志" side="left">
      <div class="label">悬赏</div>
      <p>{j.bounty ? `${g.bounties.title(j.bounty)} — ${g.bounties.track(j.bounty)}` : "暂无悬赏。每座城镇的守卫都有悬赏告示板。"}</p>
      <div class="label">接下来做什么</div>
      <ul class="todo">
        <li>分配技能点提升实力。打开 <button type="button" class="link" onClick={() => openPanel('skills')}>技能树</button> 穿上找到的装备。</li>
        <li>探索其他城镇。每座城镇都有传送石、铁匠、炼金师、守卫和储物箱。</li>
        <li>深入墓穴和洞窟。最深处有一只墨缚者和一批宝藏。</li>
        <li>探访所有地区，完成「漫长旅程」（{Object.keys(j.lands).length} / {g.discover.totalCountries}).</li>
        <li>提高角色面板中的难度，可获得更多经验和更好的战利品。</li>
      </ul>
      <div class="label">已完成的悬赏</div>
      <p>{j.bountiesDone}</p>
    </Panel>
  );
}

export function ViewPanel() {
  const g = getGame(), cam = g.camera;
  const b = (text: string, fn: () => void) => <button type="button" class="btn" onClick={() => { fn(); g.bus.emit('ui:click'); }}>{text}</button>;
  const d = document as Document & { webkitFullscreenElement?: Element };
  return (
    <Panel id="view" title="视角" side="right">
      <div class="pair">{b("角色后方", () => Object.assign(cam.goal, { pitch: VIEWS.behind[0], distance: VIEWS.behind[1] }))}{b("俯视", () => Object.assign(cam.goal, { pitch: VIEWS.above[0], distance: VIEWS.above[1] }))}</div>
      <div class="pair">{b("向左转", () => cam.rotate(0.5, 0))}{b("向右转", () => cam.rotate(-0.5, 0))}</div>
      <div class="pair">{b("抬高视角", () => cam.rotate(0, 0.16))}{b("降低视角", () => cam.rotate(0, -0.16))}</div>
      <div class="pair">{b("拉近", () => cam.zoom(0.84))}{b("拉远", () => cam.zoom(1.19))}</div>
      {document.fullscreenEnabled && <div class="pair">{b("切换全屏", () => { (d.fullscreenElement ? d.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); })}</div>}
      <p class="dim">{g.touch ? "也可拖动画面旋转视角，双指缩放。" : "也可按住鼠标右键拖动，按 Q 和 E 旋转，滚轮缩放。"}</p>
    </Panel>
  );
}
