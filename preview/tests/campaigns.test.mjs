import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createColony} from '../game/colony.js'
const MIN=60000
function city(levels=[2,3,3,2,2,3,2,0],change={}){
  const c=createColony({won:true,gold:1000,power:5000,economy:2,levels:[...levels],jobs:[],last:0,people:200,paused:true},0)
  // Goals already met pay out on loading, so set the purse afterwards.
  Object.assign(c.state,{gold:1000,power:5000},change)
  return c
}
const manual=c=>{c.state.policy.manual=true;return c}
test('campaigns unlock in order, and shelters do not count towards progress',()=>{
  const ids=c=>c.available().map(x=>x.id)
  assert.deepEqual(ids(city([1,1,1,1,1,1,1,3])),[])
  assert.equal(city([1,1,1,1,1,1,1,3]).level(),8)
  assert.deepEqual(ids(city([3,3,3,3,3,3,0,0])),[])
  const c=city()
  assert.deepEqual(ids(c),['harbor'])
  assert.equal(c.declare('night'),'战役未开放')
  c.declare('harbor');c.conclude('harbor',true)
  assert.deepEqual(ids(c),['ring','outpost'])
  c.declare('ring');c.conclude('ring',false);c.abandon('ring')
  assert.deepEqual(ids(c),['night','outpost'])
  c.declare('night');c.conclude('night',true)
  assert.deepEqual(ids(c),['outpost'])
  c.declare('outpost');c.conclude('outpost',true)
  assert.deepEqual(ids(c),['haven'])
})
test('a reward is paid once and is not reduced by pressure',()=>{
  const c=manual(city());c.declare('harbor')
  assert.equal(c.conclude('harbor',true),true)
  assert.deepEqual([c.state.gold,c.state.power],[41000,5000])
  assert.equal(c.conclude('harbor',true),false)
  assert.equal(c.declare('harbor'),'战役未开放')
  assert.equal(c.state.gold,41000)
})
test('retries and reloads never charge pressure or energy again',()=>{
  let c=manual(city(undefined,{story:{harbor:'won'}}))
  assert.equal(c.declare('outpost'),'')
  assert.equal(c.declare('ring'),'已有战役进行中')
  assert.deepEqual([c.state.power,c.state.policy.war],[3500,30])
  c=createColony(JSON.parse(JSON.stringify(c.state)))
  assert.equal(c.outlook('outpost'),null)
  assert.equal(c.declare('outpost'),'')
  assert.deepEqual([c.state.power,c.state.policy.war],[3500,30])
  c.conclude('outpost',false);c.tick(3*MIN)
  assert.equal(c.state.policy.war,27)
  assert.equal(c.abandon('outpost'),true);assert.equal(c.abandon('outpost'),false)
  assert.equal(c.state.policy.war,32)
})
test('an expedition needs a scout, and a cruiser stands in for one dock upgrade',()=>{
  const c=city([1,1,1,1,1,1,1],{story:{harbor:'won'}})
  assert.equal(c.firepower(),14)
  c.state.ships.push({kind:2,base:1});assert.equal(c.firepower(),18)
  c.state.ships=[];assert.equal(c.declare('outpost'),'需要逐光号')
})
test('an expedition needs its energy, and an unfought alert can only wait',()=>{
  const c=city(undefined,{story:{harbor:'won'},power:1000})
  assert.equal(c.declare('outpost'),'能源不足')
  assert.deepEqual(c.state.wars,{})
  assert.equal(c.abandon('ring'),false)
})
test('completed shelters reduce raids only, and default mode adds nothing',()=>{
  for(const [levels,w] of [[0,25],[1,20],[2,15],[3,15]]){
    const c=manual(city([2,3,3,2,2,3,2,levels]));c.declare('harbor')
    assert.equal(c.state.policy.war,w)
  }
  const c=city();assert.equal(c.outlook('harbor'),null)
  c.declare('harbor');c.state.policy.manual=true;c.conclude('harbor',false);c.abandon('harbor')
  assert.equal(c.state.policy.war,0)
})
test('the preview equals the result of declaring war',()=>{
  const c=manual(city()),o=c.outlook('harbor'),[gold]=c.rates()
  c.declare('harbor')
  assert.equal(c.forecast(10).stability,o.after)
  assert.ok(Math.abs(600*(gold-c.rates()[0])-o.gold)<1e-9)
})
test('the shelter is offered from level eight',()=>{
  const c=createColony({won:true,gold:9999,power:999,economy:2,levels:[1,1,1,1,1,1,0],jobs:[],last:0},0)
  assert.equal(c.state.levels.length,10)
  assert.ok(!c.buildOffers(1).some(o=>o.kind===7))
  c.state.peak=8;c.state.gold=9999
  assert.ok(c.build(7,1,4,-4));assert.equal(c.state.gold,7999)
})
