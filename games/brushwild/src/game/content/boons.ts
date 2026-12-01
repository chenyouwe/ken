import type { Effect } from './effects';

export interface BoonDef { id: string; name: string; desc: string; seconds: number; effects: Effect[] }

export const BOONS: Record<string, BoonDef> = {
  kindled: { id: 'kindled', name: "点燃", desc: "你的伤害提高 20%。", seconds: 240, effects: [{ kind: 'stat', stat: 'damage', value: 0.2, more: true }] },
  fleet: { id: 'fleet', name: "轻捷", desc: "奔跑速度提高 20%。", seconds: 240, effects: [{ kind: 'stat', stat: 'moveSpeed', value: 0.2 }] },
  hale: { id: 'hale', name: "强健", desc: "生命值提高 25%。", seconds: 240, effects: [{ kind: 'stat', stat: 'lifePct', value: 0.25 }] },
};
