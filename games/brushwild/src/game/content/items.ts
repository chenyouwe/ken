import type { ClassId, EquipSlot, Rarity, SkillCategory } from '../types';
import type { StatId } from '../rules/stats';
import type { Effect } from './effects';
import { param, onCast, selfStatus, stat } from './classes/helpers';

export type ItemKind = 'weapon' | 'offhand' | 'armor' | 'jewelry';
export type BaseSlot = 'helm' | 'chest' | 'gloves' | 'legs' | 'boots' | 'amulet' | 'ring' | 'weapon' | 'offhand';

export interface ItemBase {
  id: string;
  name: string;
  kind: ItemKind;
  slot: BaseSlot;
  type?: string;
  hands?: 1 | 2;
  dmg?: [number, number];
  speed?: number;
  armor?: number;
  implicit?: { stat: StatId; value: number }[];
  shape: number;
  special?: boolean;
}

export const BASES: ItemBase[] = [
  { id: 'sword', name: "剑", kind: 'weapon', slot: 'weapon', type: 'sword', hands: 1, dmg: [10, 14], speed: 1.25, shape: 4 },
  { id: 'axe', name: "斧", kind: 'weapon', slot: 'weapon', type: 'axe', hands: 1, dmg: [11, 16], speed: 1.15, shape: 4, implicit: [{ stat: 'critDamage', value: 0.08 }] },
  { id: 'mace', name: "钉锤", kind: 'weapon', slot: 'weapon', type: 'mace', hands: 1, dmg: [12, 17], speed: 1.05, shape: 4, implicit: [{ stat: 'dmgVsCC', value: 0.1 }] },
  { id: 'greatsword', name: "巨剑", kind: 'weapon', slot: 'weapon', type: 'greatsword', hands: 2, dmg: [18, 26], speed: 0.95, shape: 4 },
  { id: 'greataxe', name: "巨斧", kind: 'weapon', slot: 'weapon', type: 'greataxe', hands: 2, dmg: [20, 28], speed: 0.9, shape: 4, implicit: [{ stat: 'critDamage', value: 0.12 }] },
  { id: 'staff', name: "法杖", kind: 'weapon', slot: 'weapon', type: 'staff', hands: 2, dmg: [15, 21], speed: 1.0, shape: 5, implicit: [{ stat: 'resourceMax', value: 10 }] },
  { id: 'wand', name: "魔杖", kind: 'weapon', slot: 'weapon', type: 'wand', hands: 1, dmg: [9, 13], speed: 1.3, shape: 5, implicit: [{ stat: 'critChance', value: 0.03 }] },
  { id: 'shortbow', name: "弓", kind: 'weapon', slot: 'weapon', type: 'bow', hands: 2, dmg: [13, 19], speed: 1.1, shape: 5 },
  { id: 'armcannon', name: "臂炮", kind: 'weapon', slot: 'weapon', type: 'cannon', hands: 2, dmg: [120, 160], speed: 1.5, shape: 5, special: true, implicit: [{ stat: 'critChance', value: 0.15 }, { stat: 'attackSpeed', value: 0.25 }] },
  { id: 'dagger', name: "匕首", kind: 'weapon', slot: 'weapon', type: 'dagger', hands: 1, dmg: [8, 12], speed: 1.45, shape: 4, implicit: [{ stat: 'critChance', value: 0.04 }] },
  { id: 'shield', name: "盾牌", kind: 'offhand', slot: 'offhand', type: 'shield', armor: 10, shape: 8, implicit: [{ stat: 'block', value: 0.15 }] },
  { id: 'focus', name: "专注", kind: 'offhand', slot: 'offhand', type: 'focus', shape: 7, implicit: [{ stat: 'resourceRegen', value: 0.1 }, { stat: 'critChance', value: 0.02 }] },
  { id: 'quiver', name: "箭袋", kind: 'offhand', slot: 'offhand', type: 'quiver', shape: 6, implicit: [{ stat: 'dmgRanged', value: 0.08 }, { stat: 'attackSpeed', value: 0.03 }] },
  { id: 'hood', name: "兜帽", kind: 'armor', slot: 'helm', armor: 6, shape: 6 },
  { id: 'jerkin', name: "皮背心", kind: 'armor', slot: 'chest', armor: 12, shape: 6 },
  { id: 'plating', name: "机械镀层", kind: 'armor', slot: 'chest', armor: 160, shape: 6, special: true, implicit: [{ stat: 'resistAll', value: 0.25 }, { stat: 'lifePct', value: 0.5 }] },
  { id: 'robe', name: "法袍", kind: 'armor', slot: 'chest', armor: 9, shape: 6, implicit: [{ stat: 'resistAll', value: 0.03 }] },
  { id: 'gloves', name: "手套", kind: 'armor', slot: 'gloves', armor: 5, shape: 6 },
  { id: 'breeches', name: "长裤", kind: 'armor', slot: 'legs', armor: 8, shape: 6 },
  { id: 'boots', name: "靴子", kind: 'armor', slot: 'boots', armor: 5, shape: 6, implicit: [{ stat: 'moveSpeed', value: 0.04 }] },
  { id: 'amulet', name: "护符", kind: 'jewelry', slot: 'amulet', shape: 7, implicit: [{ stat: 'resistAll', value: 0.04 }] },
  { id: 'ring', name: "戒指", kind: 'jewelry', slot: 'ring', shape: 7, implicit: [{ stat: 'critChance', value: 0.02 }] },
];
export const BASE: Record<string, ItemBase> = Object.fromEntries(BASES.map((b) => [b.id, b]));

