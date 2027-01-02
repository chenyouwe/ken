import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createPlanet,angle,step} from '../game/terrain.js'
const points=Array.from({length:900},(_,i)=>{
  const y=1-(i+.5)/450,a=i*2.399963,s=Math.sqrt(1-y*y)
  return [s*Math.cos(a),y,s*Math.sin(a)]
})
test('a seed always rebuilds the same planet and relics',()=>{
  const a=createPlanet(77),b=createPlanet(77),c=createPlanet(78)
  assert.deepEqual(a.relics,b.relics)
  assert.deepEqual(points.map(a.height),points.map(b.height))
  assert.notDeepEqual(a.relics,c.relics)
})
test('every seed offers the same land share, five dry relics and a buildable landing',()=>{
  for(const seed of [0,1,2,99,123456,987654321]){
    const p=createPlanet(seed),land=points.filter(n=>p.height(n)>0).length/points.length
    assert.ok(Math.abs(land-.48)<.04,seed+' land '+land)
    assert.equal(p.relics.length,5)
    assert.ok(p.relics.every(r=>p.height(r.at)>0))
    assert.ok(p.survey(p.landing()).build,'landing '+seed)
  }
})
test('migration keeps the established landing and separates bases missing their coordinates',()=>{
  const p=createPlanet(75),original=p.landing()
  const bases=[{}, {at:original}, {at:points.find(n=>!p.height(n))},{},{},{}]
  p.restoreBases(bases,.15,true)
  assert.equal(bases[1].at,original)
  for(const b of bases){
    assert.ok(p.survey(b.at).build)
    for(const other of bases)if(other!==b)assert.ok(angle(b.at,other.at)>=.15)
  }
  const kept=structuredClone(bases)
  p.restoreBases(bases,.15,false)
  assert.deepEqual(bases,kept)
})
test('land, shore and open water all support level, buildable terraces',()=>{
  const p=createPlanet(5)
  for(const zone of ['land','coast','sea']){
    const town=p.settle(p.recommend(zone))
    assert.equal(town.zone,zone)
    assert.ok(p.survey(town.at).build)
    for(const [x,y] of [[.03,0],[0,-.03],[.02,.02]]){
      const n=step(town.at,x,y)
      assert.ok(Math.abs(p.radius(n,[town])*Math.cos(angle(n,town.at))-town.radius)<1e-9)
    }
    const far=step(town.at,.2,0)
    assert.equal(p.radius(far,[town]),1+p.height(far))
  }
})
test('basins, greenery, canyons, ranges and open water all exist, and most land is gentle',()=>{
  for(const seed of [0,3,42,5550123]){
    const p=createPlanet(seed),kinds={},land=points.filter(n=>p.height(n)>0)
    for(const n of land){const k=p.survey(n).kind;kinds[k]=(kinds[k]??0)+1}
    const green=land.filter(n=>p.survey(n).green).length/land.length
    const steep=land.filter(n=>{const h=[0,1,2,3].map(i=>p.height(step(n,.02*Math.cos(i*1.57),.02*Math.sin(i*1.57))));return Math.max(...h)-Math.min(...h)>.006}).length/land.length
    assert.ok(kinds.盆地&&kinds.山脉&&(kinds.草原||kinds.森林)&&(kinds.荒漠||kinds.荒漠高原),seed+JSON.stringify(kinds))
    assert.ok(green>.4,'green '+green);assert.ok(steep<.4,'steep '+steep)
  }
})
