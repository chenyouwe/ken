export type Ride = 'chase' | 'race' | 'worm' | 'flight' | 'courier';
export type Plan = 'house' | 'stall' | 'lamp';

export interface ExpeditionSave {
  completed: Record<string, number>;
  buildings: Record<string, Plan>;
  workers: number;
  paidAt: number;
  conclusion: boolean;
}

export function cleanExpedition(raw?: Partial<ExpeditionSave>): ExpeditionSave {
  const completed: Record<string, number> = {};
  const buildings: Record<string, Plan> = {};
  for (const [id, times] of Object.entries(raw?.completed ?? {})) {
    if (/^[a-z-]{1,45}$/.test(id) && Number.isInteger(times) && times > 0) completed[id] = Math.min(times, 9999);
  }
  for (const [id, plan] of Object.entries(raw?.buildings ?? {})) {
    if (/^[0-2]$/.test(id) && ['house', 'stall', 'lamp'].includes(plan)) buildings[id] = plan;
  }
  return {
    completed, buildings,
    workers: Math.max(0, Math.min(3, Math.floor(Number(raw?.workers) || 0))),
    paidAt: Math.max(0, Math.min(Date.now(), Number(raw?.paidAt) || 0)),
    conclusion: raw?.conclusion === true,
  };
}