export const TIERS: [minIlvl: number, name: string][] = [[1, '粗制'], [10, '精制'], [22, '杰作'], [36, '星铸'], [55, '墨缚']];
export const tierName = (ilvl: number): string => {
  let name = TIERS[0][1];
  for (const [min, n] of TIERS) if (ilvl >= min) name = n;
  return name;
};

export function slotsFor(base: ItemBase): EquipSlot[] {
  if (base.slot === 'ring') return ['ring1', 'ring2'];
  if (base.slot === 'weapon') return ['mainhand'];
  return [base.slot];
}

export type AffixScale = 'flat' | 'attr' | 'pct' | 'none';
export type SlotGroup = BaseSlot | 'armor' | 'jewelry' | 'any';

export interface AffixDef {
  id: string;
  stat: StatId | 'ranks';
  range: [number, number];
  scale: AffixScale;
  slots: SlotGroup[];
  weight: number;
  text: string;
  adj: string;
  group?: string;
  minIlvl?: number;
  whole?: boolean;
  classes?: ClassId[];
  category?: SkillCategory;
}

const ARMOR: SlotGroup[] = ['helm', 'chest', 'gloves', 'legs', 'boots'];
const affix = (d: AffixDef) => d;

export const AFFIXES: AffixDef[] = [
  affix({ id: 'might', stat: 'might', range: [3, 6], scale: 'attr', slots: ['any'], weight: 10, text: '力量 +{v}', adj: '强力', whole: true }),
  affix({ id: 'grace', stat: 'grace', range: [3, 6], scale: 'attr', slots: ['any'], weight: 10, text: '灵巧 +{v}', adj: '灵动', whole: true }),
  affix({ id: 'vigor', stat: 'vigor', range: [3, 6], scale: 'attr', slots: ['any'], weight: 10, text: '体魄 +{v}', adj: '健壮', whole: true }),
  affix({ id: 'mind', stat: 'mind', range: [3, 6], scale: 'attr', slots: ['any'], weight: 10, text: '心智 +{v}', adj: '睿智', whole: true }),
  affix({ id: 'allAttrs', stat: 'allAttrs', range: [2, 3], scale: 'attr', slots: ['amulet'], weight: 3, text: '全属性 +{v}', adj: '天赋', whole: true }),
  affix({ id: 'life', stat: 'life', range: [10, 20], scale: 'flat', slots: ['armor', 'jewelry', 'offhand'], weight: 10, text: '生命上限 +{v}', adj: '坚韧', whole: true }),
  affix({ id: 'lifePct', stat: 'lifePct', range: [0.04, 0.08], scale: 'pct', slots: ['helm', 'chest', 'amulet'], weight: 5, text: '生命上限 +{v}', adj: '强健' }),
  affix({ id: 'lifeRegen', stat: 'lifeRegen', range: [0.6, 1.2], scale: 'flat', slots: ['armor', 'amulet'], weight: 5, text: '每秒生命恢复 +{v}', adj: '愈合' }),
  affix({ id: 'lifeOnHit', stat: 'lifeOnHit', range: [1, 3], scale: 'flat', slots: ['weapon', 'gloves', 'ring'], weight: 5, text: '命中恢复生命 +{v}', adj: '汲取', whole: true }),
  affix({ id: 'lifeOnKill', stat: 'lifeOnKill', range: [3, 6], scale: 'flat', slots: ['weapon', 'ring'], weight: 4, text: '击杀恢复生命 +{v}', adj: '饱食', whole: true }),
  affix({ id: 'armor', stat: 'armor', range: [6, 12], scale: 'flat', slots: ['armor', 'offhand'], weight: 8, text: '护甲 +{v}', adj: '钉饰', whole: true }),
  affix({ id: 'armorPct', stat: 'armorPct', range: [0.06, 0.12], scale: 'pct', slots: ['armor', 'offhand'], weight: 5, text: '护甲 +{v}', adj: '板甲' }),
  affix({ id: 'resistAll', stat: 'resistAll', range: [0.03, 0.06], scale: 'pct', slots: ['jewelry', 'chest', 'helm', 'legs'], weight: 4, text: '全元素抗性 +{v}', adj: '护佑', group: 'resist' }),
  affix({ id: 'resistFire', stat: 'resistFire', range: [0.06, 0.12], scale: 'pct', slots: ['armor', 'jewelry'], weight: 4, text: '火焰抗性 +{v}', adj: '防火', group: 'resist' }),
  affix({ id: 'resistFrost', stat: 'resistFrost', range: [0.06, 0.12], scale: 'pct', slots: ['armor', 'jewelry'], weight: 4, text: '寒冰抗性 +{v}', adj: '御寒', group: 'resist' }),
  affix({ id: 'resistStorm', stat: 'resistStorm', range: [0.06, 0.12], scale: 'pct', slots: ['armor', 'jewelry'], weight: 4, text: '雷电抗性 +{v}', adj: '避雷', group: 'resist' }),
  affix({ id: 'resistPoison', stat: 'resistPoison', range: [0.06, 0.12], scale: 'pct', slots: ['armor', 'jewelry'], weight: 4, text: '毒素抗性 +{v}', adj: '解毒', group: 'resist' }),
  affix({ id: 'resistShadow', stat: 'resistShadow', range: [0.06, 0.12], scale: 'pct', slots: ['armor', 'jewelry'], weight: 3, text: '暗影抗性 +{v}', adj: '提灯', group: 'resist' }),
  affix({ id: 'dodge', stat: 'dodge', range: [0.02, 0.04], scale: 'pct', slots: ['boots', 'legs', 'amulet'], weight: 3, text: '闪避几率 +{v}', adj: '轻盈' }),
  affix({ id: 'block', stat: 'block', range: [0.05, 0.1], scale: 'pct', slots: ['offhand'], weight: 3, text: '格挡几率 +{v}', adj: '稳固', classes: ['warden'] }),
  affix({ id: 'thorns', stat: 'thorns', range: [4, 8], scale: 'flat', slots: ['chest', 'legs', 'offhand'], weight: 3, text: '荆棘伤害 +{v}', adj: '荆棘', whole: true }),
  affix({ id: 'damage', stat: 'damage', range: [0.05, 0.1], scale: 'pct', slots: ['weapon', 'amulet', 'ring'], weight: 6, text: '伤害 +{v}', adj: '凶猛' }),
  affix({ id: 'dmgPhysical', stat: 'dmgPhysical', range: [0.08, 0.15], scale: 'pct', slots: ['weapon', 'amulet', 'gloves', 'ring'], weight: 4, text: '物理伤害 +{v}', adj: '锐化', classes: ['warden', 'strider'] }),
  affix({ id: 'dmgFire', stat: 'dmgFire', range: [0.08, 0.15], scale: 'pct', slots: ['weapon', 'amulet', 'gloves', 'ring'], weight: 4, text: '火焰伤害 +{v}', adj: '闷燃', classes: ['emberwright', 'warden'] }),
  affix({ id: 'dmgFrost', stat: 'dmgFrost', range: [0.08, 0.15], scale: 'pct', slots: ['weapon', 'amulet', 'gloves', 'ring'], weight: 4, text: '寒冰伤害 +{v}', adj: '挂霜', classes: ['emberwright'] }),
  affix({ id: 'dmgStorm', stat: 'dmgStorm', range: [0.08, 0.15], scale: 'pct', slots: ['weapon', 'amulet', 'gloves', 'ring'], weight: 4, text: '雷电伤害 +{v}', adj: '电弧', classes: ['emberwright'] }),
  affix({ id: 'dmgPoison', stat: 'dmgPoison', range: [0.08, 0.15], scale: 'pct', slots: ['weapon', 'amulet', 'gloves', 'ring'], weight: 4, text: '毒素伤害 +{v}', adj: '剧毒', classes: ['strider'] }),
  affix({ id: 'dmgShadow', stat: 'dmgShadow', range: [0.08, 0.15], scale: 'pct', slots: ['weapon', 'amulet', 'gloves', 'ring'], weight: 3, text: '暗影伤害 +{v}', adj: '暮色', classes: ['strider'] }),
  affix({ id: 'dmgBasic', stat: 'dmgBasic', range: [0.1, 0.18], scale: 'pct', slots: ['weapon', 'gloves'], weight: 3, text: '基础技能伤害 +{v}', adj: '纯熟' }),
  affix({ id: 'dmgCore', stat: 'dmgCore', range: [0.1, 0.18], scale: 'pct', slots: ['weapon', 'amulet', 'gloves'], weight: 3, text: '核心技能伤害 +{v}', adj: '专精' }),
  affix({ id: 'dmgMastery', stat: 'dmgMastery', range: [0.1, 0.18], scale: 'pct', slots: ['weapon', 'amulet', 'helm'], weight: 3, text: '精通技能伤害 +{v}', adj: '娴熟' }),
  affix({ id: 'dmgDot', stat: 'dmgDot', range: [0.1, 0.18], scale: 'pct', slots: ['weapon', 'amulet', 'legs'], weight: 3, text: '持续伤害 +{v}', adj: '溃烂' }),
  affix({ id: 'dmgVsElite', stat: 'dmgVsElite', range: [0.08, 0.15], scale: 'pct', slots: ['weapon', 'amulet', 'ring'], weight: 4, text: '对精英敌人的伤害 +{v}', adj: '克星' }),
  affix({ id: 'dmgVsVulnerable', stat: 'dmgVsVulnerable', range: [0.1, 0.18], scale: 'pct', slots: ['weapon', 'gloves', 'ring'], weight: 3, text: '对易伤敌人的伤害 +{v}', adj: '残酷' }),
  affix({ id: 'dmgVsCC', stat: 'dmgVsCC', range: [0.1, 0.18], scale: 'pct', slots: ['weapon', 'gloves'], weight: 3, text: '对眩晕或冻结敌人的伤害 +{v}', adj: '无情' }),
  affix({ id: 'dmgVsClose', stat: 'dmgVsClose', range: [0.08, 0.15], scale: 'pct', slots: ['weapon', 'amulet', 'legs'], weight: 3, text: '对近处敌人的伤害 +{v}', adj: '斗殴' }),
  affix({ id: 'dmgVsDistant', stat: 'dmgVsDistant', range: [0.08, 0.15], scale: 'pct', slots: ['weapon', 'amulet', 'legs'], weight: 3, text: '对远处敌人的伤害 +{v}', adj: '远见' }),
  affix({ id: 'dmgVsInjured', stat: 'dmgVsInjured', range: [0.1, 0.18], scale: 'pct', slots: ['weapon', 'ring'], weight: 3, text: '对负伤敌人的伤害 +{v}', adj: '终结' }),
  affix({ id: 'critChance', stat: 'critChance', range: [0.02, 0.05], scale: 'pct', slots: ['gloves', 'ring', 'amulet', 'weapon'], weight: 6, text: '暴击率 +{v}', adj: '敏锐' }),
  affix({ id: 'critDamage', stat: 'critDamage', range: [0.08, 0.18], scale: 'pct', slots: ['weapon', 'gloves', 'ring'], weight: 6, text: '暴击伤害 +{v}', adj: '狠厉' }),
  affix({ id: 'attackSpeed', stat: 'attackSpeed', range: [0.03, 0.07], scale: 'pct', slots: ['gloves', 'ring', 'weapon', 'amulet'], weight: 6, text: '攻击速度 +{v}', adj: '迅击' }),
  affix({ id: 'moveSpeed', stat: 'moveSpeed', range: [0.04, 0.09], scale: 'pct', slots: ['boots', 'amulet'], weight: 6, text: '移动速度 +{v}', adj: '迅捷' }),
  affix({ id: 'cdr', stat: 'cdr', range: [0.03, 0.06], scale: 'pct', slots: ['helm', 'amulet', 'ring'], weight: 5, text: '冷却时间缩短 {v}', adj: '蓄势' }),
  affix({ id: 'costReduction', stat: 'costReduction', range: [0.04, 0.08], scale: 'pct', slots: ['amulet', 'helm', 'offhand'], weight: 4, text: '技能消耗降低 {v}', adj: '节省' }),
  affix({ id: 'resourceGen', stat: 'resourceGen', range: [0.05, 0.1], scale: 'pct', slots: ['ring', 'amulet', 'weapon'], weight: 4, text: '资源生成 +{v}', adj: '鼓舞' }),
  affix({ id: 'resourceMax', stat: 'resourceMax', range: [5, 12], scale: 'none', slots: ['helm', 'amulet', 'offhand'], weight: 3, text: '资源上限 +{v}', adj: '深厚', whole: true }),
  affix({ id: 'resourceOnKill', stat: 'resourceOnKill', range: [2, 4], scale: 'none', slots: ['weapon', 'ring'], weight: 3, text: '击杀回复资源 +{v}', adj: '收割', whole: true }),
  affix({ id: 'potionHeal', stat: 'potionHeal', range: [0.08, 0.15], scale: 'pct', slots: ['chest', 'legs', 'amulet'], weight: 3, text: '药剂治疗量提高 {v}', adj: '酿药' }),
  affix({ id: 'potionCharges', stat: 'potionCharges', range: [1, 1], scale: 'none', slots: ['legs'], weight: 1, text: '药剂携带上限 +{v}', adj: '多袋', whole: true, minIlvl: 15 }),
  affix({ id: 'goldFind', stat: 'goldFind', range: [0.1, 0.2], scale: 'pct', slots: ['helm', 'ring', 'amulet'], weight: 3, text: '闪金掉落 +{v}', adj: '喜鹊' }),
  affix({ id: 'magicFind', stat: 'magicFind', range: [0.08, 0.15], scale: 'pct', slots: ['helm', 'ring', 'amulet'], weight: 3, text: '优质物品掉落几率 +{v}', adj: '幸运' }),
  affix({ id: 'xpPct', stat: 'xpPct', range: [0.04, 0.08], scale: 'pct', slots: ['helm', 'amulet'], weight: 2, text: '经验值 +{v}', adj: '勤学' }),
  affix({ id: 'statusDuration', stat: 'statusDuration', range: [0.06, 0.12], scale: 'pct', slots: ['weapon', 'gloves', 'amulet'], weight: 2, text: '施加的效果持续时间延长 {v}', adj: '余韵' }),
  affix({ id: 'rank', stat: 'ranks', range: [1, 2], scale: 'none', slots: ['helm', 'amulet', 'gloves', 'weapon'], weight: 5, text: '{skill}等级 +{v}', adj: '博学', whole: true }),
  affix({ id: 'rankCore', stat: 'ranks', range: [1, 1], scale: 'none', slots: ['amulet'], weight: 2, text: '核心技能等级 +{v}', adj: '学者', whole: true, category: 'core', minIlvl: 20 }),
  affix({ id: 'rankBasic', stat: 'ranks', range: [1, 1], scale: 'none', slots: ['amulet', 'gloves'], weight: 2, text: '基础技能等级 +{v}', adj: '训练', whole: true, category: 'basic', minIlvl: 10 }),
];
export const AFFIX: Record<string, AffixDef> = Object.fromEntries(AFFIXES.map((a) => [a.id, a]));

