import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createColony} from '../game/colony.js'
import {cityTiers} from '../game/fusion.js'
import {EDGE,fits} from '../game/layout.js'
import {createPlanet,angle,step,TOWN} from '../game/terrain.js'
import {chapters} from '../game/story.js'
import {greats} from '../game/greats.js'

const FARM=8
function city(tier=0){
  const c=createColony(null,0,7),b=c.found('city',[0,0,1])
  Object.assign(c.state,{gold:1e12,power:1e9,peak:20});b.tier=tier
  return {c,b,s:c.state}
}
// Farms alone never fuse, so every plot stays filled.
function fill(c,id){
  let n=0
  for(let x=-16;x<=16;x+=4)for(let y=-16;y<=16;y+=4)if(c.build(FARM,id,x,y))n++
  return n
}
test('each city level raises the cap from 13 to 30 and the land holds that many',()=>{
  assert.deepEqual(cityTiers.map(t=>t.plots),[13,17,21,25,30])
  cityTiers.forEach((t,tier)=>{
    const {c,b}=city(tier)
    assert.equal(fill(c,b.id),t.plots,'level '+(tier+1))
    assert.ok(c.full(b.id));assert.ok(c.buildOffers(b.id).every(o=>o.reason==='城区已满'))
    assert.ok(c.inside(b.id).every(o=>fits([],o.x,o.y,t.edge)))
  })
  assert.equal(cityTiers[0].edge,EDGE)
})
test('prosperity lifts a city, opens plots, and survives a reload and demolition',()=>{
  const {c,b,s}=city();fill(c,b.id);c.tick(s.last+60000,false)
  for(let i=0;i<2;i++){for(const o of c.inside(b.id))c.upgrade(o.id);c.tick(s.last+60000,false)}
  assert.ok(c.townLevel(b.id)>1);assert.ok(!c.full(b.id))
  const level=c.townLevel(b.id);for(const o of [...c.inside(b.id)])c.demolish(o.id)
  assert.equal(c.townLevel(b.id),level)
  assert.equal(createColony(structuredClone(s),s.last).townLevel(b.id),level)
})
test('great minds follow the highest city level, join once and stay',()=>{
  const {c,b,s}=city();assert.equal(c.greats.places(),1)
  const before=c.buildOffers(b.id)[0].gold
  assert.ok(c.greats.recruit('luban'));assert.ok(!c.greats.recruit('luban'));assert.ok(!c.greats.recruit('fanli'));assert.ok(!c.greats.recruit('nobody'))
  assert.ok(c.buildOffers(b.id)[0].gold<before)
  b.tier=4;assert.equal(c.greats.places(),5)
  const gold=c.rates()[0],food=c.food().make,room=c.front.capacity()
  for(const id of ['fanli','libing','sunwu','mozi'])assert.ok(c.greats.recruit(id))
  assert.ok(c.rates()[0]>gold);assert.ok(c.food().make>food);assert.equal(c.front.capacity(),room+4);assert.ok(!c.greats.recruit('huatuo'))
  assert.deepEqual(createColony(structuredClone(s),s.last).state.greats,s.greats);assert.ok(greats.length>5)
})
test('a grown terrace is level to its rim, and two full cities side by side stay level',()=>{
  const p=createPlanet(5)
  for(const zone of ['land','coast','sea']){
    const at=p.recommend(zone),other=step(at,.15,0),towns=[p.settle(at,zone,14.6),p.settle(other,zone,14.6)]
    assert.ok(Math.abs(angle(at,other)-.15)<.002)
    for(const town of towns)for(let i=0;i<24;i++)for(const r of [3,9,14.6]){
      const n=step(town.at,r*TOWN*Math.cos(i*.2618),r*TOWN*Math.sin(i*.2618))
      assert.ok(Math.abs(p.radius(n,towns)*Math.cos(angle(n,town.at))-town.radius)<1e-9,zone+' '+r)
    }
    // No cliff where the two slopes meet.
    let last=null
    for(let d=.06;d<.09;d+=.0005){const r=p.radius(step(at,d,0),towns);if(last)assert.ok(Math.abs(r-last)<.0022,zone+' '+d);last=r}
  }
})
test('craft land outside a grown home city',()=>{
  const {c,b}=city(4);fill(c,b.id);c.tick(c.state.last+60000,false)
  const g=c.front.drill();assert.ok(g.ring>=14.6+2)
  assert.ok(g.targets.every(t=>Math.hypot(t.x,t.y)<g.ring))
})
test('quests follow the way a colony is built, can be tracked, and keep old chapters',()=>{
  const {c,b,s}=city(),F=c.front
  s.peak=13;s.people=300
  const ids=()=>F.active().map(q=>q.id)
  assert.ok(ids().includes('city'),'people open the city quest without a ship')
  assert.ok(!ids().includes('song'));assert.ok(F.quest('song').waits.some(w=>w.name==='完成首航'))
  F.state.flights=1;assert.ok(ids().includes('song'))
  s.people=100;assert.ok(ids().includes('city'),'a quest never disappears')
  assert.ok(F.track('song'));assert.ok(!F.track('ring'));assert.equal(F.current().id,'song')
  const again=createColony(structuredClone(s),s.last);assert.equal(again.front.current().id,'song')
  const old=structuredClone(s);old.front.chapter=9;delete old.front.told;delete old.front.met;delete old.front.track
  old.claimed.level8=old.claimed.chapters5=1 // Achievements pay on their own.
  const gold=old.gold,back=createColony(old,old.last)
  assert.deepEqual(Object.keys(back.front.state.told),chapters.slice(0,9).map(q=>q.id))
  assert.equal(back.front.state.chapter,9);assert.ok(back.front.quests().slice(0,9).every(q=>q.told&&!q.open));assert.equal(old.gold,gold)
})
test('finding golden plots in a full-sized city stays cheap',()=>{
  const {c,b}=city(4);let n=0
  for(let x=-12;x<=12&&n<26;x+=4)for(let y=-12;y<=12&&n<26;y+=4)if(c.build([0,1,2,3,5,8][n%6],b.id,x,y))n++
  const t=performance.now();c.hints(b.id);const ms=performance.now()-t
  console.log('hints',ms.toFixed(1)+' ms','buildings',n);assert.ok(ms<400)
})
test('a player who builds without planning landmarks can still reach level five',()=>{
  for(const seed of [1,3]){
    let r=seed,n=0
    const next=()=>(r=r*48271%2147483647)/2147483647,{c,b,s}=city();s.launchGrant=true
    for(let i=0;i<400&&c.townLevel(b.id)<5;i++){
      let done=false
      const kind=[0,1,2,3,5,8][Math.floor(next()*6)]
      if(!c.full(b.id))for(let x=-12;x<=12&&!done;x+=4)for(let y=-12;y<=12&&!done;y+=4)done=!!c.build(kind,b.id,x,y)
      if(!done)for(const o of c.inside(b.id))done=c.upgrade(o.id)||done
      c.tick(s.last+9000,false);n++
      if(!done)break
    }
    assert.equal(c.townLevel(b.id),5,'seed '+seed+' after '+n)
  }
})
