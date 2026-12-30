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
test('the scout stays over the city, harmless, until a turret stands',()=>{
  const r=run('scout',town);assert.equal(r.result,null);assert.equal(r.shield,100)
  assert.ok(Math.hypot(r.foes[0].x,r.foes[0].y)<12)
  const won=run('scout',[...town,...guns(1)]);assert.equal(won.result,'win');assert.ok(won.time<30)
})
test('a turret under construction does not fire',()=>{
  assert.equal(run('scout',[...town,...guns(1,0)],60).result,null)
})
test('every raid is lost without turrets and won with four at level two',()=>{
  for(const id of Object.keys(raids).filter(id=>id!=='scout')){
    assert.equal(run(id,town).result,'loss',id);assert.equal(run(id,[...town,...guns(4,2)]).result,'win',id)
  }
  assert.equal(run('dawn',[...town,...guns(2)]).result,'win')
})
test('the scout comes once, brings one free turret, and only the first city takes turrets',()=>{
  const c=createColony(null,0);c.state.gold=1e6
  const city=c.found('city',[0,0,1]).id,offer=()=>c.buildOffers(city).find(o=>o.kind===TURRET)
  const build=(k,x,y)=>{assert.ok(c.build(k,city,x,y));c.tick(c.state.last+3000,false)}
  build(0,0,0);build(1,4,0);assert.equal(c.scoutDue(),false);build(2,-4,0);assert.equal(c.scoutDue(),true)
  assert.equal(offer().gold,0);build(TURRET,0,4);assert.ok(offer().gold>0)
  assert.ok(c.repelScout()>0);assert.equal(c.scoutDue(),false);assert.equal(c.repelScout(),0)
  c.state.peak=11;const second=c.found('city',[1,0,0]).id;assert.ok(!c.buildOffers(second).some(o=>o.kind===TURRET))
  assert.equal(createColony({won:true,gold:5,power:5,levels:[1,1,1,1,1,1,1],jobs:[],last:0},0).scoutDue(),false)
})