export function affixValue(a: AffixDef, roll: number, ilvl: number): number {
  const [lo, hi] = a.range;
  let v = lo + (hi - lo) * roll;
  const k = Math.max(0, ilvl - 1);
  if (a.scale === 'flat') v *= 1 + 0.2 * k;
  else if (a.scale === 'attr') v *= 1 + 0.12 * k;
  else if (a.scale === 'pct') v *= 1 + 0.008 * k;
  if (a.whole) v = Math.max(1, Math.round(v));
  return v;
}

export interface AspectDef {
  id: string;
  name: string;
  desc: string;
  range: [number, number];
  format: 'pct' | 'int' | 'sec' | 'num';
  classes?: ClassId[];
  slots: SlotGroup[];
  effects: (v: number) => Effect[];
}

const GEAR: SlotGroup[] = ['any'];
export const ASPECTS: AspectDef[] = [
  { id: 'bulwark', name: "壁垒", desc: "拥有护盾时，你的伤害提高 {v}（乘算）。", range: [0.1, 0.2], format: 'pct', slots: ['chest', 'offhand', 'amulet', 'helm'],
    effects: (v) => [{ kind: 'stat', stat: 'damage', value: v, more: true, when: 'barrier' }] },
  { id: 'wayfarer', name: "旅人的", desc: "移动速度提高 {v}。", range: [0.1, 0.18], format: 'pct', slots: ['boots', 'amulet', 'legs'], effects: (v) => [stat('moveSpeed', v)] },
  { id: 'hearthward', name: "炉边守护", desc: "一击使你的生命低于 35% 时，获得相当于生命值 {v} 的护盾。每 30 秒最多触发一次。", range: [0.2, 0.35], format: 'pct', slots: ARMOR,
    effects: (v) => [{ kind: 'trigger', on: 'hurt', when: 'injured', icd: 30, actions: [{ do: 'barrier', pct: v, duration: 6 }] }] },
  { id: 'thirsting', name: "渴求", desc: "暴击恢复 {v} 生命值。", range: [0.01, 0.02], format: 'pct', slots: ['weapon', 'gloves', 'ring'],
    effects: (v) => [{ kind: 'trigger', on: 'crit', icd: 0.3, actions: [{ do: 'heal', pct: v }] }] },
  { id: 'elderbane', name: "古老克星", desc: "对精英的伤害提高 {v}（乘算）。", range: [0.15, 0.3], format: 'pct', slots: ['weapon', 'amulet', 'ring', 'gloves'], effects: (v) => [stat('dmgVsElite', v, true)] },
  { id: 'magpie', name: "喜鹊的", desc: "闪金掉落和高品质战利品出现几率提高 {v}。", range: [0.2, 0.4], format: 'pct', slots: ['helm', 'ring', 'amulet'], effects: (v) => [stat('goldFind', v), stat('magicFind', v * 0.6)] },
  { id: 'stormcall', name: "唤雷者的", desc: "暴击召来落雷，对目标造成 {v} 武器伤害。", range: [0.6, 1.2], format: 'pct', slots: ['weapon', 'gloves', 'amulet'],
    effects: (v) => [{ kind: 'trigger', on: 'crit', icd: 0.5, actions: [{ do: 'explode', radius: 1.6, coef: v, element: 'storm' }] }] },
  { id: 'frostbitten', name: "冻伤", desc: "命中施加 {v} 寒冷。", range: [0.08, 0.15], format: 'pct', slots: ['weapon', 'gloves', 'ring', 'boots'],
    effects: (v) => [{ kind: 'onHit', status: 'chill', duration: 3, potency: v }] },
  { id: 'kindled', name: "点燃", desc: "命中有 20% 几率使敌人灼烧，在 3 秒内造成相当于本次伤害 {v} 的伤害。", range: [0.5, 1.0], format: 'pct', slots: ['weapon', 'gloves', 'ring'],
    effects: (v) => [{ kind: 'onHit', status: 'burn', chance: 0.2, duration: 3, potency: v }] },
  { id: 'twinblade', name: "双刃", classes: ['warden'], desc: "顺劈追加一击，造成原伤害的 {v}。", range: [0.4, 0.7], format: 'pct', slots: ['weapon', 'gloves', 'amulet'],
    effects: (v) => [param('cleave', 'echo', 'set', v)] },
  { id: 'earthwake', name: "地裂余波", classes: ['warden'], desc: "跃击留下燃烧地面，持续 3 秒，每秒两次造成 {v} 武器伤害。", range: [0.3, 0.6], format: 'pct', slots: ['boots', 'legs', 'weapon'],
    effects: (v) => [param('leap', 'zoneDur', 'set', 3), param('leap', 'zoneCoef', 'set', v), param('leap', 'zoneFire', 'set', 1)] },
  { id: 'unending', name: "无尽旋风", classes: ['warden'], desc: "旋风斩旋转两次，消耗减少 {v}。", range: [0.1, 0.25], format: 'pct', slots: ['weapon', 'amulet', 'chest'],
    effects: (v) => [param('whirl', 'echo', 'set', 1), param('whirl', 'cost', 'mul', 1 - v)] },
  { id: 'ironbound', name: "铁铸", classes: ['warden'], desc: "铁肤护盾增强 {v}，并获得振奋。", range: [0.2, 0.4], format: 'pct', slots: ARMOR,
    effects: (v) => [param('ironhide', 'pct', 'mul', 1 + v), onCast('ironhide', selfStatus('rally', 5, 0.2))] },
  { id: 'trefoil', name: "三叶", classes: ['emberwright'], desc: "火种弹额外投出 {v} 颗火种。", range: [1, 2], format: 'int', slots: ['weapon', 'amulet', 'gloves'],
    effects: (v) => [param('emberbolt', 'count', 'add', Math.round(v))] },
  { id: 'glacier', name: "冰川之心", classes: ['emberwright'], desc: "冰枪冻结敌人 {v}。", range: [0.8, 1.5], format: 'sec', slots: ['weapon', 'amulet', 'helm'],
    effects: (v) => [param('icelance', 'freeze', 'set', v)] },
  { id: 'tempest', name: "风暴", classes: ['emberwright'], desc: "连锁闪电额外跳跃 {v} 次。", range: [2, 4], format: 'int', slots: ['weapon', 'gloves', 'ring'],
    effects: (v) => [param('chainlightning', 'jumps', 'add', Math.round(v))] },
  { id: 'inkwell', name: "墨池", classes: ['emberwright'], desc: "落墨在第一团墨迹周围额外落下 {v} 团。", range: [1, 2], format: 'int', slots: ['weapon', 'amulet', 'chest'],
    effects: (v) => [param('inkfall', 'count', 'add', Math.round(v)), param('inkfall', 'scatter', 'set', 2.6)] },
  { id: 'splitting', name: "分裂", classes: ['strider'], desc: "速射额外射出 {v} 支箭。", range: [1, 2], format: 'int', slots: ['weapon', 'gloves', 'offhand'],
    effects: (v) => [param('quickshot', 'count', 'add', Math.round(v)), param('quickshot', 'spread', 'set', 0.12)] },
  { id: 'hailstorm', name: "雹暴", classes: ['strider'], desc: "扇形箭额外射出 {v} 支箭，每支可穿透一名敌人。", range: [2, 3], format: 'int', slots: ['weapon', 'offhand', 'amulet'],
    effects: (v) => [param('arrowfan', 'count', 'add', Math.round(v)), param('arrowfan', 'pierce', 'add', 1)] },
  { id: 'nightstep', name: "夜步", classes: ['strider'], desc: "翻滚获得急速，速度提高 {v}，持续 3 秒。", range: [0.2, 0.4], format: 'pct', slots: ['boots', 'legs', 'chest'],
    effects: (v) => [onCast('tumble', selfStatus('haste', 3, v))] },
  { id: 'viper', name: "蝰蛇", classes: ['strider'], desc: "你造成的毒素伤害提高 {v}（乘算）。", range: [0.2, 0.4], format: 'pct', slots: ['weapon', 'gloves', 'ring'],
    effects: (v) => [stat('dmgPoison', v, true)] },
];
export const ASPECT: Record<string, AspectDef> = Object.fromEntries(ASPECTS.map((a) => [a.id, a]));

