import type { ClassDef } from '../skills';
import { gain, heal, onCast, param, selfStatus, stat } from './helpers';

export const STRIDER: ClassDef = {
  id: 'strider',
  name: '行者',
  tagline: '守望道路的人',
  about: '善用弓、匕首和敏捷的步伐。行者可以远射或近战，消耗快速恢复的气息，翻滚避开敌人的攻击。',
  primary: 'grace',
  resource: { name: '气息', max: 100, regen: 12, startFull: true, color: '#3d7332' },
  weapons: ['bow', 'dagger'],
  offhands: ['quiver'],
  kit: 3,
  pencils: [[94 / 255, 140 / 255, 78 / 255], [214 / 255, 70 / 255, 52 / 255], [74 / 255, 77 / 255, 94 / 255]],
  start: ['quickshot', 'arrowfan'],
  gear: ['shortbow', 'jerkin'],

  skills: [
    {
      id: 'quickshot', name: "速射", category: 'basic', tags: ['basic', 'ranged', 'projectile', 'physical'], element: 'physical', icon: 'arrow',
      behavior: 'projectile', anim: 'shoot', targeting: 'direction', range: 15,
      params: { coef: 0.95, generate: 10, castTime: 0.62, speed: 28, radius: 0.35, life: 0.75, count: 1, spread: 0.07, pierce: 0 },
      desc: "射出箭矢，造成 {coef} 武器伤害。获得 {generate} 气息。",
      enhance: { desc: "箭矢额外穿透一名敌人。", effects: [param('quickshot', 'pierce', 'add', 1)] },
      upgrades: [
        { name: "双箭上弦", desc: "一次发射两支箭。", effects: [param('quickshot', 'count', 'set', 2)] },
        { name: "锋芒", desc: "速射暴击几率提高 25%。", effects: [param('quickshot', 'crit', 'add', 0.25)] },
      ],
    },
    {
      id: 'twincut', name: "双连斩", category: 'basic', tags: ['basic', 'melee', 'physical'], element: 'physical', icon: 'daggers',
      behavior: 'melee', anim: 'swing', targeting: 'enemy', range: 1.7,
      params: { coef: 0.52, generate: 12, castTime: 0.4, reach: 1.9, arc: 0.3, targets: 1, hits: 2 },
      desc: "快速斩击两次，每次造成 {coef} 武器伤害。获得 {generate} 气息。",
      enhance: { desc: "多获得 6 气息。", effects: [param('twincut', 'generate', 'add', 6)] },
      upgrades: [
        { name: "涂毒锋刃", desc: "每次斩击都使敌人在 4 秒内受到相当于本次伤害 50% 的毒素伤害。", effects: [param('twincut', 'poison', 'set', 0.5), param('twincut', 'poisonDur', 'set', 4)] },
        { name: "突刺", desc: "双连斩会先突进至最多 5 步外的敌人身边。", effects: [param('twincut', 'lunge', 'set', 5)] },
      ],
    },
    {
      id: 'arrowfan', name: "扇形箭", category: 'core', tags: ['core', 'ranged', 'projectile', 'physical'], element: 'physical', icon: 'fan',
      behavior: 'projectile', anim: 'shoot', targeting: 'direction', range: 13,
      params: { coef: 0.62, cost: 26, castTime: 0.7, speed: 24, radius: 0.35, life: 0.62, count: 5, spread: 0.16, pierce: 0 },
      desc: "扇形射出 {count} 支箭，每支造成 {coef} 武器伤害。",
      enhance: { desc: "额外发射两支箭。", effects: [param('arrowfan', 'count', 'add', 2)] },
      upgrades: [
        { name: "穿透箭扇", desc: "箭矢可穿透两名敌人。", effects: [param('arrowfan', 'pierce', 'set', 2)] },
        { name: "倒刺箭扇", desc: "箭矢使敌人减速 30%，持续 2 秒。", effects: [param('arrowfan', 'slow', 'set', 0.3), param('arrowfan', 'slowDur', 'set', 2)] },
      ],
    },
    {
      id: 'piercingshot', name: "穿透射击", category: 'core', tags: ['core', 'ranged', 'projectile', 'physical'], element: 'physical', icon: 'lance',
      behavior: 'projectile', anim: 'shoot', targeting: 'direction', range: 18,
      params: { coef: 1.8, cost: 26, castTime: 0.76, speed: 32, radius: 0.5, life: 0.8, count: 1, spread: 0.1, pierce: 99 },
      desc: "射出重箭，穿透沿途敌人并造成 {coef} 武器伤害。",
      enhance: { desc: "对易伤敌人的伤害提高 30%（乘算）。", effects: [param('piercingshot', 'moreVsVulnerable', 'set', 0.3)] },
      upgrades: [
        { name: "破防射击", desc: "使敌人易伤 3 秒。", effects: [param('piercingshot', 'vuln', 'set', 3)] },
        { name: "回响箭", desc: "片刻后射出第二支箭，造成 60% 伤害。", effects: [param('piercingshot', 'echo', 'set', 0.6)] },
      ],
    },
    {
      id: 'flurry', name: "连斩", category: 'core', tags: ['core', 'melee', 'physical'], element: 'physical', icon: 'daggers',
      behavior: 'melee', anim: 'swing', targeting: 'enemy', range: 2,
      params: { coef: 0.38, cost: 24, castTime: 0.6, reach: 2.3, arc: 0.1, targets: 4, hits: 4 },
      desc: "对前方至多 {targets} 名敌人连续斩击 {hits} 次，每次造成 {coef} 武器伤害。",
      enhance: { desc: "追加一击。", effects: [param('flurry', 'hits', 'add', 1)] },
      upgrades: [
        { name: "剧毒连斩", desc: "每次斩击都使敌人在 4 秒内受到相当于本次伤害 25% 的毒素伤害。", effects: [param('flurry', 'poison', 'set', 0.25), param('flurry', 'poisonDur', 'set', 4)] },
        { name: "裂伤连斩", desc: "每次斩击都使敌人在 4 秒内受到相当于本次伤害 40% 的流血伤害。", effects: [param('flurry', 'bleed', 'set', 0.4), param('flurry', 'bleedDur', 'set', 4)] },
      ],
    },
    {
      id: 'smokepouch', name: "烟袋", category: 'defensive', tags: ['defensive', 'area', 'shadow'], element: 'shadow', icon: 'smoke',
      behavior: 'nova', anim: 'cast', targeting: 'self', range: 0,
      params: { cooldown: 14, castTime: 0.3, radius: 3.2, coef: 0, stun: 1.5, invuln: 0.8, hasteSelf: 0.25, hasteDur: 3 },
      desc: "引爆烟袋，使 {radius} 步内敌人眩晕 {stun} 秒，你可加速撤离并免受攻击。",
      enhance: { desc: "冷却缩短 3 秒。", effects: [param('smokepouch', 'cooldown', 'add', -3)] },
      upgrades: [
        { name: "呛烟", desc: "范围内的敌人易伤 3 秒。", effects: [param('smokepouch', 'vuln', 'set', 3)] },
        { name: "恢复草药", desc: "烟雾恢复 12% 生命值。", effects: [onCast('smokepouch', heal(0.12))] },
      ],
    },
    {
      id: 'snaretrap', name: "绊索陷阱", category: 'defensive', tags: ['defensive', 'trap', 'area', 'physical'], element: 'physical', icon: 'trap',
      behavior: 'trap', anim: 'cast', targeting: 'ground', range: 9,
      params: { cooldown: 10, castTime: 0.35, radius: 2.4, arm: 0.6, duration: 15, coef: 1.2, stun: 2 },
      desc: "放置陷阱。首个靠近的敌人触发它，对 {radius} 步内所有敌人造成 {coef} 武器伤害，并定身 {stun} 秒。",
      enhance: { desc: "陷阱范围扩大 25%。", effects: [param('snaretrap', 'radius', 'mul', 1.25)] },
      upgrades: [
        { name: "毒刺", desc: "在 5 秒内附加相当于本次伤害 80% 的毒素伤害。", effects: [param('snaretrap', 'poison', 'set', 0.8), param('snaretrap', 'poisonDur', 'set', 5)] },
        { name: "轻便装置", desc: "冷却缩短 4 秒。", effects: [param('snaretrap', 'cooldown', 'add', -4)] },
      ],
    },
    {
      id: 'tumble', name: "翻滚", category: 'mobility', tags: ['mobility', 'movement'], element: 'physical', icon: 'step',
      behavior: 'dash', anim: 'lunge', targeting: 'direction', range: 5.5,
      params: { cooldown: 5, distance: 5.5, speed: 28, width: 1, coef: 0, invuln: 0.3 },
      desc: "翻滚 {distance} 步，期间短暂免受攻击。",
      enhance: { desc: "冷却缩短 1 秒。", effects: [param('tumble', 'cooldown', 'add', -1)] },
      upgrades: [
        { name: "沉稳翻滚", desc: "翻滚后的下一次基础技能必定暴击。", effects: [onCast('tumble', selfStatus('poised', 4))] },
        { name: "铁蒺藜", desc: "在起点留下铁蒺藜，使敌人减速 40%，持续 3 秒。", effects: [param('tumble', 'zoneDur', 'set', 3), param('tumble', 'zoneSlow', 'set', 0.4), param('tumble', 'radius', 'set', 2.2)] },
      ],
    },
    {
      id: 'rainofarrows', name: "箭雨", category: 'mastery', tags: ['mastery', 'ranged', 'area', 'physical'], element: 'physical', icon: 'rain',
      behavior: 'zone', anim: 'cast', targeting: 'ground', range: 13,
      params: { cost: 40, castTime: 0.4, radius: 3.4, duration: 3, tick: 0.25, coef: 0.32 },
      desc: "箭雨覆盖 {radius} 步范围，持续 {duration} 秒，每秒造成四次 {coef} 武器伤害。",
      enhance: { desc: "持续时间延长 1 秒。", effects: [param('rainofarrows', 'duration', 'add', 1)] },
      upgrades: [
        { name: "广域箭雨", desc: "覆盖范围扩大 30%。", effects: [param('rainofarrows', 'radius', 'mul', 1.3)] },
        { name: "火箭矢", desc: "箭矢使敌人灼烧。", effects: [param('rainofarrows', 'burn', 'set', 0.3), param('rainofarrows', 'burnDur', 'set', 2)] },
      ],
    },
    {
      id: 'huntersmark', name: "猎人印记", category: 'mastery', tags: ['mastery', 'shadow'], element: 'shadow', icon: 'eye',
      behavior: 'mark', anim: 'cast', targeting: 'enemy', range: 14, status: 'marked',
      params: { cooldown: 14, castTime: 0.3, duration: 8, potency: 0.3, radius: 0 },
      desc: "标记敌人 {duration} 秒，使其受到你的伤害提高 {potency}（乘算）。",
      enhance: { desc: "标记延长 4 秒。", effects: [param('huntersmark', 'duration', 'add', 4)] },
      upgrades: [
        { name: "群猎", desc: "同时标记目标 4 步内的所有敌人。", effects: [param('huntersmark', 'radius', 'set', 4)] },
        { name: "敞开的伤口", desc: "对标记敌人的伤害再提高 15%。", effects: [param('huntersmark', 'potency', 'add', 0.15)] },
      ],
    },
    {
      id: 'hundredarrows', name: "百箭齐发", category: 'ultimate', tags: ['ultimate', 'ranged', 'projectile', 'physical'], element: 'physical', icon: 'rain',
      behavior: 'zone', anim: 'cast', targeting: 'self', range: 0,
      params: { cooldown: 50, castTime: 0.4, radius: 10, duration: 3, tick: 0.12, coef: 0.5, follow: 1, volley: 1 },
      desc: "在 {duration} 秒内朝 {radius} 步内的所有敌人连续射箭，每箭造成 {coef} 武器伤害。",
      enhance: { desc: "持续时间延长 1 秒。", effects: [param('hundredarrows', 'duration', 'add', 1)] },
      upgrades: [
        { name: "冰雹", desc: "箭矢伤害提高 30%。", effects: [param('hundredarrows', 'coef', 'mul', 1.3)] },
        { name: "再次就绪", desc: "冷却缩短 12 秒。", effects: [param('hundredarrows', 'cooldown', 'add', -12)] },
      ],
    },
    {
      id: 'hawkseye', name: "鹰眼", category: 'ultimate', tags: ['ultimate', 'buff'], element: 'physical', icon: 'eye',
      behavior: 'buff', anim: 'cast', targeting: 'self', range: 0, status: 'hawkeye',
      params: { cooldown: 45, castTime: 0.3, duration: 8, potency: 0.35 },
      desc: "看透每一处破绽，暴击几率提高 {potency}，持续 {duration} 秒。",
      enhance: { desc: "持续时间延长 3 秒。", effects: [param('hawkseye', 'duration', 'add', 3)] },
      upgrades: [
        { name: "掠食者", desc: "接下来 3 次攻击还会提高 60% 伤害（乘算）。", effects: [onCast('hawkseye', selfStatus('ambush', 8, 0, 3))] },
        { name: "平稳气息", desc: "同时恢复 50 气息。", effects: [onCast('hawkseye', gain(50))] },
      ],
    },
  ],

  passives: [
    { id: 'fleetfoot', name: "健步", cluster: 'basic', max: 3, effects: [stat('moveSpeed', 0.04)], desc: "每级提高 4% 移动速度。", icon: 'boot' },
    { id: 'keeneye', name: "锐眼", cluster: 'basic', max: 3, effects: [stat('critChance', 0.03)], desc: "每级提高 3% 暴击几率。", icon: 'eye' },
    { id: 'sharpened', name: "磨利", cluster: 'core', max: 3, effects: [stat('critDamage', 0.12)], desc: "每级提高 12% 暴击伤害。", icon: 'burst' },
    { id: 'toxicology', name: "毒理学", cluster: 'core', max: 3, effects: [stat('dmgPoison', 0.1), stat('dmgDot', 0.05)], desc: "每级提高 10% 毒素伤害和 5% 持续伤害。", icon: 'drop' },
    { id: 'lightfeet', name: "轻盈步伐", cluster: 'defensive', max: 3, effects: [stat('dodge', 0.03)], desc: "每级提高 3% 闪避几率。", icon: 'step' },
    { id: 'secondwind', name: "再起", cluster: 'defensive', max: 3, effects: [stat('resourceOnKill', 5)], desc: "每级使每次击杀返还 5 气息。", icon: 'orb' },
    { id: 'closequarters', name: "近身战", cluster: 'mobility', max: 3, effects: [stat('dmgVsClose', 0.08)], desc: "每级对近处敌人的伤害提高 8%。", icon: 'fist' },
    { id: 'steadyaim', name: "稳定瞄准", cluster: 'mastery', max: 3, effects: [stat('dmgVsDistant', 0.08)], desc: "每级对远处敌人的伤害提高 8%。", icon: 'arrow' },
    { id: 'exploit', name: "弱点利用", cluster: 'mastery', max: 3, effects: [stat('dmgVsVulnerable', 0.1)], desc: "每级对易伤敌人的伤害提高 10%。", icon: 'skull' },
    { id: 'roadwise', name: "识路", cluster: 'ultimate', max: 3, effects: [stat('damage', 0.05)], desc: "每级提高 5% 伤害。", icon: 'star' },
  ],

  keys: [
    { id: 'precision', name: "精准", effects: [stat('dmgVsVulnerable', 0.2, true), stat('critChance', 0.05)], desc: "对易伤敌人的伤害提高 20%（乘算），暴击几率提高 5%。", icon: 'eye' },
    { id: 'ambusher', name: "伏击者", effects: [onCast('tumble', selfStatus('ambush', 6, 0, 3)), onCast('smokepouch', selfStatus('ambush', 6, 0, 3))], desc: "翻滚或使用烟袋后，接下来 3 次攻击伤害提高 60%（乘算）。", icon: 'smoke' },
    { id: 'venomous', name: "剧毒", effects: [{ kind: 'onHit', status: 'poison', duration: 4, potency: 0.15 }, gainKill()], desc: "每次命中会在 4 秒内附加相当于本次伤害 15% 的毒素伤害，每次击杀获得 3 气息。", icon: 'drop' },
  ],
};

function gainKill() { return { kind: 'trigger' as const, on: 'kill' as const, actions: [gain(3)] }; }
