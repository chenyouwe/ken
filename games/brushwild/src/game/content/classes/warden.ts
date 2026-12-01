import type { ClassDef } from '../skills';
import { barrier, gain, heal, onCast, onHitDo, onKill, param, selfStatus, stat } from './helpers';

export const WARDEN: ClassDef = {
  id: 'warden',
  name: '守卫',
  tagline: '守护炉火的盾牌',
  about: '以钢铁和毅力近身作战。守卫在攻击或受到攻击时积攒决心，再消耗决心挥击周围的敌人。',
  primary: 'might',
  resource: { name: '决心', max: 100, regen: 0, startFull: false, onHurt: 1.2, decay: [6, 4], color: '#b3341f' },
  weapons: ['sword', 'axe', 'mace', 'greatsword', 'greataxe'],
  offhands: ['shield'],
  kit: 0,
  pencils: [[214 / 255, 70 / 255, 52 / 255], [84 / 255, 108 / 255, 156 / 255], [122 / 255, 62 / 255, 44 / 255]],
  start: ['strike', 'cleave'],
  gear: ['sword', 'jerkin'],

  skills: [
    {
      id: 'strike', name: "挥击", category: 'basic', tags: ['basic', 'melee', 'physical'], element: 'physical', icon: 'slash',
      behavior: 'melee', anim: 'swing', targeting: 'enemy', range: 1.7,
      params: { coef: 0.95, generate: 12, castTime: 0.42, reach: 1.9, arc: 0.3, targets: 1, hits: 1 },
      desc: "快速挥击，造成 {coef} 武器伤害，获得 {generate} 决心。",
      enhance: { desc: "多获得 4 决心，每次命中恢复 1% 生命值。", effects: [param('strike', 'generate', 'add', 4), onHitDo('strike', heal(0.01))] },
      upgrades: [
        { name: "破甲挥击", desc: "挥击使敌人易伤 2 秒。", effects: [param('strike', 'vuln', 'set', 2)] },
        { name: "横扫挥击", desc: "挥击命中前方大范围内的所有敌人。", effects: [param('strike', 'targets', 'set', 8), param('strike', 'arc', 'set', -0.2)] },
      ],
    },
    {
      id: 'bash', name: "盾击", category: 'basic', tags: ['basic', 'melee', 'physical'], element: 'physical', icon: 'shield',
      behavior: 'melee', anim: 'swing', targeting: 'enemy', range: 1.6,
      params: { coef: 0.75, generate: 10, castTime: 0.46, reach: 1.8, arc: 0.3, targets: 1, hits: 1, stun: 1, stunChance: 0.25, knock: 1.5 },
      desc: "重击敌人，造成 {coef} 武器伤害，并有 {stunChance} 几率眩晕 {stun} 秒。获得 {generate} 决心。",
      enhance: { desc: "眩晕几率提高 20%。", effects: [param('bash', 'stunChance', 'add', 0.2)] },
      upgrades: [
        { name: "击退盾击", desc: "盾击将敌人远远击退。", effects: [param('bash', 'knock', 'set', 7)] },
        { name: "守势盾击", desc: "每次盾击获得相当于 4% 生命值的护盾，持续 3 秒。", effects: [onCast('bash', barrier(0.04, 3))] },
      ],
    },
    {
      id: 'cleave', name: "顺劈", category: 'core', tags: ['core', 'melee', 'area', 'physical'], element: 'physical', icon: 'cleave',
      behavior: 'melee', anim: 'swing', targeting: 'direction', range: 2.6,
      params: { coef: 1.6, cost: 30, castTime: 0.48, hitAt: 0.5, reach: 3.0, arc: 0, targets: 12, hits: 1, knock: 1.8, heavy: 1 },
      desc: "横扫前方所有敌人，造成 {coef} 武器伤害。",
      enhance: { desc: "顺劈距离增加 20%。", effects: [param('cleave', 'reach', 'mul', 1.2)] },
      upgrades: [
        { name: "撕裂顺劈", desc: "命中使敌人在 4 秒内受到相当于本次伤害 60% 的流血伤害。", effects: [param('cleave', 'bleed', 'set', 0.6), param('cleave', 'bleedDur', 'set', 4)] },
        { name: "环斩", desc: "顺劈改为攻击身周一圈，伤害降低 10%。", effects: [param('cleave', 'arc', 'set', -1), param('cleave', 'coef', 'mul', 0.9)] },
      ],
    },
    {
      id: 'whirl', name: "旋风斩", category: 'core', tags: ['core', 'melee', 'area', 'physical'], element: 'physical', icon: 'spiral',
      behavior: 'nova', anim: 'swing', targeting: 'self', range: 0,
      params: { coef: 1.25, cost: 32, castTime: 0.5, hitAt: 0.5, radius: 2.7, knock: 1 },
      desc: "挥舞武器旋转，对身周所有敌人造成 {coef} 武器伤害。",
      enhance: { desc: "旋风斩范围扩大 25%。", effects: [param('whirl', 'radius', 'mul', 1.25)] },
      upgrades: [
        { name: "风暴之眼", desc: "旋风斩把敌人吸向你。", effects: [param('whirl', 'pull', 'set', 1), param('whirl', 'knock', 'set', 0)] },
        { name: "再起", desc: "旋风斩每击中一名敌人，返还 4 决心。", effects: [param('whirl', 'genPerHit', 'add', 4)] },
      ],
    },
    {
      id: 'rally', name: "鼓舞战吼", category: 'defensive', tags: ['defensive', 'shout', 'buff'], element: 'physical', icon: 'horn',
      behavior: 'buff', anim: 'cast', targeting: 'self', range: 0, status: 'rally',
      params: { cooldown: 18, castTime: 0.4, duration: 6, potency: 0.2 },
      desc: "战吼使你在 {duration} 秒内少受 {potency} 伤害，并多获得 40% 决心。",
      enhance: { desc: "冷却缩短 4 秒。", effects: [param('rally', 'cooldown', 'add', -4)] },
      upgrades: [
        { name: "激励战吼", desc: "同时恢复 15% 生命值。", effects: [onCast('rally', heal(0.15))] },
        { name: "迅捷战吼", desc: "同时获得急速，速度提高 20%，持续 6 秒。", effects: [onCast('rally', selfStatus('haste', 6, 0.2))] },
      ],
    },
    {
      id: 'ironhide', name: "铁肤", category: 'defensive', tags: ['defensive', 'buff'], element: 'physical', icon: 'armor',
      behavior: 'barrier', anim: 'cast', targeting: 'self', range: 0,
      params: { cooldown: 16, castTime: 0.35, pct: 0.25, duration: 5 },
      desc: "像树皮一样硬化，获得相当于生命值 {pct} 的护盾，持续 {duration} 秒。",
      enhance: { desc: "护盾额外吸收相当于 10% 生命值的伤害。", effects: [param('ironhide', 'pct', 'add', 0.1)] },
      upgrades: [
        { name: "铁刺", desc: "护盾生效时，将受到的一半伤害返还给攻击者。", effects: [onCast('ironhide', selfStatus('thorns', 5, 0.5))] },
        { name: "不挠", desc: "获得免控，持续 5 秒。", effects: [onCast('ironhide', selfStatus('unstoppable', 5))] },
      ],
    },
    {
      id: 'leap', name: "跃击", category: 'mobility', tags: ['mobility', 'movement', 'area', 'physical'], element: 'physical', icon: 'leap',
      behavior: 'leap', anim: 'lunge', targeting: 'ground', range: 8,
      params: { cooldown: 12, castTime: 0.55, distance: 8, radius: 2.6, coef: 1.1, knock: 2 },
      desc: "跳向最多 {distance} 步外的地点，落地时对周围造成 {coef} 武器伤害。",
      enhance: { desc: "冷却缩短 3 秒。", effects: [param('leap', 'cooldown', 'add', -3)] },
      upgrades: [
        { name: "撼地者", desc: "落地使敌人眩晕 1.5 秒。", effects: [param('leap', 'stun', 'set', 1.5)] },
        { name: "碾压落地", desc: "落地使敌人易伤 3 秒。", effects: [param('leap', 'vuln', 'set', 3)] },
      ],
    },
    {
      id: 'charge', name: "冲锋", category: 'mobility', tags: ['mobility', 'movement', 'physical'], element: 'physical', icon: 'charge',
      behavior: 'dash', anim: 'lunge', targeting: 'direction', range: 9,
      params: { cooldown: 10, distance: 9, speed: 24, width: 1.3, coef: 0.8, knock: 4, invuln: 0.3 },
      desc: "向前猛冲 {distance} 步，击开沿途敌人并造成 {coef} 武器伤害。",
      enhance: { desc: "冷却缩短 2 秒。", effects: [param('charge', 'cooldown', 'add', -2)] },
      upgrades: [
        { name: "直冲", desc: "冲锋获得 20 决心。", effects: [param('charge', 'generate', 'add', 20)] },
        { name: "冲城槌", desc: "冲锋伤害翻倍。", effects: [param('charge', 'coef', 'mul', 2)] },
      ],
    },
    {
      id: 'earthsplitter', name: "裂地者", category: 'mastery', tags: ['mastery', 'area', 'physical'], element: 'physical', icon: 'quake',
      behavior: 'blast', anim: 'swing', targeting: 'ground', range: 7,
      params: { cooldown: 9, castTime: 0.5, radius: 3.0, delay: 0.45, coef: 2.4, knock: 2, heavy: 1 },
      desc: "使瞄准地点的地面裂开，片刻后爆裂造成 {coef} 武器伤害。",
      enhance: { desc: "爆裂范围扩大 20%。", effects: [param('earthsplitter', 'radius', 'mul', 1.2)] },
      upgrades: [
        { name: "碎裂地面", desc: "地面保持碎裂 4 秒，使敌人减速 40%。", effects: [param('earthsplitter', 'zoneDur', 'set', 4), param('earthsplitter', 'zoneSlow', 'set', 0.4)] },
        { name: "余震", desc: "地面再次爆裂，造成原伤害的 60%。", effects: [param('earthsplitter', 'echo', 'set', 0.6)] },
      ],
    },
    {
      id: 'brand', name: "炉火烙印", category: 'mastery', tags: ['mastery', 'buff', 'fire'], element: 'fire', icon: 'flame',
      behavior: 'buff', anim: 'cast', targeting: 'self', range: 0, status: 'brand',
      params: { cooldown: 20, castTime: 0.4, duration: 8, potency: 0.2 },
      desc: "点燃武器，持续 {duration} 秒。攻击速度提高 {potency}，命中使敌人灼烧。",
      enhance: { desc: "持续时间延长 4 秒。", effects: [param('brand', 'duration', 'add', 4)] },
      upgrades: [
        { name: "灼热烙印", desc: "对灼烧敌人的伤害提高 15%（乘算）。", effects: [stat('dmgVsBurning', 0.15, true)] },
        { name: "锐利烙印", desc: "烙印同时给予鹰眼，暴击几率提高 10%，持续 10 秒。", effects: [onCast('brand', selfStatus('hawkeye', 10, 0.1))] },
      ],
    },
    {
      id: 'laststand', name: "背水一战", category: 'ultimate', tags: ['ultimate', 'buff'], element: 'physical', icon: 'banner',
      behavior: 'buff', anim: 'cast', targeting: 'self', range: 0, status: 'laststand',
      params: { cooldown: 60, castTime: 0.5, duration: 10, potency: 1 },
      desc: "稳住脚步。在 {duration} 秒内造成的伤害提高 50%（乘算），受到的伤害降低 30%。",
      enhance: { desc: "冷却缩短 15 秒。", effects: [param('laststand', 'cooldown', 'add', -15)] },
      upgrades: [
        { name: "不死", desc: "同时恢复 30% 生命值。", effects: [onCast('laststand', heal(0.3))] },
        { name: "无尽", desc: "持续时间延长 5 秒。", effects: [param('laststand', 'duration', 'add', 5)] },
      ],
    },
    {
      id: 'avalanche', name: "雪崩", category: 'ultimate', tags: ['ultimate', 'area', 'physical'], element: 'physical', icon: 'meteor',
      behavior: 'blast', anim: 'swing', targeting: 'self', range: 0,
      params: { cooldown: 50, castTime: 0.55, radius: 2.5, delay: 0.5, coef: 2.6, count: 6, scatter: 5, stagger: 0.22, knock: 2, heavy: 1 },
      desc: "召来 {count} 块巨石砸向周围，每块造成 {coef} 武器伤害。",
      enhance: { desc: "额外落下两块巨石。", effects: [param('avalanche', 'count', 'add', 2)] },
      upgrades: [
        { name: "眩晕落石", desc: "每块巨石使敌人眩晕 2 秒。", effects: [param('avalanche', 'stun', 'set', 2)] },
        { name: "磨刀石", desc: "每块巨石使敌人易伤 4 秒。", effects: [param('avalanche', 'vuln', 'set', 4)] },
      ],
    },
  ],

  passives: [
    { id: 'toughskin', name: "厚皮", cluster: 'basic', max: 3, effects: [stat('lifePct', 0.04)], desc: "每级提高 4% 生命上限。", icon: 'heart' },
    { id: 'quickhands', name: "快手", cluster: 'basic', max: 3, effects: [stat('attackSpeed', 0.04)], desc: "每级提高 4% 攻击速度。", icon: 'hands' },
    { id: 'heavyhand', name: "重手", cluster: 'core', max: 3, effects: [stat('dmgPhysical', 0.08)], desc: "每级提高 8% 物理伤害。", icon: 'fist' },
    { id: 'bloodletter', name: "放血之刃", cluster: 'core', max: 3, effects: [stat('dmgVsBleeding', 0.1)], desc: "每级对流血敌人的伤害提高 10%。", icon: 'drop' },
    { id: 'ironwill', name: "钢铁意志", cluster: 'defensive', max: 3, effects: [stat('armorPct', 0.1)], desc: "每级提高 10% 护甲。", icon: 'armor' },
    { id: 'stalwart', name: "坚韧", cluster: 'defensive', max: 3, effects: [stat('resistAll', 0.04)], desc: "每级提高 4% 全元素抗性。", icon: 'shield' },
    { id: 'momentum', name: "势能", cluster: 'mobility', max: 3, effects: [stat('moveSpeed', 0.04)], desc: "每级提高 4% 移动速度。", icon: 'boot' },
    { id: 'executioner', name: "处决者", cluster: 'mastery', max: 3, effects: [stat('dmgVsInjured', 0.12)], desc: "每级对生命低于 35% 的敌人多造成 12% 伤害。", icon: 'skull' },
    { id: 'brute', name: "蛮力", cluster: 'mastery', max: 3, effects: [stat('critDamage', 0.12)], desc: "每级提高 12% 暴击伤害。", icon: 'burst' },
    { id: 'warhorn', name: "旧战号", cluster: 'ultimate', max: 3, effects: [stat('cdr', 0.04)], desc: "每级缩短 4% 冷却时间。", icon: 'horn' },
  ],

  keys: [
    { id: 'unbroken', name: "不屈", effects: [{ kind: 'stat', stat: 'damageTaken', value: -0.15, more: true, when: 'resourceHigh' }], desc: "决心至少为一半时，受到的伤害减少 15%（乘算）。", icon: 'shield' },
    { id: 'bloodrage', name: "血怒", effects: [onKill(selfStatus('bloodrage', 6, 0, 1))], desc: "每次击杀获得持续 6 秒的血怒，伤害提高 5%（乘算），最多叠加 5 层。", icon: 'drop' },
    { id: 'wrath', name: "炉火之怒", effects: [onKill(gain(6)), stat('dmgCore', 0.2, true)], desc: "核心技能伤害提高 20%（乘算），每次击杀获得 6 决心。", icon: 'flame' },
  ],
};