export interface UniqueDef {
  id: string;
  name: string;
  base: string;
  classes?: ClassId[];
  flavor: string;
  affixes: string[];
  power: AspectDef;
  minIlvl: number;
}

export const UNIQUES: UniqueDef[] = [
  { id: 'hearthkeeper', name: "守炉人的护佑", base: 'shield', classes: ['warden'], minIlvl: 8, affixes: ['might', 'life', 'armorPct'],
    flavor: '它在炉泽镇的一扇门上挂过整整一百个冬天。',
    power: { id: 'u_hearthkeeper', name: '', desc: "盾击命中两次，眩晕几率提高 {v}。", range: [0.15, 0.3], format: 'pct', slots: GEAR,
      effects: (v) => [param('bash', 'hits', 'set', 2), param('bash', 'stunChance', 'add', v)] } },
  { id: 'ashenstaff', name: "灰烬法杖", base: 'staff', classes: ['emberwright'], minIlvl: 8, affixes: ['mind', 'dmgFire', 'critChance'],
    flavor: '即使置身雪地，握着它也暖洋洋的。',
    power: { id: 'u_ashenstaff', name: '', desc: "击杀的敌人会爆为余烬，造成 {v} 武器伤害。", range: [0.8, 1.4], format: 'pct', slots: GEAR,
      effects: (v) => [{ kind: 'trigger', on: 'kill', actions: [{ do: 'explode', radius: 2.4, coef: v, element: 'fire' }] }] } },
  { id: 'wayboots', name: "长路之靴", base: 'boots', minIlvl: 5, affixes: ['vigor', 'moveSpeed', 'dodge'],
    flavor: '换过多少次鞋底，已经没人记得了。',
    power: { id: 'u_wayboots', name: '', desc: "闪避后，下一次攻击伤害提高 {v}（乘算）。", range: [0.4, 0.7], format: 'pct', slots: GEAR,
      effects: (v) => [onCast('evade', selfStatus('ambush', 3, v, 1))] } },
  { id: 'starglass', name: "星璃戒指", base: 'ring', minIlvl: 12, affixes: ['critChance', 'critDamage', 'grace'],
    flavor: '一片夜空，镶进了黄铜。',
    power: { id: 'u_starglass', name: '', desc: "暴击使冷却缩短 {v}。", range: [0.2, 0.4], format: 'sec', slots: GEAR,
      effects: (v) => [{ kind: 'trigger', on: 'crit', icd: 0.4, actions: [{ do: 'cooldowns', seconds: v }] }] } },
  { id: 'bottomless', name: "无底箭袋", base: 'quiver', classes: ['strider'], minIlvl: 10, affixes: ['grace', 'attackSpeed', 'dmgVsDistant'],
    flavor: '没人见过箭袋的底，也没人真的去找过。',
    power: { id: 'u_bottomless', name: '', desc: "箭矢和弩箭额外穿透 {v} 名敌人。", range: [1, 2], format: 'int', slots: GEAR,
      effects: (v) => [{ kind: 'param', tag: 'projectile', key: 'pierce', op: 'add', value: Math.round(v) }] } },
  { id: 'longwalk', name: "长旅之冠", base: 'hood', minIlvl: 20, affixes: ['allAttrs', 'xpPct', 'lifePct'],
    flavor: '每个地区都贡献了一缕丝线，最后织成这顶冠。',
    power: { id: 'u_longwalk', name: '', desc: "已学会的技能全部提高 {v} 级。", range: [1, 1], format: 'int', slots: GEAR,
      effects: (v) => [{ kind: 'ranks', value: Math.round(v) }] } },
];
export const UNIQUE: Record<string, UniqueDef> = Object.fromEntries(UNIQUES.map((u) => [u.id, u]));

