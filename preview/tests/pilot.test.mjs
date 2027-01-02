import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createVoyage,stepVoyage,FIELD,CEILING} from '../game/voyage.js'
import {confine,helm,inSpace,nextView,nose,steer,shift} from '../game/pilot.js'
import {shipKit} from '../game/refit.js'
import {ace} from '../game/rivals.js'
import {sortie} from '../balance/flight.mjs'
import {frameBudget} from '../game/frameBudget.js'

const still={x:0,y:0,throttle:0,strafe:0},forward={...still,throttle:1}
function ship(settings={}){
  const v=createVoyage({kit:shipKit({level:15,modules:{shield:2}}),...settings})
  return Object.assign(v,{view:'chase',depth:1,foes:[],gems:[],rocks:[],vents:[],wells:[]})
}
function hold(v,input,seconds,hz=60){
  for(let i=0;i<Math.round(seconds*hz);i++)stepVoyage(v,input,1/hz)
}
const close=(a,b,epsilon=.01)=>assert.ok(Math.abs(a-b)<=epsilon,a+' != '+b)
test('optional steering assists a held throttle, never overriding a turn or a stopped ship',()=>{
  for(const sector of ['belt','frost','void']){
    const v=ship({seed:6183,sector,contract:'relay'})
    hold(v,{...still,guide:true},2);close(v.ship.y,0);close(v.contract.elapsed,0)
    hold(v,{...forward,guide:true},14)
    assert.ok(v.contract.complete,sector)
  }
  const a=ship({contract:'relay'}),b=ship({contract:'relay'})
  hold(a,{...forward,x:-.6,y:.3,guide:true},.35)
  hold(b,{...forward,x:-.6,y:.3},.35)
  assert.deepEqual(a.ship,b.ship)
})
test('guidance cannot track undetected ore beyond the dark sector radar',()=>{
  const v=ship({contract:'mining',sector:'void'})
  v.gems.push({x:32,y:0,z:0,lift:0,kind:'ore'})
  hold(v,{...forward,guide:true},.35)
  close(v.ship.turn,Math.PI/2)
  v.gems[0].x=12
  hold(v,{...forward,guide:true},.35)
  assert.ok(v.ship.turn<1.3)
})
test('the three views cycle without changing game coordinates or heading',()=>{
  assert.equal(nextView(nextView(nextView('above'))),'above')
  const v=ship(),s=v.ship
  s.lift=5;hold(v,still,1)
  for(const view of ['cockpit','above','chase']){
    v.view=view;stepVoyage(v,still,1/60)
    assert.ok(Math.abs(v.depth-Number(inSpace(view)))<1)
    hold(v,still,1)
    close(s.z,inSpace(view)?5:0)
    close(s.turn,Math.PI/2);close(s.x,0);close(s.y,0)
  }
})
test('thrust ramps, the nose banks under commanded yaw and returns to level',()=>{
  const v=ship(),s=v.ship
  stepVoyage(v,forward,1/60)
  assert.ok(s.vy>0&&s.vy<1&&s.throttle<.25)
  hold(v,forward,1.5)
  assert.ok(s.vy>9&&s.vy<10)
  hold(v,{...forward,x:1,y:.35},.45)
  assert.ok(s.bank>.25&&s.pitch>.08&&s.turn<1&&s.vx>0&&s.vz>0)
  close(Math.hypot(...nose(s)),1)
  hold(v,still,1.5);close(s.bank,0);close(s.spin,0);close(s.rise,0)
})
test('turning toward a point behind the ship cannot instantly reverse thrust',()=>{
  const v=ship();v.view='above'
  for(let i=0;i<5;i++)steer(v,{x:0,y:-1},false,1/60)
  assert.ok(Math.abs(v.ship.vy)<.35)
  hold(v,{x:0,y:-1},2)
  assert.ok(v.ship.vy<-8)
  close(shift(Math.PI-.02,-Math.PI+.02),.04)
})
test('coasting, braking and ground-relative ice drift use distinct deceleration',()=>{
  const normal=ship(),ice=ship({sector:'frost'}),braked=ship()
  for(const v of [normal,ice,braked])v.ship.vy=9
  stepVoyage(braked,{...forward,brake:true},1/60)
  assert.ok(braked.events.some(e=>e.type==='brake'))
  hold(braked,forward,.3);hold(normal,still,.3);hold(ice,still,.3)
  assert.ok(braked.ship.vy<1&&braked.ship.vy<normal.ship.vy&&normal.ship.vy<ice.ship.vy)
})
test('motion is consistent across 30, 60 and 120 Hz',()=>{
  const move=hz=>{
    const v=ship()
    hold(v,forward,.8,hz);hold(v,{...forward,x:.55,y:.19},.6,hz)
    hold(v,{...forward,x:-.4,strafe:-.4},.7,hz);hold(v,still,.4,hz)
    return v.ship
  }
  const ref=move(120)
  for(const hz of [30,60]){
    const current=move(hz)
    for(const key of ['x','y','z','vx','vy','vz','pitch','bank','turn'])close(current[key],ref[key],.31)
  }
})
test('sector boundaries preserve tangential and inward momentum, including at altitude',()=>{
  const s=Object.assign(helm(),{x:FIELD+5,vy:-7,vx:4,lift:CEILING+9,vz:8})
  confine(s,FIELD,CEILING,1)
  assert.deepEqual([s.x,s.vx,s.vy,s.z,s.vz],[FIELD,0,-7,CEILING,0])
  s.vx=-8;s.vz=-3;confine(s,FIELD,CEILING,1)
  assert.deepEqual([s.vx,s.vz],[-8,-3])
})
test('a direct rock impact bounces once, even exactly at its centre',()=>{
  const v=ship(),s=v.ship
  v.rocks=[{x:0,y:2,z:0,r:.8}];s.vy=9
  stepVoyage(v,still,1/60)
  assert.ok(s.vy<0&&s.guard<12);assert.ok(v.events.some(e=>e.type==='impact'))
  Object.assign(s,{x:0,y:2,z:0,vx:0,vy:0})
  stepVoyage(v,still,1/60)
  for(const key of ['x','y','z','vx','vy','vz'])assert.ok(Number.isFinite(s[key]))
})
test('a lateral dash commits to the initial side, finishes the roll and returns level',()=>{
  for(const side of [-1,1]){
    const v=ship()
    stepVoyage(v,{...still,strafe:side,skill:'dash'},1/60)
    hold(v,still,.23)
    assert.ok(v.ship.vx*side>22&&Math.abs(v.ship.vy)<.1)
    assert.ok(v.ship.roll*side>1&&v.ship.roll*side<Math.PI)
    hold(v,still,.55)
    close(v.ship.roll,0);close(v.ship.dodge,0)
    assert.ok(v.ship.x*side>10)
  }
  const v=ship()
  stepVoyage(v,{...forward,skill:'dash'},1/60)
  hold(v,forward,.25)
  close(v.ship.roll,0);assert.ok(v.ship.vy>20)
})
test('one dashed pass through multiple threats gives just one counter window',()=>{
  const v=ship(),s=v.ship;s.guard=0;s.rest=0
  v.missiles=Array.from({length:3},()=>({x:0,y:2,z:0,foe:true,ship:true,turn:0,life:5,harm:30}))
  stepVoyage(v,{...forward,skill:'dash'},1/60)
  assert.equal(v.missiles.length,0);assert.equal(v.counter,3);assert.equal(s.guard,10)
  assert.equal(v.events.filter(x=>x.type==='evade').length,1)
  assert.equal(v.ready.dash,5.5)
  hold(v,still,3.2)
  assert.equal(v.counter,0);assert.equal(s.hull,100)
})
test('breaking a shield interrupts fire and creates a limited window of vulnerability',()=>{
  const v=createVoyage({power:20,duel:[ace('test',0)]}),f=v.foes[0]
  Object.assign(f,{x:0,y:6,guard:5,rest:0,wait:1,burst:9})
  stepVoyage(v,still,.01)
  assert.equal(f.hp,f.max-15);assert.ok(f.open>2&&f.jam>1)
  assert.ok(v.events.some(e=>e.type==='break'))
  f.wait=0;v.ship.wait=0
  stepVoyage(v,still,.01)
  assert.equal(f.hp,f.max-15-25);assert.equal(v.bolts.length,0)
  hold(v,still,2.5);assert.equal(f.open,0)
})
test('a boss warns before charging, the second phase can fire a delayed volley',()=>{
  for(const [area,id] of [['belt','leviathan'],['void','eye']]){
    const v=createVoyage({power:0,sector:area}),f=v.foes.find(o=>o.kind===id)
    v.foes=[f];v.wells=[];v.gems=[]
    Object.assign(f,{x:0,y:10,turn:-Math.PI/2,hp:f.max*.4,awake:true,cycle:.005})
    stepVoyage(v,still,.01)
    assert.ok(f.warn>0);assert.equal(v.bolts.length,0);assert.ok(!f.charge)
    const target=f.aim
    hold(v,{x:1,y:0},1.28)
    assert.deepEqual(target,{x:0,y:0,z:0})
    if(area==='belt'){assert.ok(f.charge>0);close(f.turn,-Math.PI/2)}
    else{assert.equal(v.bolts.length,14);hold(v,still,.46);assert.equal(v.bolts.length,28)}
  }
})
test('a properly fitted player can win the flagship battle without a recruited officer',()=>{
  for(const view of ['above','chase']){
    const matches=Array.from({length:6},(_,i)=>sortie({stage:'command',arena:'qiheng',seed:i+1,view}))
    assert.ok(matches.some(t=>t.won&&t.time<60),view)
  }
  assert.equal(sortie({stage:'scout',arena:'luoyan',view:'above',style:'idle'}).won,false)
})
test('frame budgets cap pixels, ignore pauses, adapt down and recover slowly',()=>{
  const q=frameBudget()
  const feed=(n,t)=>{for(let i=0;i<n;i++)q.sample(t)}
  close(q.ratio(390,844,3),2)
  assert.ok(q.ratio(2500,1400,3)**2*2500*1400<=1360001)
  feed(8,300);assert.equal(q.scale,1)
  feed(40,33);assert.ok(q.scale<.9)
  feed(600,33);assert.equal(q.scale,.6)
  q.restart();feed(280,16);assert.equal(q.scale,.6)
  feed(120,16);assert.ok(q.scale>.6&&q.scale<.7)
  feed(3000,16);assert.equal(q.scale,1)
  q.select('eco');feed(240,33);assert.equal(q.scale,1);close(q.ratio(390,844,3),1)
  q.select('fine');feed(240,33);assert.equal(q.scale,1);close(q.ratio(390,844,3),2.5)
  q.select('constructor');assert.equal(q.grade,'auto')
})
