// Optional, one per exploration trip. The cargo is independent of the
// contract reward, which requires getting the flagship home intact.
import {beasts,sector,sectors} from './sectors.js'

export const GATE=3.25,PAR=20,CENTRE=1.22
export const contracts={
  relay:{title:'穿越信标',goal:3,order:'依次飞入 3 道光环',detail:'每环修复 8 点船体，穿过中心加 10% 委托金币。20 秒内完成多得 1 份矿物。',gold:750,ore:2,energy:.4},
  mining:{title:'深空采样',goal:3,order:'采集 3 份矿物',detail:'跟随绿色标记飞近矿物。完成后可继续采集。',gold:1100,ore:1,energy:.55},
  survey:{title:'聆听星歌',goal:1,order:'伴飞记录 1 只温和生物',detail:'靠近蓝色目标，减速跟随直至记录完成。',gold:1400,ore:1,energy:.7},
  hunt:{title:'巨兽讨伐',goal:1,order:'击败本区首领',detail:'躲开蓄力攻击，击败后飞近残骸收集矿物。',gold:2200,ore:2,energy:.8}
}
export function reward(id,zone,scale=1,fast=false){
  const c=contracts[id]
  return {gold:Math.round(c.gold*zone.yield*scale),ore:c.ore+Number(id==='relay'&&fast),
    power:Math.round(c.energy*zone.cost*(scale<1?.25:1))}
}
// Each newly completed assignment charts one part of a shipping lane.
// Once all four are charted the colony earns freight each game day.
// Rewards for a first return are fixed, independent of the daily hold count.
export const lanes={
  belt:{gold:2100,power:140,trade:100,grid:12},
  frost:{gold:6500,power:420,trade:300,grid:28},
  ember:{gold:18500,power:1150,trade:850,grid:48},
  void:{gold:48000,power:2800,trade:2100,grid:100}
}
// Optional logistics after a sector has been fully explored. A shipment
// turns spare production into a small, fixed batch of upgrade materials.
// Neither the daily exploration quota nor any officer bonuses apply.
export const freight={
  belt:{gold:45000,power:8000,minutes:30,ore:3},
  frost:{gold:130000,power:24000,minutes:60,ore:3},
  ember:{gold:320000,power:72000,minutes:100,ore:4},
  void:{gold:550000,power:150000,minutes:150,ore:4}
}
const jobs=Object.keys(contracts)
export function createLog(book){
  const stamps=book.cleared??={}
  const times=book.times??={}
  const done=(area,id)=>stamps[area+'/'+id]===true
  const count=area=>jobs.reduce((n,id)=>n+Number(done(area,id)),0)
  const next=area=>jobs.find(id=>!done(area,id))
  const complete=area=>count(area)===jobs.length
  const open=()=>sectors.filter(x=>complete(x.id))
  const income={gold:0,power:0}
  let merit=0
  function refresh(){
    income.gold=income.power=merit=0
    for(const {id} of sectors){
      merit+=count(id)
      if(!complete(id))continue
      income.gold+=lanes[id].trade
      income.power+=lanes[id].grid
    }
  }
  function record(area,contract){
    const id=contract.id
    if(!Object.hasOwn(lanes,area)||!jobs.includes(id))return {}
    const result={}
    book.completed=(book.completed??0)+1
    if(contract.gates&&contract.elapsed>0){
      const t=contract.elapsed
      result.best=!times[area]||t<times[area]
      if(result.best)times[area]=t
      book.best=Math.min(book.best??Infinity,t)
    }
    if(!done(area,id)){
      stamps[area+'/'+id]=true
      result.first=lanes[area]
      result.linked=complete(area)
      refresh()
    }
    return result
  }
  refresh()
  return {done,count,next,complete,open,times,income,record,get merit(){return merit}}
}
// Match a story objective to a sector that still has what the pilot
// needs. A previously completed survey shouldn't keep sending them to
// the same whale when the next song can only be heard farther away.
export function planFor(stat,s,route){
  const open=sectors.slice(0,s.charted)
  if(stat==='flights')return [open[0],'relay']
  if(stat==='ore')return [open[0],'mining']
  if(stat==='charted'&&route&&!route.ready)return [route.from,'mining']
  if(stat==='codex'){
    const unknown=Object.entries(beasts).filter(([id])=>!s.codex[id]).map(([,b])=>b)
    for(const zone of open)if(unknown.some(b=>b.home===zone.id&&b.calm))return [zone,'survey']
    for(const zone of open)if(unknown.some(b=>b.home===zone.id&&!b.boss))return [zone,'mining']
  }
  if(stat==='bosses'||stat==='codex'){
    const area=open.find(x=>stat==='bosses'?!s.front.bosses[x.boss]:!s.codex[x.boss])
    if(area)return [area,'hunt']
  }
}
const near=(o,s)=>Math.hypot(o.x-s.x,o.y-s.y,(o.z??0)-s.z)