export const RARITY_INFO: Record<Rarity, { name: string; affixes: [number, number]; sell: number }> = {
  common: { name: "普通", affixes: [0, 0], sell: 1 },
  magic: { name: "魔法", affixes: [1, 2], sell: 2 },
  rare: { name: "稀有", affixes: [3, 4], sell: 4 },
  legendary: { name: "传奇", affixes: [3, 3], sell: 8 },
  unique: { name: "独特", affixes: [3, 3], sell: 10 },
};

export interface MaterialDef { id: string; name: string; desc: string; value: number; color: [number, number, number] }

export const MATERIALS: MaterialDef[] = [
  { id: 'sprout_leaf', name: "嫩芽叶", desc: "还在微微蠕动。", value: 4, color: [116, 168, 90] },
  { id: 'puff_spore', name: "菇帽孢子", desc: "别在它附近打喷嚏。", value: 6, color: [224, 92, 70] },
  { id: 'hog_bristle', name: "野猪鬃", desc: "硬得像钉子。", value: 9, color: [176, 128, 84] },
  { id: 'wisp_ember', name: "微光余烬", desc: "摸起来冰凉。", value: 12, color: [136, 180, 216] },
  { id: 'crag_shard', name: "岩屑", desc: "敲击时会嗡鸣。", value: 18, color: [150, 142, 132] },
  { id: 'snap_claw', name: "壳怪之钳", desc: "小心手指。", value: 8, color: [226, 176, 52] },
  { id: 'scrap', name: "铁废料", desc: "普通和魔法装备分解后留下的材料，铁匠需要它。", value: 2, color: [150, 142, 132] },
  { id: 'thread', name: "镀金丝线", desc: "从稀有装备中拆出，可用于附魔。", value: 6, color: [226, 176, 52] },
  { id: 'inkstone', name: "墨石", desc: "凝固的黑暗液滴，由传奇装备分解所得。", value: 20, color: [74, 77, 94] },
];
export const MATERIAL: Record<string, MaterialDef> = Object.fromEntries(MATERIALS.map((m) => [m.id, m]));

