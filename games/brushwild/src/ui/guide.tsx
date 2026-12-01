import { useEffect, useState } from 'preact/hooks';
import { ui, getGame, log, toast } from './store';
import { bindingLabel } from './hud';
import { skillDef } from '../game/content/classes';

function words(id: string): string {
  const g = getGame(), c = g.player.char, touch = g.touch, pad = g.input.lastDevice === 'pad';
  const basic = skillDef(c.bar[0] ?? '')?.name ?? 'your first skill';
  const second = skillDef(c.bar[1] ?? '')?.name ?? 'your second skill';
  const k = bindingLabel;
  switch (id) {
    case 'walk': return touch ? "推动摇杆走到圆圈处，也可点按地面。" : pad ? "推动左摇杆走到圆圈处。" : "点击地面走到圆圈处，也可用 WASD 移动。";
    case 'look': return touch ? "拖动画面旋转视角，双指缩放。" : pad ? "推动右摇杆旋转视角。" : "按住鼠标右键拖动来旋转视角，滚轮缩放。";
    case 'fight': return touch ? `点按大按钮，用「${basic}」攻击嫩芽怪。` : pad ? `按 ${k('interact')}，用「${basic}」攻击嫩芽怪。` : `点击嫩芽怪，用「${basic}」攻击。`;
    case 'skill': return touch ? `点按带圆环的按钮，释放「${second}」。` : `按 ${k('slot2')} 释放「${second}」。`;
    case 'bounty': return touch ? "点按守卫，在告示板上接取悬赏。" : "点击守卫，在告示板上接取悬赏。";
    case 'tip:dodge': return `地上的斜线预示即将落下的攻击。走出范围，或用${touch ? '闪避键' : k('evade')}翻滚躲开。`;
    case 'tip:tonic': return touch ? "生命不足：点按红色药瓶。" : `生命不足：按 ${k('potion')} 喝药剂。`;
    case 'tip:points': return touch ? "获得技能点：打开技能树分配。" : `获得技能点：按 ${k('skills')} 打开技能树分配。`;
    case 'tip:loot': return touch ? "找到了装备：打开物品栏穿戴。" : `找到了装备：按 ${k('inventory')} 打开物品栏，比较并穿戴。`;
    default: return '';
  }
}
const HINTS: Record<string, [string | null, string | null]> = {
  fight: [null, '.slot.act'],
  skill: ['.slot.s1', '.slot.s0'],
  'tip:tonic': ['.slot.d0', '.slot.d0'],
  'tip:dodge': ['.slot.d1', '.slot.d1'],
  'tip:points': ['#menu button:nth-child(3)', '#menu button:nth-child(3)'],
  'tip:loot': ['#menu button:nth-child(2)', '#menu button:nth-child(2)'],
};

export function GuidePlate() {
  const g = getGame();
  const msg = ui.guide.value;
  useEffect(() => {
    document.body.classList.toggle('guiding', !!msg);
    const sel = msg && HINTS[msg.id] && HINTS[msg.id][g.touch ? 1 : 0];
    const el = sel ? document.querySelector(sel) : null;
    el?.setAttribute('data-hint', '1');
    return () => el?.removeAttribute('data-hint');
  }, [msg]);
  useEffect(() => g.bus.on('guide:done', (d) => {
    if (d.quiet) return;
    if (d.skipped) log("已跳过新手指引。可从菜单重新开启。");
    else toast("你已掌握基本操作", "Esc 打开菜单，也可查看游戏玩法。", 4);
  }), []);
  if (!msg) return null;
  return (
    <section id="guide" class={`plate ${msg.tip ? 'tip' : ''}`} aria-label="接下来可以尝试">
      <div class="words">
        {!msg.tip && <div class="label">新手指引 · {(msg.index ?? 0) + 1} / {msg.total}</div>}
        <p role="status" aria-live="polite">{words(msg.id)}</p>
      </div>
      {!msg.tip && <button type="button" class="btn" aria-label="跳过新手指引" onClick={() => g.bus.emit('guide:skip')}>跳过</button>}
    </section>
  );
}

export function GuideArrow() {
  const g = getGame();
  const [arrow, setArrow] = useState<string | null>(null);
  useEffect(() => g.bus.on('frame', () => {
    const d = ui.guide.value;
    const goal = d && (d.entity || d.at);
    if (!goal) { if (arrowRef.current) setArrow((arrowRef.current = null)); return; }
    const cam = g.camera, W = g.renderer.size.cssW, H = g.renderer.size.cssH;
    const s = cam.project(goal.x, goal.y + ((goal as { height?: number }).height || 0) * 0.6, goal.z);
    if (s && s.x > 0.07 && s.x < 0.93 && s.y > 0.12 && s.y < 0.9) { if (arrowRef.current) setArrow((arrowRef.current = null)); return; }
    let dx: number, dy: number;
    if (s) { dx = (s.x - 0.5) * W; dy = (s.y - 0.5) * H; }
    else {
      const p = g.player, x = goal.x - p.x, z = goal.z - p.z, f = cam.fwd, fl = Math.hypot(f[0], f[2]) || 1;
      dx = x * cam.right[0] + z * cam.right[2]; dy = -(x * f[0] + z * f[2]) / fl;
    }
    const l = Math.hypot(dx, dy) || 1, k = Math.min((W / 2 - 46) / Math.abs(dx / l || 1e-6), (H / 2 - 46) / Math.abs(dy / l || 1e-6));
    const t = `translate(${(W / 2 + dx / l * k).toFixed(1)}px, ${(H / 2 + dy / l * k).toFixed(1)}px) translate(-50%, -50%) rotate(${Math.atan2(dy, dx).toFixed(3)}rad)`;
    if (t !== arrowRef.current) setArrow((arrowRef.current = t));
  }), []);
  if (!arrow) return null;
  return <div id="guide-arrow" aria-hidden="true" style={{ transform: arrow }}><svg viewBox="0 0 44 44"><path d="M6 22h26M22 10l12 12-12 12" fill="无" stroke="#f1ebdc" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" /><path d="M6 22h26M22 10l12 12-12 12" fill="无" stroke="#d64634" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" /></svg></div>;
}
const arrowRef: { current: string | null } = { current: null };
