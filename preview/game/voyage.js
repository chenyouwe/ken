// One flight through open space. Nothing here draws.
// There are two ways to fly, and a flight can switch at any time. From above,
// the ship steers towards the held point and everything shares one plane.
// From the cockpit, input turns the nose and the same sector has real height:
// each thing keeps its own lift, and depth (0 to 1) says how much of it counts.
import {sector as place,beasts} from './sectors.js'
import {FEEL} from './feel.js'
import {addAces,addMates,stepAce,stepMates,stepMissiles,launch,soak,aceSize,DASH,OVER,MISSILE} from './aces.js'
import {skills as abilities,shipKit} from './refit.js'
export {beasts}
export const FIELD=46,HULL=100,CEILING=13
// Cockpit handling: turn rates, top pitch, gun range and gun cone. A pilot
// sees less than half of what surrounds them, so creatures ease off a little.
export const COCKPIT={strafe:.8,yaw:1.7,pitch:1.25,steep:1.15,range:18,cone:.42,pace:.7,bite:.5,power:2,cloak:1.8,bolt:.45}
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
export function createVoyage({seed=1,power=14,op=null,scale=1,calm=false,sector='belt',duel=null,mates=[],kit=shipKit()}={}){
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
  const v={view:'above',depth:0,rocks,ship:{spin:0,rise:0,lift:0,z:0,vz:0,pitch:0,x:0,y:0,vx:0,vy:0,turn:Math.PI/2,hull:HULL,guard:kit.guard,rest:9,wait:0},kit,ready:Object.fromEntries(kit.skills.map(k=>[k,0])),dash:0,over_:0,missiles:[],mates:[],slain:[],duel:!!duel,power:power*kit.power,scale,sector,foes,gems,vents,wells,station,bolts:[],
    cargo:{gold:0,power:0,ore:0},found:[],events:[],time:0,target:0,cleared:false,over:false}
  if(duel)addAces(v,duel,serial)
  if(mates.length)addMates(v,mates)
  return v
}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z??0)-(b.z??0)),flat=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const nose=ship=>[Math.cos(ship.pitch)*Math.cos(ship.turn),Math.cos(ship.pitch)*Math.sin(ship.turn),Math.sin(ship.pitch)]
const shift=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))
export function stepVoyage(v,input,dt){
  if(v.over)return v
  const {ship}=v,area=place(v.sector)
  v.time+=dt;v.events=[]
  const pay=gold=>{const n=Math.round(gold*v.scale*area.yield);v.cargo.gold+=n;return n}
  const record=kind=>{if(!v.found.includes(kind)){v.found.push(kind);v.events.push({type:'found',kind})}}
  // The shield takes the first blows, then the armour. A dash slips through.
  const hurt=n=>{
    if(v.dash>0)return
    n*=FEEL.harm;ship.rest=0
    const held=Math.min(ship.guard,n);ship.guard-=held
    ship.hull=Math.max(0,ship.hull-(n-held)/v.kit.tough)
  }
  // Every hit on an enemy goes through here, whoever fired.
  const slay=[],hit=(f,n)=>{
    if(f.kind==='ace')soak(f,n);else f.hp-=n
    if(f.hp<=0&&!slay.includes(f))slay.push(f)
  }
  for(const k in v.ready)v.ready[k]=Math.max(0,v.ready[k]-dt)
  v.dash=Math.max(0,v.dash-dt);v.over_=Math.max(0,v.over_-dt)
  const use=input.skill
  if(use&&v.ready[use]===0){
    v.ready[use]=abilities.find(x=>x.id===use).wait;v.events.push({type:'skill',id:use})
    if(use==='dash')v.dash=DASH.time
    if(use==='overload'){v.over_=OVER.time;ship.guard=Math.max(ship.guard,v.kit.guard,20)}
    if(use==='missile')launch(v,ship,v.foes.find(f=>f.id===v.target),MISSILE.count,v.power*MISSILE.power)
  }
  // Height eases in and out, so a change of view never teleports anything.
  const inside=v.view==='cockpit'
  v.depth=Math.max(0,Math.min(1,v.depth+(inside?dt:-dt)/.8))
  for(const o of [ship,...v.foes,...v.gems])o.z=(o.lift??0)*v.depth
  if(v.station)v.station.z=v.station.lift*v.depth
  // Everything that shoots aims at the ship's height as well.
  const shoot=(f,a,speed,harm,life)=>{
    const d=Math.max(.1,gap(f,ship)),level=speed*flat(f,ship)/d
    v.bolts.push({x:f.x,y:f.y,z:f.z,vx:level*Math.cos(a),vy:level*Math.sin(a),vz:speed*(ship.z-f.z)/d,harm,life})
  }
  const thrust=(area.slip?11:22)*FEEL.speed*v.kit.speed
  // Steering.
  if(inside){
    // Aiming slows a little over a target, and leans towards it while the
    // pilot is steering. Thumbs need it. A mouse or keys do not ask for it.
    let yaw=input.x*COCKPIT.yaw*FEEL.turn*v.kit.turn,climb=input.y*COCKPIT.pitch*FEEL.climb*v.kit.turn
    const mark=input.assist&&v.foes.find(f=>f.id===v.target)
    if(mark){
      const d=Math.max(.1,flat(mark,ship)),side=-shift(ship.turn,Math.atan2(mark.y-ship.y,mark.x-ship.x)),high=Math.atan2(mark.z-ship.z,d)-ship.pitch
      const near=Math.max(0,1-Math.hypot(side,high)/COCKPIT.cone)*FEEL.assist
      if(input.x||input.y||input.throttle||input.strafe){yaw=yaw*(1-near*.5)+side*near*2.5;climb=climb*(1-near*.5)+high*near*2.5}
    }
    const take=1-Math.exp(-FEEL.ease*dt)
    ship.spin+=(yaw-ship.spin)*take;ship.rise+=(climb-ship.rise)*take
    ship.turn-=ship.spin*dt
    ship.pitch=Math.max(-COCKPIT.steep,Math.min(COCKPIT.steep,ship.pitch+ship.rise*dt))
    const n=nose(ship),k=thrust*(input.throttle??0)*dt,side=thrust*COCKPIT.strafe*(input.strafe??0)*dt
    ship.vx+=n[0]*k;ship.vy+=n[1]*k;ship.vz+=n[2]*k
    ship.vx+=Math.sin(ship.turn)*side;ship.vy-=Math.cos(ship.turn)*side
  }else{ship.pitch*=Math.exp(-5*dt);ship.vz=ship.spin=ship.rise=0}
  const push=inside?0:Math.min(1,Math.hypot(input.x,input.y))
  if(push>.08){
    const a=Math.atan2(input.y,input.x)
    ship.turn+=shift(ship.turn,a)*Math.min(1,dt*7*FEEL.turn)
    ship.vx+=Math.cos(a)*push*thrust*dt;ship.vy+=Math.sin(a)*push*thrust*dt
  }
  if(v.dash>0){
    // Forward, or wherever the ship is already sliding.
    const n=inside?nose(ship):[Math.cos(ship.turn),Math.sin(ship.turn),0],s=inside&&input.strafe?Math.sign(input.strafe)*Math.min(1,Math.abs(input.strafe)*1.4):0,f=s?Math.max(.2,1-Math.abs(s)):1
    ship.vx=(n[0]*f+Math.sin(ship.turn)*s)*DASH.speed;ship.vy=(n[1]*f-Math.cos(ship.turn)*s)*DASH.speed;if(inside)ship.vz=n[2]*f*DASH.speed
  }
  const drag=Math.exp(-(area.slip?1:2.2)*dt);ship.vx*=drag;ship.vy*=drag;ship.vz*=drag
  ship.x+=ship.vx*dt;ship.y+=ship.vy*dt;ship.lift+=ship.vz*dt
  if(Math.abs(ship.lift)>CEILING){ship.lift=CEILING*Math.sign(ship.lift);ship.vz=0}
  ship.z=ship.lift*v.depth
  const out=Math.hypot(ship.x,ship.y)
  if(out>FIELD){ship.x*=FIELD/out;ship.y*=FIELD/out}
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
    const n=[(ship.x-k.x)/d,(ship.y-k.y)/d,(ship.z-k.z)/d],hit=-(ship.vx*n[0]+ship.vy*n[1]+ship.vz*n[2])
    ship.x+=n[0]*(near-d);ship.y+=n[1]*(near-d);ship.lift+=n[2]*(near-d)/v.depth
    if(hit>0){
      ship.vx+=n[0]*hit*1.6;ship.vy+=n[1]*hit*1.6;ship.vz+=n[2]*hit*1.6
      if(hit>2.5&&ship.rest>.35)hurt(Math.min(10,hit))
    }
  }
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
    if(f.awake)f.turn+=shift(f.turn,Math.atan2(ship.y-f.y,ship.x-f.x))*Math.min(1,dt*(b.turn??1.5))
    else f.turn+=Math.sin(v.time*.4+f.phase)*.35*dt
    f.hidden=!!b.cloak&&d>b.cloak*(inside?COCKPIT.cloak:1)&&f.hp===f.max
    if(b.shot&&f.awake){
      f.wait=(f.wait??1)-dt
      if(d<b.shot.range&&f.wait<=0){
        f.wait=b.shot.wait
        const aim=Math.atan2(ship.y-f.y,ship.x-f.x)
        for(let i=0;i<b.shot.fan;i++){shoot(f,aim+(i-(b.shot.fan-1)/2)*b.shot.spread,9,b.shot.harm,2)}
      }
    }
    // Spitters stop closing in once they have a clear shot.
    const go=f.awake?(b.shot&&!b.boss&&d<8?0:b.speed*FEEL.foe*(inside?COCKPIT.pace:1)):b.boss?0:Math.min(b.speed,1.5)
    f.x+=Math.cos(f.turn)*go*dt;f.y+=Math.sin(f.turn)*go*dt
    // Hunters climb and dive after the ship.
    if(f.awake)f.lift=(f.lift??0)+Math.max(-1,Math.min(1,ship.lift-(f.lift??0)))*b.speed*.6*dt
    if(Math.hypot(f.x,f.y)>FIELD-3)f.turn=Math.atan2(-f.y,-f.x)
    f.bite=(f.bite??0)-dt
    if(b.bite&&d<b.size+.9&&f.bite<=0){
      hurt(b.bite*(inside?COCKPIT.bite:1));f.bite=inside?1.6:1
      // A bite throws both apart, so contact is never a lock.
      const k=(b.boss?9:4)/Math.max(.3,d);ship.vx+=(ship.x-f.x)*k;ship.vy+=(ship.y-f.y)*k
    }
    if(b.calm&&!f.done){
      f.seen=d<WATCHING?f.seen+dt:Math.max(0,f.seen-dt)
      if(f.seen>=WATCH){f.done=true;record(f.kind);v.events.push({type:'song',z:f.z,gold:pay(b.gold),x:f.x,y:f.y})}
    }
  }
  for(const s of v.bolts){
    s.x+=s.vx*dt;s.y+=s.vy*dt;s.z=v.depth?s.z+s.vz*dt:0;s.life-=dt
    // One volley hurts once, however many of its bolts land.
    if(gap(s,ship)<1){if(ship.rest>.35)hurt(s.harm*(inside?v.duel?DUELSEAT.bolt:COCKPIT.bolt:1));s.life=0}
    else for(const m of v.mates)if(m.hp>0&&gap(s,m)<1.2){m.hp-=s.harm;s.life=0;if(m.hp<=0)v.events.push({type:'burst',x:m.x,y:m.y,z:m.z,gold:0,big:true});break}
  }
  v.bolts=v.bolts.filter(s=>s.life>0)
  // Own guns pick the closest threat. Gentle creatures are never a target.
  ship.wait-=dt
  // From the cockpit they only reach what lies ahead, so aiming matters.
  const ahead=nose(ship),sighted=f=>{
    const d=gap(f,ship),size=beasts[f.kind]?.size??(f.kind==='ace'?aceSize(f):1),range=v.kit.gun.range
    if(!inside)return d-size<RANGE*range
    const along=((f.x-ship.x)*ahead[0]+(f.y-ship.y)*ahead[1]+(f.z-ship.z)*ahead[2])/Math.max(.1,d)
    return d-size<COCKPIT.range*range&&Math.acos(Math.max(-1,Math.min(1,along)))<COCKPIT.cone+Math.atan2(size*.6,d)
  }
  const gun=v.kit.gun
  const seen=v.foes.filter(f=>!beasts[f.kind]?.calm&&!f.hidden&&sighted(f)).sort((a,b)=>gap(a,ship)-gap(b,ship)),prey=seen[0]
  v.target=prey?.id??0
  if(prey&&ship.wait<=0){
    ship.wait=gun.reload
    for(const f of seen.slice(0,gun.targets)){
      hit(f,v.power*gun.power*FEEL.power*(inside?v.duel?DUELSEAT.power:COCKPIT.power:1)*(v.over_>0?OVER.boost:1))
      v.events.push({type:'shot',gun:gun.id,x:f.x,y:f.y,z:f.z})
    }
  }
  if(v.mates.length)stepMates(v,dt,hit)
  if(v.missiles.length)stepMissiles(v,dt,{hit,hurt:n=>hurt(n*(inside?.8:1))})
  for(const prey of slay){
    v.foes=v.foes.filter(f=>f!==prey)
    const beast=beasts[prey.kind],gold=beast?pay(beast.gold):0
    if(beast)record(prey.kind)
    if(beast?.boss){v.slain.push(prey.kind);for(let i=0;i<3;i++)v.gems.push({id:-prey.id*10-i,x:prey.x+Math.cos(i*2.1)*2.4,y:prey.y+Math.sin(i*2.1)*2.4,kind:'ore',size:1,lift:prey.lift,z:prey.z})}
    v.events.push({type:'burst',x:prey.x,y:prey.y,z:prey.z,gold,big:!beast||!!beast.boss})
  }
  for(const g of v.gems)if(gap(g,ship)<(inside?2.6:1.9)){
    g.taken=true
    if(g.kind==='gold')v.events.push({type:'gem',z:g.z,gold:pay(g.size),x:g.x,y:g.y})
    else if(g.kind==='ore'){v.cargo.ore+=g.size;v.events.push({type:'gem',z:g.z,ore:g.size,x:g.x,y:g.y})}
    else{const power=Math.round(g.size*v.scale);v.cargo.power+=power;v.events.push({type:'gem',z:g.z,power,x:g.x,y:g.y})}
  }
  v.gems=v.gems.filter(g=>!g.taken)
  if((v.station||v.duel)&&!v.cleared&&!v.foes.some(f=>f.kind==='gun'||f.kind==='ace')){v.cleared=true;v.events.push({type:'cleared'})}
  if(!ship.hull)v.over=true
  return v
}