export const RARE_FIRST = ['Bramble', 'Gloom', 'Hearth', 'Ash', 'Thorn', 'Dusk', 'Ember', 'Rime', 'Storm', 'Moss', 'Iron', 'Hollow', 'Wren', 'Briar', 'Ink', 'Lantern', 'Cinder', 'Tallow', 'Raven', 'Fern', 'Quill', 'Saltmarsh', 'Larch', 'Kestrel'];
export const RARE_SECOND: Record<BaseSlot, string[]> = {
  weapon: ['Bite', 'Edge', 'Fang', 'Song', 'Reaver', 'Whisper', 'Brand', 'Spite', 'Thorn'],
  offhand: ['Ward', 'Bulwark', 'Wall', 'Eye', 'Lamp', 'Keeper'],
  helm: ['Crown', 'Cowl', 'Brow', 'Visage', 'Hood'],
  chest: ['Coat', 'Mantle', 'Shell', 'Hide', 'Carapace'],
  gloves: ['Grip', 'Grasp', 'Touch', 'Knuckles', 'Fist'],
  legs: ['Stride', 'Legguards', 'Wraps', 'Greaves'],
  boots: ['Tread', 'Step', 'Road', 'Trail', 'Heels'],
  amulet: ['Charm', 'Locket', 'Heart', 'Token', 'Talisman'],
  ring: ['Loop', 'Band', 'Coil', 'Circle', 'Seal'],
};