export function accept(v,id,random,calm){
  if(v.station||v.duel||!Object.hasOwn(contracts,id)||id==='hunt'&&calm)return
  const contract=v.contract={id,progress:0,complete:false,elapsed:0}
  if(id!=='relay')return
  // Hand-shaped slalom, mirrored on different flights. The lane is clear
  // at the gates even when flattened into the tactical view.
  const side=random()<.5?-1:1,climb=calm?1:2.6
  contract.gates=[[0,11,0],[side*(5+random()*3),22,climb],[-side*(3+random()*4),34,-climb*.7]].map(([x,y,lift],i)=>({x,y,lift,z:0,i}))
  contract.centres=0
  contract.trace={x:v.ship.x,y:v.ship.y,z:v.ship.z}
  for(const g of contract.gates){
    const prev=contract.gates[g.i-1]??{x:0,y:0}
    const dx=g.x-prev.x,dy=g.y-prev.y,d=Math.hypot(dx,dy)
    g.nx=dx/d;g.ny=dy/d
  }
  const clear=(o,r)=>contract.gates.every(g=>Math.hypot(o.x-g.x,o.y-g.y)>r)
  v.rocks=v.rocks.filter(o=>clear(o,GATE+o.r+1.1))
  v.wells=v.wells.filter(o=>clear(o,GATE+3.7))
  v.vents=v.vents.filter(o=>clear(o,GATE+4.6))
}
export function objective(v){
  const c=v.contract
  if(!c||c.complete)return null
  if(c.gates)return c.gates[c.progress]
  let target=null,distance=Infinity
  for(const o of c.id==='mining'?v.gems:v.foes){
    if(c.id==='mining'?o.kind!=='ore':c.id==='survey'?!beasts[o.kind]?.calm||o.done:!beasts[o.kind]?.boss)continue
    const d=near(o,v.ship)
    if(d<distance){target=o;distance=d}
  }
  return target
}
// In spatial flight the hull must cross the beacon plane. Test the swept
// segment so a dash on a slow device cannot skip the plane in one step.
// In the tactical view the gate is a horizontal capture zone instead.
function crossing(c,g,s,depth){
  const a=c.trace,x=s.x-g.x,y=s.y-g.y,z=s.z-g.z
  const along=x*g.nx+y*g.ny,was=(a.x-g.x)*g.nx+(a.y-g.y)*g.ny
  let side=g.ny*x-g.nx*y,up=z
  if(depth>.5){
    if(was*along<=0&&Math.abs(was-along)>1e-7){
      const t=along/(along-was)
      side+=(g.ny*(a.x-s.x)-g.nx*(a.y-s.y))*t
      up+=(a.z-s.z)*t
    }else if(Math.abs(along)>.14)return Infinity
  }else if(x*x+y*y+z*z>=GATE*GATE)return Infinity
  return Math.hypot(side,up)
}
export function track(v,dt){
  const c=v.contract
  if(!c||c.complete||v.over)return
  if(c.gates){
    for(const g of c.gates)g.z=g.lift*v.depth
    const g=c.gates[c.progress]
    // Start the stopwatch when the ship actually sets off.
    if(!c.started&&Math.hypot(v.ship.vx,v.ship.vy,v.ship.vz)>.5)c.started=true
    if(c.started)c.elapsed+=dt
    const offset=crossing(c,g,v.ship,v.depth)
    c.trace.x=v.ship.x;c.trace.y=v.ship.y;c.trace.z=v.ship.z
    if(offset<GATE){
      g.passed=v.time;g.precise=offset<=CENTRE
      if(g.precise)c.centres++
      c.progress++
      v.ship.hull=Math.min(100,v.ship.hull+8)
      v.events.push({type:'gate',x:g.x,y:g.y,z:g.z,precise:g.precise})
    }
  }else if(c.id==='mining')c.progress=Math.min(contracts.mining.goal,v.cargo.ore)
  else if(c.id==='hunt')c.progress=v.slain.length
  else if(c.id==='survey'&&v.found.some(k=>beasts[k]?.calm))c.progress=1
  if(c.progress>=contracts[c.id].goal){
    c.complete=true
    c.fast=!!c.gates&&c.elapsed<=PAR
    c.prize=reward(c.id,sector(v.sector),v.scale,c.fast)
    if(c.centres){
      c.bonus=Math.round(c.prize.gold*c.centres*.1)
      c.prize.gold+=c.bonus
    }
    v.events.push({type:'contract',fast:c.fast})
  }
}
