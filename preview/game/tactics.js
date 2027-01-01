// A tactical officer may issue one order per sortie. This is independent
// of the ship's refit slots and cooldowns. Orders never stack across sorties.
export const tactics={
  karim:{name:'抢修',title:'紧急抢修',detail:'立即修复 25 点船体。船体完好时保留次数。',duration:0,repair:25},
  luo:{name:'截击',title:'电子截击',detail:'清除在途敌方导弹，主炮射速提高 40%，持续 5 秒。',duration:5,rate:1.4},
  qi:{name:'力场',title:'相位力场',detail:'主舰受到的所有伤害降低 75%，持续 4 秒。',duration:4,damage:.25}
}
export function orderFor(id){
  if(Object.hasOwn(tactics,id))return {id,spent:false,left:0}
}
export function available(v){
  const o=v.order
  return !!o&&!o.spent&&!v.over&&(o.id!=='karim'||v.ship.hull<100)
}
export function command(v,requested,dt){
  const o=v.order
  if(!o)return
  o.left=Math.max(0,o.left-dt)
  if(!requested||!available(v))return
  const spec=tactics[o.id]
  o.left=spec.duration;o.spent=true
  if(o.id==='karim')v.ship.hull=Math.min(100,v.ship.hull+spec.repair)
  if(o.id==='luo')v.missiles=v.missiles.filter(m=>!m.foe)
  v.events.push({type:'order',id:o.id})
}
