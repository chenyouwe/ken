import type { ClassDef } from '../skills';
import { gain, heal, onCast, onHitDo, param, selfStatus, stat } from './helpers';

export const CYBORG: ClassDef = {
  id: 'cyborg',
  name: '机械人',
  tagline: '受过万般训练的人',
  about: '来自地图边缘之外，初始等级为 99，所有技能均已升满。使用激光、轨道打击和微型奇点，消耗快速恢复的算力。',
  primary: 'mind',
  resource: { name: '算力', max: 400, regen: 80, startFull: true, color: '#2fa8c8' },
  weapons: ['cannon'],
  offhands: [],
  kit: 4,
  pencils: [[70 / 255, 150 / 255, 150 / 255], [74 / 255, 77 / 255, 94 / 255], [54 / 255, 52 / 255, 60 / 255]],
  start: ['pulselaser', 'attentionbeam'],
  gear: ['armcannon', 'plating'],
  archetype: 'cyborg',
  heroName: "塔里克",
  startLevel: 99,
  bar: ['pulselaser', 'attentionbeam', 'gradientdescent', 'firewall', 'phaseshift', 'scalinglaw'],

  skills: [
    {
      id: 'pulselaser', name: "脉冲激光", category: 'basic', tags: ['basic', 'ranged', 'projectile', 'storm'], element: 'storm', icon: 'spark',
      behavior: 'projectile', anim: 'shoot', targeting: 'direction', range: 18,
      params: { coef: 2.2, generate: 30, castTime: 0.32, hitAt: 0.34, speed: 62, radius: 0.5, life: 0.36, count: 3, spread: 0.06, pierce: 99, laser: 1 },
      desc: "发射 {count} 束穿透激光，每束造成 {coef} 武器伤害。获得 {generate} 算力。",
      enhance: { desc: "额外发射两束激光。", effects: [param('pulselaser', 'count', 'add', 2)] },
      upgrades: [
        { name: "过载电芯", desc: "激光命中时爆裂，对周围造成 120% 武器伤害。", effects: [param('pulselaser', 'explode', 'set', 2.2), param('pulselaser', 'explodeCoef', 'set', 1.2)] },
        { name: "分支逻辑", desc: "激光额外跳跃至 3 名敌人。", effects: [param('pulselaser', 'chain', 'set', 3)] },
      ],
    },
    {
      id: 'rocketfist', name: "火箭拳", category: 'basic', tags: ['basic', 'melee', 'area', 'physical'], element: 'physical', icon: 'fist',
      behavior: 'melee', anim: 'swing', targeting: 'enemy', range: 3,
      params: { coef: 3.5, generate: 40, castTime: 0.36, reach: 3.4, arc: -1, targets: 12, hits: 2, heavy: 1, shock: 1 },
      desc: "火箭拳震裂地面，对 {reach} 步内所有敌人打出 {hits} 击，每击造成 {coef} 武器伤害并获得 {generate} 算力。",
      enhance: { desc: "使敌人眩晕 1 秒。", effects: [param('rocketfist', 'stun', 'set', 1)] },
      upgrades: [
        { name: "活塞连击", desc: "追加一击。", effects: [param('rocketfist', 'hits', 'add', 1)] },
        { name: "动能回收", desc: "每次命中恢复 2% 生命值。", effects: [onHitDo('rocketfist', heal(0.02))] },
      ],
    },
    {
      id: 'attentionbeam', name: "注意力光束", category: 'core', tags: ['core', 'ranged', 'area', 'storm'], element: 'storm', icon: 'lance',
      behavior: 'beam', anim: 'shoot', targeting: 'direction', range: 22,
      params: { coef: 9, cost: 40, castTime: 0.55, hitAt: 0.34, length: 22, width: 1.1, ticks: 4, gap: 0.08 },
      desc: "聚焦一道直线：长 {length} 步的光束命中沿途敌人 {ticks} 次，每次造成 {coef} 武器伤害。",
      enhance: { desc: "光束宽度翻倍。", effects: [param('attentionbeam', 'width', 'mul', 2)] },
      upgrades: [
        { name: "多头注意力", desc: "在原光束两侧额外发射两束光。", effects: [param('attentionbeam', 'heads', 'set', 3)] },
        { name: "自注意力", desc: "使敌人易伤 6 秒。", effects: [param('attentionbeam', 'vuln', 'set', 6)] },
      ],
    },
    {
      id: 'gradientdescent', name: "梯度下降", category: 'core', tags: ['core', 'ranged', 'area', 'storm'], element: 'storm', icon: 'rain',
      behavior: 'blast', anim: 'cast', targeting: 'ground', range: 16,
      params: { coef: 7, cost: 45, castTime: 0.42, radius: 2.6, delay: 0.35, count: 9, scatter: 5.5, stagger: 0.06, orbital: 1 },
      desc: "从轨道降下 {count} 次激光打击，每次对目标附近 {radius} 步范围内的所有敌人造成 {coef} 武器伤害。",
      enhance: { desc: "追加四次打击。", effects: [param('gradientdescent', 'count', 'add', 4)] },
      upgrades: [
        { name: "学习率", desc: "打击落下的频率翻倍。", effects: [param('gradientdescent', 'delay', 'mul', 0.5), param('gradientdescent', 'stagger', 'mul', 0.5)] },
        { name: "局部最小值", desc: "每次打击都会留下燃烧的弹坑，持续 3 秒。", effects: [param('gradientdescent', 'zoneDur', 'set', 3), param('gradientdescent', 'zoneFire', 'set', 1)] },
      ],
    },
    {
      id: 'tokenstorm', name: "词元风暴", category: 'core', tags: ['core', 'ranged', 'storm'], element: 'storm', icon: 'chain',
      behavior: 'chain', anim: 'cast', targeting: 'enemy', range: 16,
      params: { coef: 6, cost: 35, castTime: 0.38, jumps: 16, jumpRange: 9, falloff: 1, arcs: 1 },
      desc: "纯词元构成的雷电在最多 {jumps} 名敌人之间跳跃，每次造成 {coef} 武器伤害，威力不衰减。",
      enhance: { desc: "额外跳跃八次。", effects: [param('tokenstorm', 'jumps', 'add', 8)] },
      upgrades: [
        { name: "流式输出", desc: "使每个命中的敌人眩晕 1 秒。", effects: [param('tokenstorm', 'stun', 'set', 1)] },
        { name: "长上下文", desc: "跳跃距离翻倍。", effects: [param('tokenstorm', 'jumpRange', 'mul', 2)] },
      ],
    },
    {
      id: 'firewall', name: "防火墙", category: 'defensive', tags: ['defensive', 'area', 'physical'], element: 'physical', icon: 'shield',
      behavior: 'barrier', anim: 'cast', targeting: 'self', range: 0,
      params: { cooldown: 6, castTime: 0.25, pct: 1, duration: 8, coef: 3, radius: 4.5, hex: 1 },
      desc: "生成六边形防火墙，获得相当于生命上限的护盾，持续 {duration} 秒，同时对 {radius} 步内所有敌人造成 {coef} 武器伤害。",
      enhance: { desc: "冷却缩短 2 秒。", effects: [param('firewall', 'cooldown', 'add', -2)] },
      upgrades: [
        { name: "零信任", desc: "同时获得免控，持续 8 秒。", effects: [onCast('firewall', selfStatus('unstoppable', 8))] },
        { name: "自动修复", desc: "同时恢复 30% 生命值。", effects: [onCast('firewall', heal(0.3))] },
      ],
    },
    {
      id: 'hallucination', name: "幻觉", category: 'defensive', tags: ['defensive', 'area', 'shadow'], element: 'shadow', icon: 'eye',
      behavior: 'nova', anim: 'cast', targeting: 'self', range: 0,
      params: { cooldown: 8, castTime: 0.3, radius: 9, coef: 2.5, stun: 3, vuln: 6, glitch: 1 },
      desc: "用自信满满的胡话扰乱 {radius} 步内的敌人，造成 {coef} 武器伤害，并使其眩晕 {stun} 秒、易伤 {vuln} 秒。",
      enhance: { desc: "射程增加 4 步。", effects: [param('hallucination', 'radius', 'add', 4)] },
      upgrades: [
        { name: "妄言", desc: "接着释放威力相同的第二波攻击。", effects: [param('hallucination', 'echo', 'set', 1)] },
        { name: "提示注入", desc: "恢复 100 算力。", effects: [onCast('hallucination', gain(100))] },
      ],
    },
    {
      id: 'phaseshift', name: "相位跃迁", category: 'mobility', tags: ['mobility', 'movement', 'area', 'storm'], element: 'storm', icon: 'leap',
      behavior: 'leap', anim: 'lunge', targeting: 'ground', range: 14,
      params: { cooldown: 2.5, distance: 14, air: 0.24, radius: 4.5, coef: 6, pillar: 1 },
      desc: "相位穿越至最多 {distance} 步外，落地时化为雷电，对 {radius} 步内所有敌人造成 {coef} 武器伤害。",
      enhance: { desc: "冷却缩短 1 秒。", effects: [param('phaseshift', 'cooldown', 'add', -1)] },
      upgrades: [
        { name: "曲速核心", desc: "获得急速，速度提高 50%，持续 4 秒。", effects: [onCast('phaseshift', selfStatus('haste', 4, 0.5))] },
        { name: "量子隧穿", desc: "落地伤害提高 50%。", effects: [param('phaseshift', 'coef', 'mul', 1.5)] },
      ],
    },
    {
      id: 'droneswarm', name: "无人机群", category: 'mastery', tags: ['mastery', 'ranged', 'projectile', 'storm'], element: 'storm', icon: 'orb',
      behavior: 'zone', anim: 'cast', targeting: 'self', range: 0,
      params: { cooldown: 12, castTime: 0.3, radius: 14, duration: 8, tick: 0.07, coef: 1.8, follow: 1, volley: 1, laser: 1, drones: 4, speed: 55, life: 0.45, pierce: 2 },
      desc: "部署 {drones} 台战斗无人机，持续 {duration} 秒。它们向 {radius} 步内所有敌人发射激光，每束造成 {coef} 武器伤害。",
      enhance: { desc: "无人机多停留 4 秒。", effects: [param('droneswarm', 'duration', 'add', 4)] },
      upgrades: [
        { name: "群体智能", desc: "无人机射击频率翻倍。", effects: [param('droneswarm', 'tick', 'mul', 0.5)] },
        { name: "爆破载荷", desc: "无人机的激光爆裂，对周围造成 80% 武器伤害。", effects: [param('droneswarm', 'explode', 'set', 1.8), param('droneswarm', 'explodeCoef', 'set', 0.8)] },
      ],
    },
    {
      id: 'overclock', name: "超频", category: 'mastery', tags: ['mastery', 'buff', 'storm'], element: 'storm', icon: 'charge',
      behavior: 'buff', anim: 'cast', targeting: 'self', range: 0, status: 'hawkeye',
      params: { cooldown: 15, castTime: 0.25, duration: 10, potency: 0.5, sigil: 1 },
      desc: "将所有核心推过极限，暴击几率提高 {potency}，持续 {duration} 秒。",
      enhance: { desc: "同时获得急速，速度提高 40%，持续 10 秒。", effects: [onCast('overclock', selfStatus('haste', 10, 0.4))] },
      upgrades: [
        { name: "液冷", desc: "重置所有冷却时间。", effects: [onCast('overclock', { do: 'cooldowns', seconds: 99 })] },
        { name: "涡轮增压", desc: "接下来 3 次攻击伤害提高 60%（乘算）。", effects: [onCast('overclock', selfStatus('ambush', 10, 0, 3))] },
      ],
    },
    {
      id: 'singularity', name: "奇点", category: 'mastery', tags: ['mastery', 'area', 'shadow'], element: 'shadow', icon: 'spiral',
      behavior: 'zone', anim: 'cast', targeting: 'ground', range: 14,
      params: { cooldown: 10, castTime: 0.4, radius: 7, duration: 3.5, tick: 0.15, coef: 1.6, pull: 7, implode: 1, implodeCoef: 30 },
      desc: "打开持续 {duration} 秒的微型奇点，将 {radius} 步内的敌人吸入并造成 {coef} 武器伤害，坍缩时再造成 {implodeCoef} 武器伤害。",
      enhance: { desc: "从远 3 步处吸引敌人。", effects: [param('singularity', 'radius', 'add', 3)] },
      upgrades: [
        { name: "事件视界", desc: "范围内的敌人无法移动。", effects: [param('singularity', 'stun', 'set', 0.3)] },
        { name: "霍金辐射", desc: "坍缩伤害翻倍。", effects: [param('singularity', 'implodeCoef', 'mul', 2)] },
      ],
    },
    {
      id: 'scalinglaw', name: "缩放定律", category: 'ultimate', tags: ['ultimate', 'ranged', 'area', 'storm'], element: 'storm', icon: 'meteor',
      behavior: 'blast', anim: 'cast', targeting: 'ground', range: 18,
      params: { cooldown: 12, castTime: 0.5, radius: 11, delay: 1.1, count: 1, coef: 80, heavy: 1, orbital: 2 },
      desc: "算力越多，打击越强。召来宽 {radius} 步的轨道激光，对下方所有敌人造成 {coef} 武器伤害。",
      enhance: { desc: "冷却缩短 4 秒。", effects: [param('scalinglaw', 'cooldown', 'add', -4)] },
      upgrades: [
        { name: "涌现能力", desc: "紧接着追加一次半威力攻击。", effects: [param('scalinglaw', 'echo', 'set', 0.5)] },
        { name: "苦涩教训", desc: "打击的伤害提高 50%。", effects: [param('scalinglaw', 'coef', 'mul', 1.5)] },
      ],
    },
  ],

  passives: [
    { id: 'titanium', name: "钛合金骨架", cluster: 'basic', max: 3, effects: [stat('armorPct', 0.2)], desc: "每级提高 20% 护甲。", icon: 'armor' },
    { id: 'uplink', name: "神经上行链", cluster: 'basic', max: 3, effects: [stat('critChance', 0.05)], desc: "每级提高 5% 暴击几率。", icon: 'eye' },
    { id: 'overvolt', name: "过压", cluster: 'core', max: 3, effects: [stat('critDamage', 0.3)], desc: "每级提高 30% 暴击伤害。", icon: 'burst' },
    { id: 'pretrained', name: "预训练权重", cluster: 'core', max: 3, effects: [stat('damage', 0.15)], desc: "每级提高 15% 伤害。", icon: 'star' },
    { id: 'selfrepair', name: "自我修复", cluster: 'defensive', max: 3, effects: [stat('lifePct', 0.15)], desc: "每级提高 15% 生命上限。", icon: 'heart' },
    { id: 'heatsinks', name: "散热片", cluster: 'defensive', max: 3, effects: [stat('cdr', 0.08)], desc: "每级使冷却恢复快 8%。", icon: 'hourglass' },
    { id: 'servos', name: "伺服机械腿", cluster: 'mobility', max: 3, effects: [stat('moveSpeed', 0.08)], desc: "每级提高 8% 移动速度。", icon: 'boot' },
    { id: 'fusion', name: "聚变核心", cluster: 'mastery', max: 3, effects: [stat('resourceMax', 50)], desc: "每级增加 50 点算力上限。", icon: 'orb' },
    { id: 'zeroday', name: "零日", cluster: 'mastery', max: 3, effects: [stat('dmgVsVulnerable', 0.2)], desc: "每级对易伤敌人的伤害提高 20%。", icon: 'skull' },
    { id: 'alignment', name: "校准", cluster: 'ultimate', max: 3, effects: [stat('dmgUltimate', 0.25)], desc: "每级提高 25% 终极技能伤害。", icon: 'spark' },
  ],

  keys: [
    { id: 'emergent', name: "涌现行为", effects: [stat('damage', 0.5, true)], desc: "你的伤害提高 50%（乘算）。", icon: 'star' },
    { id: 'experts', name: "混合专家", effects: [stat('critChance', 0.15), stat('critDamage', 1)], desc: "暴击几率提高 15%，暴击伤害提高 100%。", icon: 'burst' },
    { id: 'context', name: "无限上下文", effects: [stat('cdr', 0.3), stat('resourceMax', 200)], desc: "冷却恢复快 30%，算力上限增加 200。", icon: 'hourglass' },
  ],
};
