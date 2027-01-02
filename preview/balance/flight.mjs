// Deterministic flight checks. The pilot has bounded stick travel and
// refreshes its decisions six times per second, using only ordinary inputs.
// This is a tuning tool, not an estimate of how often real people will win.
import {createVoyage,stepVoyage,random} from '../game/voyage.js'
import {shift} from '../game/pilot.js'
import {storyDuels,challengers} from '../game/rivals.js'
import {shipKit} from '../game/refit.js'
import {objective} from '../game/contracts.js'
import {sectors} from '../game/sectors.js'

export const builds={
  launch:{level:4,power:14,modules:[0,0,0,0],guns:0,cruisers:0},
  scout:{level:7,power:14,modules:[1,1,0,0],guns:0,cruisers:0},
  patrol:{level:12,power:18,modules:[3,2,1,1],guns:1,cruisers:0},
  fleet:{level:18,power:22,modules:[4,4,2,3],guns:2,cruisers:1,wing:true},
  command:{level:28,power:22,modules:[6,6,4,5],guns:3,cruisers:2,wing:true},
  veteran:{level:31,power:22,modules:[9,9,8,8],guns:5,cruisers:3,wing:true}
}
const clamp=x=>Math.max(-1,Math.min(1,x))
const distance=(s,o)=>Math.hypot(o.x-s.x,o.y-s.y,o.z-s.z)
const nearest=v=>v.foes.reduce((m,f)=>!m||distance(v.ship,f)<distance(v.ship,m)?f:m,null)
export function sortie({seed=1,stage='scout',arena='luoyan',view='chase',gun='pulse',style='pilot',limit=110}={}){
  const {level,power,modules:[barrel,shield,engine,hull],guns,cruisers,wing}=builds[stage]
  const kit=shipKit({modules:{gun:barrel,shield,engine,hull},level,tech:{guns,shields:guns},gun})
  const d=typeof arena==='number'?challengers(arena,seed)[1]:storyDuels[arena]
  const mates=Array.from({length:cruisers},()=>({hull:'cruiser',hp:180+level*14,power:power*.5}))
  if(wing)mates.push({hull:'scout',hp:130+10*level,power:power*.4})
  const sector=d?.arena??(arena==='relay'?'belt':arena)
  const v=createVoyage({power,duel:d?.ships,kit,sector,seed:seed*7919,calm:arena==='relay',contract:d?null:arena==='relay'?'relay':'hunt',mates})
  return fly(v,{view,style,limit,seed})
}
// Also run an actual campaign sortie with its own loadout, enemies and cargo.
export function fly(v,{view='chase',style='pilot',limit=95,seed=1}={}){
  const kit=v.kit
  v.depth=Number(view!=='above');v.view=view
  const s=v.ship,r=random(seed*1471),phase=r()*6.28
  let input={x:0,y:0},hits=0,warnings=0
  for(let i=0;i<limit*60&&!v.over&&!v.cleared&&!v.contract?.complete;i++){
    if(!(i%10)&&style!=='idle'){
      let o=objective(v)??nearest(v)
      if(v.station)o=nearest({...v,foes:v.foes.filter(f=>f.kind==='gun')})
      if(!o)break
      const dx=o.x-s.x,dy=o.y-s.y,dz=o.z-s.z,gap=distance(s,o),a=Math.atan2(dy,dx)
      const error=shift(s.turn,a),climb=Math.atan2(dz,Math.hypot(dx,dy))-s.pitch
      const relay=['relay','mining'].includes(v.contract?.id),survey=v.contract?.id==='survey',expert=style==='pilot',side=Math.sin(phase+v.time*1.8)>0?1:-1
      const strafe=expert&&!relay&&!survey&&gap<16?side*.77:0
      // Approach in range, follow the target, and evade a warned attack.
      let skill=null
      if(expert&&!relay&&!survey){
        const incoming=v.missiles.some(m=>m.foe&&m.ship&&distance(s,m)<3)
        if(!v.ready.dash&&(incoming||o.charge)&&v.ready.dash!==undefined)skill='dash'
        else if(v.order&&!v.order.spent&&({karim:s.hull<76,luo:incoming||!!v.target&&v.time>3,qi:gap<14&&s.guard<8})[v.order.id])skill='order'
        else if(!v.ready.overload&&v.ready.overload!==undefined&&gap<15&&s.guard<kit.guard*.65)skill='overload'
        else if(!v.ready.missile&&v.ready.missile!==undefined&&v.target&&gap<16)skill='missile'
      }
      if(view==='above'){
        const forward=clamp((gap-(relay?0:survey?4:8.5))*.32)
        input={x:Math.cos(a)*forward-Math.sin(a)*strafe,y:Math.sin(a)*forward+Math.cos(a)*strafe,skill}
      }else{
        const noise=expert?.05:.13
        input={x:clamp(-error*2.45+(r()-.5)*noise),y:clamp(climb*2.75+(r()-.5)*noise),strafe,skill,assist:true,
          throttle:Math.abs(error)>1.25?0:relay?Math.min(.83,.26+gap*.069):clamp((gap-(survey?4:11))*.19)}
      }
    }
    stepVoyage(v,input,1/60)
    for(const e of v.events){if(e.type==='warning')warnings++;if(e.type==='shot')hits++}
  }
  return {won:v.cleared||v.contract?.complete||false,time:v.time,hull:s.hull,guard:s.guard,hits,warnings,progress:v.contract?.progress}
}
export function report(count=12){
  const rows=[]
  for(const [stage,arena] of [['launch','relay'],['scout','luoyan'],['scout',0],['patrol',2],['fleet','night'],['command','qiheng'],['command',6],['veteran',9],...sectors.map((x,i)=>[['scout','patrol','fleet','command'][i],x.id])]){
    const row={stage,arena}
    for(const [view,style] of [['above','idle'],['above','pilot'],['chase','aim'],['chase','pilot']]){
      const trials=Array.from({length:count},(_,i)=>sortie({stage,arena,view,style,seed:i+1}))
      const wins=trials.filter(t=>t.won)
      const mid=k=>Math.round(wins.map(w=>w[k]).sort((a,b)=>a-b)[wins.length>>1])
      row[view+' '+style]=wins.length?wins.length+'/'+count+' '+mid('time')+'s '+mid('hull')+'hp':'0/'+count
    }
    rows.push(row)
  }
  return rows
}
