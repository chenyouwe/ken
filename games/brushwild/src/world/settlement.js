export const parcels = [
  { x: -9, z: -26, name: '西侧工地' },
  { x: -15, z: -29, name: '外环工地' },
  { x: -8, z: -34, name: '北侧工地' },
];
export const plans = {
  house: { name: '旅人小屋', cost: 22, scale: .84 },
  stall: { name: '市集货摊', cost: 14, scale: 1.06 },
  lamp: { name: '公共路灯', cost: 8, scale: 1.2 },
};

export function settlementStructures(buildings) {
  return Object.entries(buildings).flatMap(([slot, id]) => {
    const parcel = parcels[Number(slot)], plan = plans[id];
    return parcel && plan ? [{ id, x: parcel.x, z: parcel.z, rot: .18, scale: plan.scale, seed: .7 }] : [];
  });
}
