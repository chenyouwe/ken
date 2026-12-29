// Each tick represents one simultaneous volley. A turret covers all lanes.
export function volley(hp,lane){
  const next=hp.map((v,i)=>Math.max(0,v-4-(i===lane?14:0)))
  const damage=next.reduce((n,v,i)=>n+(v>0?[4,12,4][i]:0),0)
  return {next,damage}
}
export function simulate(lane,turns){
  let hp=[24,65,24],shield=100
  for(let i=0;i<turns&&shield>0&&hp.some(Boolean);i++){
    const result=volley(hp,lane)
    shield=Math.max(0,shield-result.damage)
    hp=result.next
  }
  return {hp,shield,result:!shield?'loss':hp.every(x=>!x)?'win':null}
}
