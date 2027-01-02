import {test} from 'node:test'
import assert from 'node:assert/strict'
import {overview,lights,NEARBY,SHRINK,MOST,CROWD} from '../game/overview.js'
import {TOWN,angle,step,createPlanet} from '../game/terrain.js'
import {ROOM} from '../game/colony.js'
const home=2.7,a=[0,0,1]
test('the planet is five times smaller in the full view and true to scale at street level',()=>{
  const b=[{at:a,edge:14.6}]
  for(const d of [.01,.2,NEARBY])assert.deepEqual(overview(b,d,home),[{swell:1,at:a}])
  assert.ok(Math.abs(overview(b,home,home)[0].swell-SHRINK)<1e-9)
  // Zooming in must always make a city look bigger, without a jump.
  let last=1,seen=Infinity
  for(let d=NEARBY;d<home*1.7;d*=1.02){const k=overview(b,d,home)[0].swell;assert.ok(k>=last&&k<last*1.03&&k<=MOST);assert.ok(k/d<seen);last=k;seen=k/d}
})
test('no two cities overlap from orbit, however close an older save put them',()=>{
  for(const gap of [.15,.2,.35,ROOM]){
    const list=[{at:a,edge:14.6},{at:step(a,gap,0),edge:14.6},{at:step(a,0,-gap),edge:9.9}],o=overview(list,home,home)
    o.forEach((x,i)=>{
      assert.ok(Math.abs(Math.hypot(...x.at)-1)<1e-6);assert.ok(x.swell>=CROWD-1e-9);assert.ok(angle(x.at,list[i].at)<.16,'drift '+angle(x.at,list[i].at))
      o.slice(0,i).forEach((y,j)=>assert.ok(angle(x.at,y.at)>=(list[i].edge*x.swell+list[j].edge*y.swell)*TOWN*.97,gap+' '+i+j))
    })
  }
  const [x]=overview([{at:a,edge:14.6},{at:step(a,ROOM,0),edge:14.6}],home,home);assert.ok(x.swell>3.9)
})
test('five cities and a port find room at the new distance on any planet',()=>{
  for(const seed of [1,7,42,75,123]){
    const p=createPlanet(seed),b=[]
    for(const zone of ['coast','sea','land','coast','sea','land']){const at=p.recommend(zone,b[0],n=>b.every(o=>angle(o,n)>=ROOM));assert.ok(at,seed+' '+zone);b.push(at)}
  }
})
test('a higher level shines brighter from orbit and not at all up close',()=>{
  for(let l=2;l<=5;l++)assert.ok(lights(l,home).power>lights(l-1,home).power)
  assert.equal(lights(5,.5).power,0)
})
