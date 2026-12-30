// What a hand feels in flight. The tryout page changes these while flying.
// reach: thumb travel in pixels. dead: ignored share of it. curve: how fine
// the aiming stick is near its centre. ease: how fast the nose takes up a
// turn. assist: how much aiming slows over a target. The rest multiply the
// normal values.
export const FEEL={reach:48,dead:.08,curve:1.25,ease:18,assist:.7,turn:1.15,climb:1.2,speed:1,harm:1,foe:1,power:1}
// Thumb offset in pixels to a stick reading. It starts from zero at the edge
// of the dead zone, so small corrections never jump.
export function lean(dx,dy,curve=1){
  const l=Math.hypot(dx,dy)/FEEL.reach
  if(l<=FEEL.dead)return {x:0,y:0}
  const k=Math.min(1,(l-FEEL.dead)/(1-FEEL.dead))**curve/l/FEEL.reach
  return {x:dx*k,y:-dy*k}
}
