import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createColony} from '../game/colony.js'
import {createRaid,stepRaid,raids,TURRET} from '../game/invasion.js'
const town=[[0,0,1],[4,0,0],[-4,0,2],[0,4,3],[0,-4,5]].map(([x,y,kind],i)=>({id:i+1,x,y,kind,level:1}))
const guns=(n,level=1)=>[[4,4],[-4,4],[4,-4],[-4,-4]].slice(0,n).map(([x,y],i)=>({id:20+i,x,y,kind:TURRET,level}))
function run(id,buildings,seconds=200,focus=false){
  const r=createRaid(id,buildings)
  while(!r.result&&r.time<seconds){if(focus)r.focus=r.foes.find(f=>f.state==='attack')?.id??0;stepRaid(r,buildings,.05)}
  return r
}
test('no scripted aircraft in the opening, and unfinished turrets cannot fire',()=>{
  assert.equal(raids.scout,undefined)
  const building=run('dawn',[...town,...guns(4,0)])
  assert.equal(building.result,'loss')
  assert.deepEqual(building.foes.map(f=>f.hp),run('dawn',town).foes.map(f=>f.hp))
})
test('every raid is lost without turrets and won with four at level two',()=>{
  for(const id of Object.keys(raids)){
    assert.equal(run(id,town).result,'loss',id);assert.equal(run(id,[...town,...guns(4,2)]).result,'win',id)
  }
  assert.equal(run('dawn',[...town,...guns(2)]).result,'win')
})
test('three completed facilities unlock optional turrets for the capital only',()=>{
  const c=createColony(null,0);c.state.gold=1e6
  const city=c.found('city',[0,0,1]).id,offer=()=>c.buildOffers(city).find(o=>o.kind===TURRET)
  const build=(k,x,y)=>{assert.ok(c.build(k,city,x,y));c.tick(c.state.last+3000,false)}
  build(0,0,0);build(1,4,0);assert.equal(offer(),undefined)
  assert.ok(c.build(2,city,-4,0));assert.equal(offer(),undefined)
  c.tick(c.state.last+3000,false)
  assert.equal(offer().gold,500)
  assert.ok(!c.battleDue())
  build(TURRET,0,4);assert.ok(offer().gold>500)
  c.state.peak=11;const second=c.found('city',[1,0,0]).id;assert.ok(!c.buildOffers(second).some(o=>o.kind===TURRET))
})
