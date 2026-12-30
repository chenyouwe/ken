import {test} from 'node:test'
import assert from 'node:assert/strict'
import {assess,income,recovery,warPressure} from '../game/governance.js'
import {createColony} from '../game/colony.js'
const MIN=60000
const near=(a,b)=>assert.ok(Math.abs(a-b)<.0051,a+' != '+b)
const town={people:200,beds:240,jobs:160,service:120,gold:40,power:20}
const ledger={base:10,taxed:30,other:0}
const row=(living,tax,war)=>{
  const a=assess(living,tax,war)
  return [a.mood,a.stability,income(ledger,tax,a.output),10+10*a.output]
}
const table=(actual,expected)=>expected.forEach((v,i)=>near(actual[i],v))
// Lv.8 settlement with room to grow and every plot at level one.
function city(change={}){
  const c=createColony({won:true,gold:0,power:0,levels:[1,1,1,1,1,1,1],jobs:[],last:0,people:100},0)
  Object.assign(c.state,change)
  return c
}
test('worked examples: housing, invasion and recovery',()=>{
  table(row({...town,beds:200},10,0),[71,71,37.9,19.3])
  table(row(town,10,0),[86,86,40,20])
  table(row(town,10,25),[86,61,36.4,18.8])
  table(row(town,10,15),[86,71,37.9,19.3])
})
test('worked examples: tax in peace and after a war',()=>{
  table(row(town,8,0),[94,94,34,20])
  table(row(town,12,0),[68,68,42.94,19.15])
  table(row(town,8,25),[94,69,32.08,19.2])
  table(row(town,12,25),[68,43,38.44,17.9])
  assert.equal(recovery(94,25,8).minutes,8)
  assert.equal(recovery(86,25,10).minutes,24)
  assert.deepEqual(recovery(68,25,12),{minutes:null,gap:17})
})
test('shelters soften raids but not expeditions',()=>{
  assert.equal(warPressure('raid',200,0),25)
  assert.equal(warPressure('raid',200,200),15)
  assert.equal(warPressure('expedition',200,200),30)
})
// Gold from goals, which pay themselves along the way.
const bonus=c=>c.takeFinished().filter(x=>x.type==='feat').reduce((n,x)=>n+x.gold,0)
test('default mode ignores living standards and previews',()=>{
  const a=city({people:170}),b=city({people:170})
  b.forecast(12);b.forecast(8,25)
  a.tick(600000,false);b.tick(600000,false)
  assert.deepEqual(a.state,b.state)
  // Ten minutes online is one game day: 10 + 17 residents' worth + 10 + 12.
  assert.ok(Math.abs(a.rates()[0]*600-49)<1e-9);assert.ok(Math.abs(a.state.gold-bonus(a)-49)<1e-6)
})
test('governance is locked below level eight',()=>{
  const c=createColony(null,0)
  assert.ok(c.govern(8))
  assert.equal(c.state.policy.pending,null)
})
test('policy starts on the next whole minute, then cools down for five',()=>{
  const c=city();c.tick(10000)
  assert.equal(c.govern(12),'')
  c.tick(59999);assert.equal(c.state.policy.manual,false)
  c.tick(MIN);assert.equal(c.state.policy.tax,12)
  assert.ok(c.govern(8))
  c.tick(6*MIN-1);assert.ok(c.govern(8))
  c.tick(6*MIN);assert.equal(c.govern(8),'')
  c.restore();c.tick(7*MIN)
  assert.equal(c.state.policy.manual,false)
  assert.equal(c.state.policy.pending,null)
  assert.ok(Math.abs(c.rates()[1]*600-80*c.hands())<1e-9)
})
test('leaving and re-entering manual mode cannot bypass the cooldown',()=>{
  const c=city();c.govern(12);c.tick(MIN);c.restore();c.tick(2*MIN)
  assert.ok(c.govern(8))
  assert.equal(c.govern(12),'')
})
test('five minutes of growth under each rate',()=>{
  // Same conditions, so the three rates keep the designed 1.2 : 1 : 0.8 ratio.
  for(const [tax,people] of [[8,57],[10,48],[12,38]]){
    const c=city();c.state.policy.manual=true;c.state.policy.tax=tax
    c.tick(5*MIN)
    assert.equal(c.state.people-100,people)
  }
})
test('growth stops at the last bed, and a pause accrues nothing',()=>{
  const full=city({people:169});full.tick(60*MIN)
  assert.equal(full.state.people,170);assert.equal(full.state.births,0)
  const paused=city({paused:true});paused.tick(60*MIN)
  assert.equal(paused.state.people,100);assert.equal(paused.state.births,0)
})
test('a campaign is charged once, decays in peace only, and the first battle is exempt',()=>{
  const c=city();c.state.policy.manual=true
  c.beginWar('dawn','raid',true);assert.equal(c.state.policy.war,0);c.endWar('dawn')
  c.beginWar('raid-2','raid');c.beginWar('raid-2','raid')
  assert.equal(c.state.policy.war,25)
  c.tick(5*MIN);assert.equal(c.state.policy.war,28)
  c.tick(60*MIN);assert.equal(c.state.policy.war,37)
  c.endWar('raid-2',{final:true});c.endWar('raid-2',{final:true})
  assert.equal(c.state.policy.war,42)
  c.tick(70*MIN);assert.equal(c.state.policy.war,32)
  c.beginWar('raid-2','raid');assert.equal(c.state.policy.war,32)
  c.beginWar('far','expedition');assert.equal(c.state.policy.war,50)
})
test('default mode adds no pressure, even if manual is enabled mid-campaign',()=>{
  const c=city();c.beginWar('raid','raid');c.state.policy.manual=true
  c.tick(30*MIN);c.endWar('raid',{final:true})
  assert.equal(c.state.policy.war,0)
})
test('one offline settlement equals many short ones',()=>{
  const make=()=>{const c=city({gold:9999,power:9999});c.govern(12);c.build(1,1,0,8);return c}
  const a=make(),b=make()
  a.tick(3*3600000,false)
  for(let t=0;t<=3*3600000;t+=7300)b.tick(t)
  b.tick(3*3600000)
  assert.ok(Math.abs(a.state.gold-b.state.gold)<1e-3)
  assert.equal(a.state.people,b.state.people)
})
test('time away pays half for eight hours, and a year away still settles',()=>{
  const c=city();c.tick(365*86400000)
  assert.equal(c.state.people,170)
  const full=c.rates()[0]*8*3600
  const idle=c.state.gold-bonus(c)
  assert.ok(idle<=full/2+1&&idle>full/2*.9)
})
test('older saves keep their residents and income',()=>{
  const c=createColony({won:true,gold:5,power:5,levels:[1,1,1,3,1,1,1],jobs:[],last:0},0)
  assert.equal(c.state.people,230)
  assert.equal(c.state.policy.manual,false)
  c.tick(600000);assert.equal(c.state.people,230)
  assert.deepEqual(c.tick(1),[])
})
