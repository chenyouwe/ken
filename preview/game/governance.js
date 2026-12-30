// Formulas from docs/Stability.md. Every amount here is per design minute.
export const policies={
  8:{name:'休养生息',income:.8,mood:8,growth:1.2,recover:2},
  10:{name:'标准税收',income:1,mood:0,growth:1,recover:1},
  12:{name:'集中筹资',income:1.2,mood:-18,growth:.8,recover:1}
}
export const FULL=85
export const WAR_CAP=50
const clamp=x=>Math.max(0,Math.min(1,x))

// shift carries what lies outside living standards: hunger and letters.
// Living standards use standard-tax, pre-stability capacity, so a cut in
// output never feeds back into the next minute's score.
export function assess({people,beds,jobs,service,gold,power},tax=10,war=0,shift=0){
  const parts=people>0?{
    housing:30*clamp((1.2*people-beds)/(.4*people)),
    work:20*clamp(1-jobs/people),
    economy:20*clamp(1-gold/(.25*people)),
    service:15*clamp(1-service/people),
    power:15*clamp(1-power/(.1*people))
  }:{housing:0,work:0,economy:0,service:0,power:0}
  const loss=Object.values(parts).reduce((a,b)=>a+b,0)
  const mood=Math.max(0,Math.min(100,100-loss+policies[tax].mood+shift))
  const stability=Math.max(0,mood-war)
  return {parts,mood,stability,output:1-.005*Math.max(0,FULL-stability)}
}
// base is protected. taxed and other are gross production at the standard rate.
export function income({base,taxed,other},tax,output){
  return base+(taxed*policies[tax].income+other)*output
}
// Peaceful minutes until normal production, or the gap that peace cannot close.
export function recovery(mood,war,tax){
  if(mood<FULL)return {minutes:null,gap:FULL-mood}
  return {minutes:Math.ceil(Math.max(0,war-(mood-FULL))/policies[tax].recover),gap:0}
}
export function warPressure(kind,people,shelter=0){
  if(kind==='expedition')return 30
  return 25*(1-.4*(people>0?clamp(shelter/people):0))
}
