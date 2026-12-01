import type { ClassDef } from '../skills';
import { barrier, gain, onCast, onCastTag, param, selfStatus, stat } from './helpers';

export const EMBERWRIGHT: ClassDef = {
  id: 'emberwright',
  name: '炎术师',
  tagline: '古老火焰的守护者',
  about: '从空气中召唤火焰、寒霜和风暴。炎术师保持距离作战，消耗会自动恢复的专注，对成群敌人施加灼烧、冰冻和电击。',
  primary: 'mind',
  resource: { name: '专注', max: 100, regen: 8, startFull: true, color: '#48608f' },
  weapons: ['staff', 'wand'],
  offhands: ['focus'],
  kit: 2,
  pencils: [[84 / 255, 108 / 255, 156 / 255], [214 / 255, 70 / 255, 52 / 255], [226 / 255, 188 / 255, 130 / 255]],
  start: ['spark', 'emberbolt'],
  gear: ['staff', 'robe'],

  skills: [
    {
      id: 'spark', name: "火花", category: 'basic', tags: ['basic', 'ranged', 'projectile', 'storm'], element: 'storm', icon: 'spark',
      behavior: 'projectile', anim: 'cast', targeting: 'direction', range: 14,
      params: { coef: 1.0, generate: 10, castTime: 0.6, speed: 24, radius: 0.35, life: 0.7, count: 1, spread: 0.18, pierce: 0 },
      desc: "弹出火花，对首个敌人造成 {coef} 武器伤害。获得 {generate} 专注。",
      enhance: { desc: "火花额外穿透一名敌人。", effects: [param('spark', 'pierce', 'add', 1)] },
      upgrades: [
        { name: "分叉火花", desc: "扇形射出三束火花，每束造成原伤害的 60%。", effects: [param('spark', 'count', 'set', 3), param('spark', 'coef', 'mul', 0.6)] },
        { name: "电弧火花", desc: "火花额外跳向附近 2 名敌人。", effects: [param('spark', 'chain', 'set', 2)] },
      ],
    },
    {
      id: 'frostshard', name: "寒霜碎片", category: 'basic', tags: ['basic', 'ranged', 'projectile', 'frost'], element: 'frost', icon: 'shard',
      behavior: 'projectile', anim: 'cast', targeting: 'direction', range: 14,
      params: { coef: 1.02, generate: 10, castTime: 0.64, speed: 18, radius: 0.4, life: 0.8, count: 1, spread: 0.15, pierce: 0, chill: 0.22 },
      desc: "射出冰屑，造成 {coef} 武器伤害并施加 {chill} 寒冷。寒冷叠满会冻结。获得 {generate} 专注。",
      enhance: { desc: "寒冷效果增强 15%。", effects: [param('frostshard', 'chill', 'add', 0.15)] },
      upgrades: [
        { name: "碎裂", desc: "对冻结或眩晕敌人的伤害提高 40%（乘算）。", effects: [param('frostshard', 'moreVsCC', 'set', 0.4)] },
        { name: "裂片", desc: "命中时爆裂，对附近敌人造成原伤害的 40%。", effects: [param('frostshard', 'explode', 'set', 1.5), param('frostshard', 'explodeCoef', 'set', 0.4)] },
      ],
    },
    {
      id: 'emberbolt', name: "火种弹", category: 'core', tags: ['core', 'ranged', 'projectile', 'fire'], element: 'fire', icon: 'bolt',
      behavior: 'projectile', anim: 'cast', targeting: 'direction', range: 14,
      params: { coef: 2.3, cost: 26, castTime: 0.72, speed: 17, radius: 0.5, life: 0.85, count: 1, spread: 0.13, pierce: 0, explode: 1.6, explodeCoef: 0.5, burn: 0.4, burnDur: 3 },
      desc: "投出火种，命中首个敌人时爆炸，造成 {coef} 武器伤害，对周围溅射 {explodeCoef} 并使敌人灼烧。",
      enhance: { desc: "爆裂范围扩大 30%。", effects: [param('emberbolt', 'explode', 'mul', 1.3)] },
      upgrades: [
        { name: "双重余烬", desc: "同时扔出两颗稍微分开的火种。", effects: [param('emberbolt', 'count', 'set', 2)] },
        { name: "余火", desc: "灼烧伤害翻倍，持续时间延长 2 秒。", effects: [param('emberbolt', 'burn', 'mul', 2), param('emberbolt', 'burnDur', 'add', 2)] },
      ],
    },
    {
      id: 'icelance', name: "冰枪", category: 'core', tags: ['core', 'ranged', 'projectile', 'frost'], element: 'frost', icon: 'lance',
      behavior: 'projectile', anim: 'cast', targeting: 'direction', range: 16,
      params: { coef: 2.15, cost: 28, castTime: 0.74, speed: 26, radius: 0.45, life: 0.9, count: 1, spread: 0.2, pierce: 99, chill: 0.3 },
      desc: "冰枪穿透沿途敌人，造成 {coef} 武器伤害，并施加 {chill} 寒冷。",
      enhance: { desc: "对寒冷敌人的伤害提高 30%（乘算）。", effects: [param('icelance', 'moreVsChilled', 'set', 0.3)] },
      upgrades: [
        { name: "冰枪齐射", desc: "扇形射出三支冰枪，每支造成原伤害的 70%。", effects: [param('icelance', 'count', 'set', 3), param('icelance', 'coef', 'mul', 0.7)] },
        { name: "雾凇长枪", desc: "使已经寒冷的敌人冻结 1.2 秒。", effects: [param('icelance', 'freezeChilled', 'set', 1.2)] },
      ],
    },
    {
      id: 'chainlightning', name: "连锁闪电", category: 'core', tags: ['core', 'ranged', 'storm'], element: 'storm', icon: 'chain',
      behavior: 'chain', anim: 'cast', targeting: 'enemy', range: 11,
      params: { coef: 1.75, cost: 30, castTime: 0.7, jumps: 4, jumpRange: 6, falloff: 0.9 },
      desc: "雷电对一名敌人造成 {coef} 武器伤害，随后跳跃到其他 {jumps} 名敌人身上。",
      enhance: { desc: "额外跳到 2 名敌人身上。", effects: [param('chainlightning', 'jumps', 'add', 2)] },
      upgrades: [
        { name: "风暴汇聚", desc: "每次跳跃的伤害比上一次提高 15%，由递减改为递增。", effects: [param('chainlightning', 'falloff', 'set', 1.15)] },
        { name: "过载", desc: "使敌人易伤 2 秒。", effects: [param('chainlightning', 'vuln', 'set', 2)] },
      ],
    },
    {
      id: 'mend', name: "疗愈", category: 'defensive', tags: ['defensive', 'heal'], element: 'poison', icon: 'heart',
      behavior: 'heal', anim: 'cast', targeting: 'self', range: 0,
      params: { cooldown: 14, cost: 16, castTime: 0.5, pct: 0.34, duration: 3 },
      desc: "缝合伤口，在 {duration} 秒内恢复 {pct} 生命值。",
      enhance: { desc: "恢复量提高三分之一。", effects: [param('mend', 'pct', 'mul', 1.33)] },
      upgrades: [
        { name: "重置", desc: "同时解除控制并获得 2 秒免控。", effects: [onCast('mend', selfStatus('unstoppable', 2))] },
        { name: "清明", desc: "同时恢复 30 专注。", effects: [onCast('mend', gain(30))] },
      ],
    },
    {
      id: 'frostward', name: "冰霜护符", category: 'defensive', tags: ['defensive', 'area', 'frost'], element: 'frost', icon: 'snow',
      behavior: 'nova', anim: 'cast', targeting: 'self', range: 0,
      params: { cooldown: 16, castTime: 0.4, radius: 3.2, coef: 0.7, freeze: 1.2, barrierPct: 0.2, barrierDur: 5 },
      desc: "释放寒霜圆环，对 {radius} 步内的敌人造成 {coef} 武器伤害并冻结 {freeze} 秒，同时获得相当于生命值 {barrierPct} 的护盾。",
      enhance: { desc: "圆环范围扩大 25%。", effects: [param('frostward', 'radius', 'mul', 1.25)] },
      upgrades: [
        { name: "厚霜", desc: "护盾额外吸收相当于 15% 生命值的伤害。", effects: [param('frostward', 'barrierPct', 'add', 0.15)] },
        { name: "脆化", desc: "范围内的敌人易伤 3 秒。", effects: [param('frostward', 'vuln', 'set', 3)] },
      ],
    },
    {
      id: 'galestep', name: "疾风步", category: 'mobility', tags: ['mobility', 'movement', 'storm'], element: 'storm', icon: 'step',
      behavior: 'dash', anim: 'lunge', targeting: 'direction', range: 6,
      params: { cooldown: 6, distance: 6, speed: 30, width: 1.3, coef: 0, invuln: 0.35 },
      desc: "乘风移动 {distance} 步，期间免受攻击，可穿过冲锋或避开重击。",
      enhance: { desc: "移动距离增加 25%。", effects: [param('galestep', 'distance', 'mul', 1.25)] },
      upgrades: [
        { name: "离别阵风", desc: "斩过沿途敌人，造成 120% 武器伤害。", effects: [param('galestep', 'coef', 'set', 1.2)] },
        { name: "回气", desc: "恢复 15 专注。", effects: [onCast('galestep', gain(15))] },
      ],
    },
    {
      id: 'inkfall', name: "落墨", category: 'mastery', tags: ['mastery', 'area', 'fire'], element: 'fire', icon: 'meteor',
      behavior: 'blast', anim: 'cast', targeting: 'ground', range: 12,
      params: { cost: 40, castTime: 0.45, radius: 3.0, delay: 0.9, coef: 3.0, burn: 0.5, burnDur: 3, zoneDur: 3, zoneCoef: 0.25, heavy: 1 },
      desc: "召下一团火墨，片刻后落地造成 {coef} 武器伤害，并点燃地面。",
      enhance: { desc: "提前 0.3 秒落地。", effects: [param('inkfall', 'delay', 'add', -0.3)] },
      upgrades: [
        { name: "墨雨", desc: "召来三团较小的墨迹，每团造成原伤害的 55%。", effects: [param('inkfall', 'count', 'set', 3), param('inkfall', 'scatter', 'set', 2.5), param('inkfall', 'radius', 'mul', 0.7), param('inkfall', 'coef', 'mul', 0.55)] },
        { name: "焦土", desc: "燃烧地面延长 3 秒，伤害提高 50%。", effects: [param('inkfall', 'zoneDur', 'add', 3), param('inkfall', 'zoneCoef', 'mul', 1.5)] },
      ],
    },
    {
      id: 'blizzard', name: "暴风雪", category: 'mastery', tags: ['mastery', 'area', 'frost'], element: 'frost', icon: 'cloud',
      behavior: 'zone', anim: 'cast', targeting: 'ground', range: 12,
      params: { cost: 40, castTime: 0.4, radius: 4, duration: 6, tick: 0.5, coef: 0.3, chill: 0.12 },
      desc: "在 {radius} 步范围内降下持续 {duration} 秒的冰雨，每秒两次造成 {coef} 武器伤害并施加寒冷。",
      enhance: { desc: "持续时间延长 2 秒。", effects: [param('blizzard', 'duration', 'add', 2)] },
      upgrades: [
        { name: "移动风暴", desc: "风暴会跟随你。", effects: [param('blizzard', 'follow', 'set', 1)] },
        { name: "深寒", desc: "寒冷效果翻倍。", effects: [param('blizzard', 'chill', 'mul', 2)] },
      ],
    },
    {
      id: 'firestorm', name: "火焰风暴", category: 'ultimate', tags: ['ultimate', 'area', 'fire'], element: 'fire', icon: 'flame',
      behavior: 'zone', anim: 'cast', targeting: 'self', range: 0,
      params: { cooldown: 60, castTime: 0.5, radius: 5.5, duration: 8, tick: 0.5, coef: 0.55, burn: 0.3, burnDur: 2, follow: 1 },
      desc: "以火焰缠身 {duration} 秒，每秒两次对 {radius} 步内的所有敌人造成 {coef} 武器伤害并使其灼烧。",
      enhance: { desc: "冷却缩短 15 秒。", effects: [param('firestorm', 'cooldown', 'add', -15)] },
      upgrades: [
        { name: "宽幅烈焰", desc: "火焰范围扩大 30%。", effects: [param('firestorm', 'radius', 'mul', 1.3)] },
        { name: "炼狱", desc: "火焰伤害提高 40%（乘算）。", effects: [param('firestorm', 'more', 'add', 0.4)] },
      ],
    },
    {
      id: 'deepfreeze', name: "深冻", category: 'ultimate', tags: ['ultimate', 'area', 'frost'], element: 'frost', icon: 'snow',
      behavior: 'nova', anim: 'cast', targeting: 'self', range: 0,
      params: { cooldown: 55, castTime: 0.55, radius: 7, coef: 3.2, freeze: 2.5, heavy: 1 },
      desc: "让周围世界凝止，对 {radius} 步内所有敌人造成 {coef} 武器伤害并冻结 {freeze} 秒。",
      enhance: { desc: "冷却缩短 12 秒。", effects: [param('deepfreeze', 'cooldown', 'add', -12)] },
      upgrades: [
        { name: "冰川外壳", desc: "同时获得相当于 40% 生命值的护盾，持续 6 秒。", effects: [onCast('deepfreeze', barrier(0.4, 6))] },
        { name: "裂点", desc: "被命中的目标易伤 6 秒。", effects: [param('deepfreeze', 'vuln', 'set', 6)] },
      ],
    },
  ],

  passives: [
    { id: 'kindling', name: "引火", cluster: 'basic', max: 3, effects: [stat('dmgFire', 0.08)], desc: "每级提高 8% 火焰伤害。", icon: 'flame' },
    { id: 'rimecraft', name: "雾凇术", cluster: 'basic', max: 3, effects: [stat('dmgFrost', 0.08)], desc: "每级提高 8% 寒霜伤害。", icon: 'snow' },
    { id: 'stormcraft', name: "驭雷术", cluster: 'core', max: 3, effects: [stat('dmgStorm', 0.08)], desc: "每级提高 8% 风暴伤害。", icon: 'spark' },
    { id: 'deepwell', name: "深井", cluster: 'core', max: 3, effects: [stat('resourceMax', 10)], desc: "每级增加 10 点专注上限。", icon: 'orb' },
    { id: 'warding', name: "护佑", cluster: 'defensive', max: 3, effects: [stat('resistAll', 0.04)], desc: "每级提高 4% 全元素抗性。", icon: 'shield' },
    { id: 'innerfire', name: "内燃", cluster: 'defensive', max: 3, effects: [stat('barrierGen', 0.15)], desc: "你施加的护盾每级增强 15%。", icon: 'armor' },
    { id: 'quickening', name: "迅捷", cluster: 'mobility', max: 3, effects: [stat('cdr', 0.04)], desc: "每级缩短 4% 冷却时间。", icon: 'hourglass' },
    { id: 'glassmind', name: "玻璃心智", cluster: 'mastery', max: 3, effects: [stat('critDamage', 0.12)], desc: "每级提高 12% 暴击伤害。", icon: 'burst' },
    { id: 'conduit', name: "导体", cluster: 'mastery', max: 3, effects: [stat('resourceRegen', 0.1)], desc: "每级使专注恢复速度提高 10%。", icon: 'orb' },
    { id: 'elementalist', name: "元素使", cluster: 'ultimate', max: 3, effects: [stat('damage', 0.05)], desc: "每级提高 5% 伤害。", icon: 'star' },
  ],

  keys: [
    { id: 'conflagration', name: "烈焰蔓延", effects: [stat('dmgVsBurning', 0.2, true)], desc: "你对灼烧中的敌人多造成 20% 伤害（乘算）。", icon: 'flame' },
    { id: 'overflow', name: "溢出", effects: [onCastTag('core', 0.25, { do: 'refund' }, selfStatus('overflow', 8))], desc: "核心技能有 25% 几率免消耗，并使下一次核心技能伤害提高 30%（乘算）。", icon: 'orb' },
    { id: 'shatter', name: "永冻", effects: [stat('dmgVsCC', 0.25, true)], desc: "对冻结和眩晕敌人的伤害提高 25%（乘算）。", icon: 'snow' },
  ],
};
