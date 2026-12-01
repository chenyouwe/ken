import type { Element, SkillTag, StatusId, Vec3 } from '../types';
import type { Mod } from '../rules/stats';

export interface StatusDef {
  id: StatusId;
  name: string;
  kind: 'debuff' | 'buff';
  stacking: 'refresh' | 'stack';
  maxStacks?: number;
  dot?: Element;
  cc?: 'stop' | 'slow';
  mods?: (potency: number, stacks: number) => Mod[];
  castBonus?: { tag?: SkillTag; more?: number; crit?: number; consume: boolean };
  tint?: Vec3;
  desc: string;
}

const C = (r: number, g: number, b: number): Vec3 => [r / 255, g / 255, b / 255];
export const STATUS_TINT = {
  frost: C(150, 196, 226), fire: C(240, 158, 74), poison: C(116, 168, 90), shadow: C(74, 77, 94), stun: C(244, 190, 62),
};

const defs: StatusDef[] = [
  { id: 'burn', name: "灼烧", kind: 'debuff', stacking: 'refresh', dot: 'fire', tint: STATUS_TINT.fire, desc: "持续受到火焰伤害。" },
  { id: 'bleed', name: "流血", kind: 'debuff', stacking: 'refresh', dot: 'physical', desc: "持续受到物理伤害。" },
  { id: 'poison', name: "中毒", kind: 'debuff', stacking: 'stack', maxStacks: 5, dot: 'poison', tint: STATUS_TINT.poison, desc: "持续受到毒素伤害，可叠加。" },
  { id: 'chill', name: "寒冷", kind: 'debuff', stacking: 'stack', maxStacks: 99, cc: 'slow', tint: STATUS_TINT.frost,
    mods: (p) => [{ stat: 'moveSpeed', value: -Math.min(0.6, p), more: true }, { stat: 'attackSpeed', value: -Math.min(0.3, p / 2), more: true }],
    desc: "因寒冷而减速。寒冷叠满会冻结。" },
  { id: 'freeze', name: "冻结", kind: 'debuff', stacking: 'refresh', cc: 'stop', tint: STATUS_TINT.frost, desc: "无法移动或行动。" },
  { id: 'stun', name: "眩晕", kind: 'debuff', stacking: 'refresh', cc: 'stop', desc: "无法移动或行动。" },
  { id: 'slow', name: "减速", kind: 'debuff', stacking: 'refresh', cc: 'slow', mods: (p) => [{ stat: 'moveSpeed', value: -Math.min(0.7, p), more: true }], desc: "移动变慢。" },
  { id: 'vulnerable', name: "易伤", kind: 'debuff', stacking: 'refresh', desc: "受到的伤害提高 20%。" },
  { id: 'marked', name: "标记", kind: 'debuff', stacking: 'refresh', tint: STATUS_TINT.shadow, desc: "受到施加标记者的伤害提高。" },
  { id: 'rally', name: "振奋", kind: 'buff', stacking: 'refresh',
    mods: (p) => [{ stat: 'damageTaken', value: -p, more: true }, { stat: 'resourceGen', value: 0.4 }], desc: "受到的伤害减少，获得的决心增加。" },
  { id: 'haste', name: "急速", kind: 'buff', stacking: 'refresh',
    mods: (p) => [{ stat: 'moveSpeed', value: p }, { stat: 'attackSpeed', value: p / 2 }], desc: "移动和攻击更快。" },
  { id: 'unstoppable', name: "免控", kind: 'buff', stacking: 'refresh', desc: "免疫眩晕、冻结、寒冷和减速。" },
  { id: 'thorns', name: "铁刺", kind: 'buff', stacking: 'refresh', mods: (p) => [{ stat: 'thorns', value: p }], desc: "反伤攻击者。" },
  { id: 'brand', name: "炉火烙印", kind: 'buff', stacking: 'refresh', mods: (p) => [{ stat: 'attackSpeed', value: p }], desc: "攻击速度加快，并使敌人灼烧。" },
  { id: 'laststand', name: "背水一战", kind: 'buff', stacking: 'refresh',
    mods: () => [{ stat: 'damage', value: 0.5, more: true }, { stat: 'damageTaken', value: -0.3, more: true }], desc: "造成更多伤害，受到更少伤害。" },
  { id: 'bloodrage', name: "血怒", kind: 'buff', stacking: 'stack', maxStacks: 5,
    mods: (_p, s) => [{ stat: 'damage', value: 0.05 * s, more: true }], desc: "每层提高 5% 伤害。" },
  { id: 'hawkeye', name: "鹰眼", kind: 'buff', stacking: 'refresh', mods: (p) => [{ stat: 'critChance', value: p }], desc: "暴击更频繁。" },
  { id: 'mending', name: "恢复", kind: 'buff', stacking: 'refresh', desc: "正在恢复生命。" },
  { id: 'warded', name: "护盾", kind: 'buff', stacking: 'refresh', desc: "护盾会先于生命值吸收伤害。" },
  { id: 'overflow', name: "溢出", kind: 'buff', stacking: 'refresh', castBonus: { tag: 'core', more: 0.3, consume: true }, desc: "下一次核心技能的伤害提高 30%。" },
  { id: 'ambush', name: "伏击", kind: 'buff', stacking: 'stack', maxStacks: 3, castBonus: { more: 0.6, consume: true }, desc: "接下来的攻击伤害提高 60%。" },
  { id: 'poised', name: "沉稳", kind: 'buff', stacking: 'refresh', castBonus: { tag: 'basic', crit: 1, consume: true }, desc: "下一次基础技能必定暴击。" },
];

export const STATUSES: Record<StatusId, StatusDef> = Object.fromEntries(defs.map((d) => [d.id, d])) as Record<StatusId, StatusDef>;

export const FREEZE_AT = 1;
export const VULNERABLE_MORE = 0.2;
