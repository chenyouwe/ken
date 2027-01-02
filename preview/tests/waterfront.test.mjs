import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createPlanet,angle} from '../game/terrain.js'
import {createColony,LAUNCH_GRANT,SPACING,PORT} from '../game/colony.js'
import {ESTATE} from '../game/fusion.js'
import {chapters} from '../game/story.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)
function capital(zone='land'){
  const c=createColony(null,0,75)
  c.state.gold=1e6;c.state.paused=true
  const base=c.found('city',[0,0,1],zone)
  const raise=(kind,x,y,where=base.id)=>{
    const b=c.build(kind,where,x,y)
    assert.ok(b)
    c.tick(c.state.last+3000,false)
    return b
  }
  return {c,base,raise,s:c.state}
}

test('all three location shortcuts pick usable plots and honour spacing and existing saves',()=>{
  for(const seed of [1,3,28,75,99,10691,1020312]){
    const world=createPlanet(seed)
    const bases=[]
    for(const zone of ['land','coast','sea']){
      const allowed=n=>bases.every(b=>angle(n,b.at)>=SPACING)
      const at=world.recommend(zone,bases.at(-1)?.at,allowed)
      assert.ok(at&&allowed(at))
      const site=world.survey(at)
      assert.ok(site.build&&site.relief<=.0075)
      assert.equal(site.zone,zone)
      if(zone==='coast')assert.ok(site.water>0&&site.water<1)
      bases.push({at})
    }
    const places=structuredClone(bases)
    world.restoreBases(bases,SPACING,false)
    assert.deepEqual(bases.map(b=>b.at),places.map(b=>b.at))
    assert.deepEqual(bases.map(b=>b.zone),['land','coast','sea'])
    assert.equal(world.recommend('sea',undefined,()=>false),null)
    for(const {at} of world.relics)assert.match(world.survey(at).reason,/保留原貌/)
  }
})

test('an exposed peak or canyon blocks the footprint, even with the cursor on water',()=>{
  const p=createPlanet(37)
  let peaks=0,ravines=0,wet=0,shore=0
  for(let i=0;i<2400;i++){
    const y=1-(i+.5)/1200,a=i*2.399963,r=Math.sqrt(1-y*y)
    const n=[r*Math.cos(a),y,r*Math.sin(a)]
    const f=p.fields(n),s=p.survey(n)
    if(f.ridge>.3||f.canyon>.35||s.relief>.0075){
      assert.equal(s.build,false)
      if(f.ridge>.3)peaks++
      if(f.canyon>.35)ravines++
    }
    if(!f.height&&s.zone==='coast'){
      if(s.build)shore++
      else if(!s.reason.includes('保留'))wet++
    }
  }
  assert.ok(peaks&&ravines&&wet&&shore,JSON.stringify({peaks,ravines,wet,shore}))
})

test('sheltered bays improve only local factories and shipyards, including the original parts of a landmark',()=>{
  const run=zone=>{
    const {c,raise,s}=capital(zone)
    raise(2,0,0);raise(2,4,0);raise(0,0,4)
    assert.equal(s.buildings[0].kind,ESTATE)
    const port=c.found('port',[1,0,0],zone)
    raise(PORT,0,0,port.id)
    s.peak=11
    const b=c.found('city',[0,1,0],'land')
    assert.ok(b)
    raise(2,0,0,b.id)
    return c
  }
  const regular=run('land'),bay=run('coast'),sea=run('sea')
  near((bay.rates()[0]-regular.rates()[0])*600,2+1.2)
  near(regular.rates()[1],bay.rates()[1])
  near(regular.rates()[0],sea.rates()[0])
  near((sea.rates()[1]-regular.rates()[1])*600,3*sea.hands())
  assert.deepEqual(regular.living(),bay.living())
  assert.deepEqual(regular.living(),sea.living())
  const port=bay.state.bases[1]
  port.zone='sea'
  near((bay.rates()[0]-regular.rates()[0])*600,2)
  assert.equal(bay.state.bases[0].zone,'coast')
})

test('offshore power starts at completion and applies by level in both live and offline income',()=>{
  const run=zone=>{
    const {c,base}=capital(zone)
    const b=c.build(0,base.id,0,0)
    assert.ok(b)
    return {c,b}
  }
  const {c:sea,b}=run('sea'),{c:land}=run('land')
  near(sea.rates()[1],land.rates()[1])
  for(const c of [sea,land])c.tick(3000,false)
  near((sea.rates()[1]-land.rates()[1])*600,3*sea.hands())
  for(const c of [sea,land]){assert.ok(c.upgrade(b.id));c.tick(8000,false)}
  near((sea.rates()[1]-land.rates()[1])*600,6*sea.hands())
  const day=c=>{
    const d=createColony(structuredClone(c.state),c.state.last),before=d.state.power
    d.tick(d.state.last+600000,true)
    return d.state.power-before
  }
  near(day(sea)-day(land),3*sea.hands())
})

test('a peaceful start keeps all 30 quests and grants the launch allowance exactly once',()=>{
  const {c,s,raise}=capital('sea')
  raise(0,0,0);raise(1,4,0)
  assert.equal(s.launchGrant,false)
  const factory=raise(2,-4,0)
  assert.equal(s.launchGrant,true)
  assert.equal(c.takeFinished().filter(x=>x.type==='grant')[0].gold,LAUNCH_GRANT)
  assert.equal(chapters.length,30)
  assert.equal(c.front.advance('land').id,'land')
  assert.equal(c.front.current().id,'beacon')
  assert.equal(c.front.current().done,false)
  assert.ok(c.demolish(factory.id))
  raise(2,-4,0)
  assert.ok(!c.takeFinished().some(x=>x.type==='grant'))
  const old=structuredClone(s)
  delete old.launchGrant
  old.scouted=true
  const before=old.gold,back=createColony(old,old.last)
  assert.equal(back.front.current().id,'beacon')
  assert.equal(old.gold,before)
  assert.ok(!back.battleDue())
  assert.ok(back.found('port',[1,0,0],'coast'))
  assert.equal(back.front.advance('beacon').id,'beacon')
  assert.ok(back.front.quest('dock').open)
  const won=structuredClone(old)
  delete won.launchGrant
  const next=createColony(won,won.last)
  assert.ok(next.front.quests().find(q=>q.id==='dock').open)
  assert.ok(!next.takeFinished().some(x=>x.type==='grant'))
})
