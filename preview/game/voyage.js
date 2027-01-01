// One flight through open space. Nothing here draws.
// Chart and two spatial views share one simulation, including during handoffs.
import {COCKPIT,confine,helm,inSpace,nose,shift,steer} from './pilot.js'
export {nose,COCKPIT}
import {sector as place,beasts} from './sectors.js'
import {orderFor,command,tactics} from './tactics.js'
import {accept,track} from './contracts.js'
import {FEEL} from './feel.js'
import {addAces,addMates,stepAce,stepMates,stepMissiles,launch,soak,aceSize,DASH,OVER,MISSILE} from './aces.js'
import {skills as abilities,shipKit} from './refit.js'
export {beasts}
export const FIELD=46,HULL=100,CEILING=13
// Captains fight a pilot on more even terms than creatures do.
export const DUELSEAT={power:1.4,bolt:.85}
export const VOYAGE={full:3,later:.25,salvage:.5}
// Hot columns warn, then burst. Wells pull, and their core crushes.
export const VENT={radius:4.6,period:6.5,warn:4.3,burst:5.7,harm:20},WELL={radius:9,core:1.7,pull:19,harm:26}
export const heat=(vent,time)=>(time+vent.phase)%VENT.period
const BOLT=11,RANGE=11,WATCH=4,WATCHING=8
export function random(seed){let v=seed%2147483646+1;return()=>((v=v*16807%2147483647)-1)/2147483646}
// op is an enemy station to attack, or null for free exploration. The very
// first flight is calm: few hunters, and nothing sleeping in the deep.
// duel holds enemy ships. An arena has nothing else in it. kit is the refit.
export function createVoyage({seed=1,power=14,op=null,scale=1,calm=false,contract=null,sector='belt',duel=null,mates=[],kit=shipKit()}={}){
  const area=place(sector),r=random(seed),spot=(near,far)=>{const a=r()*6.283,d=near+r()*(far-near);return {x:d*Math.cos(a),y:d*Math.sin(a)}}
  let serial=1
  const foes=[],gems=[]
  const add=(kind,at)=>foes.push({id:serial++,kind,...at,hp:beasts[kind].hp,max:beasts[kind].hp,turn:r()*6.283,seen:0,phase:r()*9})
  if(!duel)for(const [kind,groups,members,near,far] of area.packs)for(let i=0;i<(calm&&kind==='mite'?1:groups);i++){
    const c=calm&&kind==='whale'?spot(9,18):spot(near,far)
    for(let j=0;j<members;j++)add(kind,members>1?{x:c.x+r()*4-2,y:c.y+r()*4-2}:c)
  }
  if(!op&&!calm&&!duel)add(area.boss,spot(37,41))
  if(!duel)for(let i=0;i<14;i++)gems.push({id:serial++,...spot(6,40),kind:i%3?'gold':'power',size:i%3?120:12})
  if(!duel)for(let i=0;i<5;i++)gems.push({id:serial++,...spot(12,40),kind:'ore',size:1})
  const vents=Array.from({length:duel?0:area.vents??0},()=>({...spot(9,40),phase:r()*VENT.period}))
  // Wells keep clear of each other and of the sleeping hunter.
  const wells=[],lair=foes.find(f=>beasts[f.kind].boss)
  for(let i=0;i<400&&wells.length<(duel?0:area.wells??0);i++){
    const w=spot(15,38)
    if((!lair||gap(w,lair)>14)&&wells.every(o=>gap(o,w)>15))wells.push(w)
  }
  let station=null
  if(op){
    station={...spot(29,31),name:op.name}
    op.hp.forEach((hp,i)=>{
      const a=Math.atan2(-station.y,-station.x)+(i-1)*1.25
      foes.push({id:serial++,kind:'gun',x:station.x+3.4*Math.cos(a),y:station.y+3.4*Math.sin(a),hp:hp*5,max:hp*5,fire:op.fire[i],main:hp===Math.max(...op.hp),turn:a,wait:1+i*.5})
    })
  }
  // Heights and boulders come from their own dice, so layouts seen from above
  // stay the same. Boulders only get in the way when there is height to use.
  const h=random(seed*3+11),lift=n=>(h()*2-1)*n
  for(const f of foes)if(f.kind!=='gun')f.lift=lift(calm?4:9)
  for(const g of gems)g.lift=lift(calm?5:10)
  if(station){station.lift=lift(6);for(const f of foes)if(f.kind==='gun')f.lift=station.lift}
  for(const o of [...foes,...gems])o.z=0
  const rocks=[]
  for(let i=0;i<500&&rocks.length<46;i++){
    const a=h()*6.283,d=8+h()*36,k={x:d*Math.cos(a),y:d*Math.sin(a),z:lift(CEILING),r:.7+h()*h()*2.6,phase:h()*6}
    if((!station||Math.hypot(station.x-k.x,station.y-k.y)>k.r+8)&&wells.every(w=>gap(w,k)>k.r+WELL.radius)&&gems.every(g=>Math.hypot(g.x-k.x,g.y-k.y,g.lift-k.z)>k.r+2.4))rocks.push(k)
  }
  const v={view:'above',depth:0,rocks,ship:{...helm(),hull:HULL,guard:kit.guard,rest:9,wait:0},kit,ready:Object.fromEntries(kit.skills.map(k=>[k,0])),dash:0,over_:0,counter:0,evaded:false,missiles:[],mates:[],slain:[],duel:!!duel,power:power*kit.power,scale,sector,foes,gems,vents,wells,station,bolts:[],
    cargo:{gold:0,power:0,ore:0},found:[],events:[],time:0,target:0,cleared:false,over:false}
  v.order=orderFor(kit.command)
  if(duel)addAces(v,duel,serial)
  if(mates.length)addMates(v,mates)
  if(contract)accept(v,contract,random(seed*5+31),calm)
  return v
}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z??0)-(b.z??0)),flat=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export function stepVoyage(v,input,dt){
  if(v.over||v.duel&&v.cleared)return v
  const {ship}=v,area=place(v.sector)
  v.time+=dt;v.events=[]
  command(v,input.skill==='order',dt)
  const order=v.order?.left>0?tactics[v.order.id]:null
  const pay=gold=>{const n=Math.round(gold*v.scale*area.yield);v.cargo.gold+=n;return n}
  const record=kind=>{if(!v.found.includes(kind)){v.found.push(kind);v.events.push({type:'found',kind})}}
  // The shield takes the first blows, then the armour. A dash slips through.
  const hurt=n=>{
    if(v.dash>0)return
    n*=FEEL.harm*(order?.damage??1);ship.rest=0
    const held=Math.min(ship.guard,n);ship.guard-=held
    ship.hull=Math.max(0,ship.hull-(n-held)/v.kit.tough)
  }
  // One reward for a timed dash, no matter how many pellets cross the ship.
  function evade(){
    if(!v.dash||v.evaded)return
    v.evaded=true;v.counter=3
    v.ready.dash=Math.max(0,v.ready.dash-1.5)
    ship.guard=Math.max(ship.guard,Math.min(v.kit.guard,ship.guard+10))
    v.events.push({type:'evade'})
  }
  // Every hit on an enemy goes through here, whoever fired.
  const slay=[],hit=(f,n)=>{
    if(f.kind==='ace'){
      const shield=f.guard
      soak(f,f.open>0?n*1.25:n)
      if(!f.broken&&shield>0&&!f.guard&&f.hp>0){
        f.broken=true;f.jam=1.35;f.open=2.4
        v.events.push({type:'break',id:f.id,x:f.x,y:f.y,z:f.z})
      }
    }else f.hp-=n
    if(f.hp<=0&&!slay.includes(f))slay.push(f)
  }
  for(const k in v.ready)v.ready[k]=Math.max(0,v.ready[k]-dt)
  v.dash=Math.max(0,v.dash-dt);v.over_=Math.max(0,v.over_-dt)
  v.counter=Math.max(0,v.counter-dt)
  const use=input.skill
  if(use&&v.ready[use]===0){
    v.ready[use]=abilities.find(x=>x.id===use).wait;v.events.push({type:'skill',id:use})
    if(use==='dash'){
      v.dash=DASH.time;v.evaded=false
      ship.dodge=inSpace(v.view)&&Math.abs(input.strafe)>.34?input.strafe:0
      ship.rollTime=ship.roll=0
    }
    if(use==='overload'){v.over_=OVER.time;ship.guard=Math.max(ship.guard,v.kit.guard,20)}
    if(use==='missile')launch(v,ship,v.foes.find(f=>f.id===v.target),MISSILE.count,v.power*MISSILE.power)
  }
  // Height eases in and out, so a change of view never teleports anything.
  const inside=inSpace(v.view)
  v.depth=Math.max(0,Math.min(1,v.depth+(inside?dt:-dt)/.8))
  for(const f of v.foes)f.z=(f.lift??0)*v.depth
  for(const g of v.gems)g.z=(g.lift??0)*v.depth
  if(v.station)v.station.z=v.station.lift*v.depth
  // Everything that shoots aims at the ship's height as well.
  const shoot=(f,a,speed,harm,life,aim=ship)=>{
    const d=Math.max(.1,gap(f,aim)),level=speed*flat(f,aim)/d
    v.bolts.push({x:f.x,y:f.y,z:f.z,vx:level*Math.cos(a),vy:level*Math.sin(a),vz:speed*(aim.z-f.z)/d,harm,life})
  }
  if(input.brake&&!ship.brake&&Math.hypot(ship.vx,ship.vy,ship.vz)>1)v.events.push({type:'brake'})
  steer(v,input,area.slip,dt)
  if(v.dash>0){
    for(const m of v.missiles)if(m.foe&&m.ship&&gap(ship,m)<3.6){
      // A lock lost at close range cannot turn back into the pilot.
      m.life=0;evade()
    }
    for(const b of v.bolts)if(gap(ship,b)<1.85)evade()
  }
  confine(ship,FIELD,CEILING,v.depth)
  for(const w of v.wells){
    const d=gap(w,ship)
    if(d<WELL.radius){const k=WELL.pull*(1-d/WELL.radius)*dt/Math.max(.5,d);ship.vx+=(w.x-ship.x)*k;ship.vy+=(w.y-ship.y)*k;if(inside)ship.vz-=ship.z*k}
    if(d<WELL.core)hurt(WELL.harm*dt)
  }
  for(const e of v.vents){
    const hot=heat(e,v.time)>VENT.burst
    if(hot&&!e.spent&&flat(e,ship)<VENT.radius){e.spent=true;hurt(VENT.harm)}
    if(!hot)e.spent=false
  }
  if(v.depth>.6)for(const k of v.rocks){
    const d=gap(k,ship),near=k.r*1.22+.9
    if(d>=near)continue
    // Bounce off along the line between both centres.
    const n=d>1e-7?[(ship.x-k.x)/d,(ship.y-k.y)/d,(ship.z-k.z)/d]:[-Math.cos(ship.turn),-Math.sin(ship.turn),0],hit=-(ship.vx*n[0]+ship.vy*n[1]+ship.vz*n[2])
    ship.x+=n[0]*(near-d);ship.y+=n[1]*(near-d);ship.lift+=n[2]*(near-d)/v.depth
    if(hit>0){
      ship.vx+=n[0]*hit*1.6;ship.vy+=n[1]*hit*1.6;ship.vz+=n[2]*hit*1.6
      if(hit>2.5&&ship.rest>.35){
        hurt(Math.min(10,hit));v.events.push({type:'impact',x:ship.x-n[0],y:ship.y-n[1],z:ship.z-n[2]})
      }
    }
  }
  if(v.depth>.6)confine(ship,FIELD,CEILING,v.depth)
  ship.rest+=dt
  if(ship.rest>3.5)ship.guard=Math.max(ship.guard,Math.min(v.kit.guard,ship.guard+v.kit.guard*.16*dt))
  if(ship.rest>5&&!v.duel)ship.hull=Math.min(HULL,ship.hull+4*dt)
  // Creatures and guns.
  for(const f of v.foes){
    const d=gap(f,ship),b=beasts[f.kind]
    if(f.kind==='ace'){stepAce(v,f,dt,{shoot,inside,field:FIELD,foe:FEEL.foe});continue}
    if(f.kind==='gun'){
      f.wait-=dt
      if(d<13){
        // Aim ahead of a moving ship. The main gun fires a fan of three.
        const lead=.45*d/BOLT
        f.turn=Math.atan2(ship.y+ship.vy*lead-f.y,ship.x+ship.vx*lead-f.x)
        if(f.wait<=0){
          f.wait=f.main?2:1.6
          for(const k of f.main?[-.22,0,.22]:[0])shoot(f,f.turn+k,BOLT,2+f.fire*.3,17/BOLT)
        }
      }
      continue
    }
    if(b.sight&&(d<b.sight||f.hp<f.max))f.awake=true
    if(d>28)f.awake=false
    // Once the warning begins the boss commits to a trajectory. Dodging
    // across it works in both spatial views as well as on the chart.
    if(b.boss){
      if(!f.awake){f.warn=f.charge=f.echo=0;f.cycle=1.4}
      else{
        f.cycle=(f.cycle??1.4)-dt
        const rush=!b.shot,second=f.hp<=f.max*.5
        const volley=offset=>{
          for(let i=0;i<b.shot.fan;i++){
            const dir=f.heading+(i-(b.shot.fan-1)/2+offset)*b.shot.spread
            shoot(f,dir,second?10.8:9,b.shot.harm,2,f.aim)
          }
        }
        if(f.echo>0&&(f.echo-=dt)<=0)volley(.5)
        if(f.cycle<=0&&d<(rush?16:b.shot.range)){
          f.aim={x:ship.x,y:ship.y,z:ship.z}
          f.heading=Math.atan2(ship.y-f.y,ship.x-f.x)
          f.warn=rush?1.25:.95
          f.cycle=(rush?5.2:b.shot.wait+1.4)*(second?.8:1)
          v.events.push({type:'warning',kind:f.kind})
        }
        if(f.warn>0){
          f.warn=Math.max(0,f.warn-dt)
          f.turn+=shift(f.turn,f.heading)*(1-Math.exp(-6*dt))
          if(!f.warn){
            if(rush){f.charge=f.kind==='wyrm'?.95:1.15;f.turn=f.heading}
            else{volley(0);if(second)f.echo=.68}
          }
        }else if(f.charge>0)f.charge=Math.max(0,f.charge-dt)
      }
    }
    if(f.awake&&!f.warn&&!f.charge)f.turn+=shift(f.turn,Math.atan2(ship.y-f.y,ship.x-f.x))*Math.min(1,dt*(b.turn??1.5))
    else if(!f.awake)f.turn+=Math.sin(v.time*.4+f.phase)*.35*dt
    f.hidden=!!b.cloak&&d>b.cloak*(inside?COCKPIT.cloak:1)&&f.hp===f.max
    if(b.shot&&f.awake&&!b.boss){
      f.wait=(f.wait??1)-dt
      if(d<b.shot.range&&f.wait<=0){
        f.wait=b.shot.wait
        const aim=Math.atan2(ship.y-f.y,ship.x-f.x)
        for(let i=0;i<b.shot.fan;i++){shoot(f,aim+(i-(b.shot.fan-1)/2)*b.shot.spread,9,b.shot.harm,2)}
      }
    }
    // Spitters stop closing in once they have a clear shot.
    const go=f.warn?0:f.charge?(f.kind==='wyrm'?16:12):f.awake?(b.shot&&!b.boss&&d<8?0:b.speed*FEEL.foe*(inside?COCKPIT.pace:1)):b.boss?0:Math.min(b.speed,1.5)
    f.x+=Math.cos(f.turn)*go*dt;f.y+=Math.sin(f.turn)*go*dt
    // Hunters climb and dive after the ship.
    if(f.awake)f.lift=(f.lift??0)+Math.max(-1,Math.min(1,ship.lift-(f.lift??0)))*b.speed*.6*dt
    if(Math.hypot(f.x,f.y)>FIELD-3){f.turn=Math.atan2(-f.y,-f.x);f.charge=0}
    f.bite=(f.bite??0)-dt
    if(f.charge&&d<b.size+2.2)evade()
    if(b.bite&&!f.warn&&d<b.size+.9&&f.bite<=0){
      hurt(b.bite*(f.charge?1.35:1)*(inside?COCKPIT.bite:1));f.bite=inside?1.6:1
      // A bite throws both apart, so contact is never a lock.
      const k=(b.boss?9:4)/Math.max(.3,d);ship.vx+=(ship.x-f.x)*k;ship.vy+=(ship.y-f.y)*k
    }
    if(b.calm&&!f.done){
      f.seen=d<WATCHING?f.seen+dt:Math.max(0,f.seen-dt)
      f.listen=WATCH*(v.kit.watch??1)
      if(f.seen>=f.listen){f.done=true;record(f.kind);v.events.push({type:'song',z:f.z,gold:pay(b.gold),x:f.x,y:f.y})}
    }
  }
  for(const s of v.bolts){
    s.x+=s.vx*dt;s.y+=s.vy*dt;s.z=v.depth?s.z+s.vz*dt:0;s.life-=dt
    // One volley hurts once, however many of its bolts land.
    if(gap(s,ship)<1){
      const scale=v.duel?(inside?DUELSEAT.bolt:.92):(inside?COCKPIT.bolt:1)
      if(ship.rest>.35)hurt(s.harm*scale)
      s.life=0
    }
    else for(const m of v.mates)if(m.hp>0&&gap(s,m)<1.2){m.hp-=s.harm;s.life=0;if(m.hp<=0)v.events.push({type:'burst',x:m.x,y:m.y,z:m.z,gold:0,big:true});break}
  }
  if(v.bolts.length)v.bolts=v.bolts.filter(s=>s.life>0)
  // Own guns pick the closest threat. Gentle creatures are never a target.
  ship.wait-=dt
  // From the cockpit they only reach what lies ahead, so aiming matters.
  const ahead=nose(ship),sighted=f=>{
    const d=gap(f,ship),size=beasts[f.kind]?.size??(f.kind==='ace'?aceSize(f):1),range=v.kit.gun.range
    if(!inside)return d-size<(v.duel?12.5:RANGE)*range
    const along=((f.x-ship.x)*ahead[0]+(f.y-ship.y)*ahead[1]+(f.z-ship.z)*ahead[2])/Math.max(.1,d)
    return d-size<COCKPIT.range*range&&Math.acos(Math.max(-1,Math.min(1,along)))<COCKPIT.cone+Math.atan2(size*.6,d)
  }
  const gun=v.kit.gun
  // Find at most three in-range ships in a single pass. Sorting the whole
  // swarm, including new distance calls per comparison, was a frame hot spot.
  const seen=v.aim??=[],ranges=v.ranges??=[]
  seen.length=ranges.length=0
  for(const f of v.foes){
    if(beasts[f.kind]?.calm||f.hidden||!sighted(f))continue
    const d=gap(f,ship)
    let i=seen.length
    while(i&&d<ranges[i-1])i--
    if(i>=gun.targets)continue
    for(let j=Math.min(seen.length,gun.targets-1);j>i;j--){seen[j]=seen[j-1];ranges[j]=ranges[j-1]}
    seen[i]=f;ranges[i]=d
  }
  const prey=seen[0]
  v.target=prey?.id??0
  if(prey&&ship.wait<=0){
    ship.wait=gun.reload/(order?.rate??1)+Math.max(-dt,ship.wait)
    for(const f of seen){
      hit(f,v.power*gun.power*FEEL.power*(inside?v.duel?DUELSEAT.power:COCKPIT.power:1)*(v.over_>0?OVER.boost:1)*(v.counter>0?1.25:1))
      v.events.push({type:'shot',gun:gun.id,x:f.x,y:f.y,z:f.z})
    }
  }
  if(v.mates.length)stepMates(v,dt,hit)
  if(v.missiles.length)stepMissiles(v,dt,{hit,hurt:n=>{
    // Closely grouped warheads share the blast. A single volley should not
    // delete a full-strength corvette between two phone frames.
    const follow=v.time-(ship.lastMissile??-1)<.38
    ship.lastMissile=v.time
    hurt(n*(inside?.8:1)*(follow?.26:1))
  }})
  for(const prey of slay){
    v.foes=v.foes.filter(f=>f!==prey)
    const beast=beasts[prey.kind],gold=beast?pay(beast.gold):0
    if(beast)record(prey.kind)
    if(beast?.boss){v.slain.push(prey.kind);for(let i=0;i<3;i++)v.gems.push({id:-prey.id*10-i,x:prey.x+Math.cos(i*2.1)*2.4,y:prey.y+Math.sin(i*2.1)*2.4,kind:'ore',size:1,lift:prey.lift,z:prey.z})}
    v.events.push({type:'burst',x:prey.x,y:prey.y,z:prey.z,gold,big:!beast||!!beast.boss})
  }
  for(const g of v.gems)if(gap(g,ship)<(inside?2.6:1.9)*(v.kit.pickup??1)){
    g.taken=true
    if(g.kind==='gold')v.events.push({type:'gem',z:g.z,gold:pay(g.size),x:g.x,y:g.y})
    else if(g.kind==='ore'){v.cargo.ore+=g.size;v.events.push({type:'gem',z:g.z,ore:g.size,x:g.x,y:g.y})}
    else{const power=Math.round(g.size*v.scale);v.cargo.power+=power;v.events.push({type:'gem',z:g.z,power,x:g.x,y:g.y})}
  }
  v.gems=v.gems.filter(g=>!g.taken)
  if(!ship.hull)v.over=true
  if((v.station||v.duel&&!v.over)&&!v.cleared&&!v.foes.some(f=>f.kind==='gun'||f.kind==='ace')){
    v.cleared=true;v.events.push({type:'cleared'})
    // Don't leave incoming missile warnings over a finished duel.
    if(v.duel){v.missiles.length=v.bolts.length=0;v.target=0}
  }
  track(v,dt)
  return v
}
