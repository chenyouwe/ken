import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createColony} from '../game/colony.js'
import {createVoyage,stepVoyage} from '../game/voyage.js'
import {contracts,lanes,freight,planFor,objective,reward,track,PAR,GATE} from '../game/contracts.js'
import {sectors,sector,beasts} from '../game/sectors.js'
import {storyDuels} from '../game/rivals.js'
import {RING} from '../game/story.js'
import {sortie} from '../balance/flight.mjs'

const empty=(id,settings={})=>Object.assign(createVoyage({contract:id,...settings}),{gems:[],foes:[],wells:[],vents:[],rocks:[]})
function settlement(){
  const c=createColony(null,0,9)
  c.found('city',[0,0,1]);return c
}
function delivery(id,area='belt',elapsed=10){
  const v=empty(id,{sector:area})
  v.contract.elapsed=elapsed;v.contract.complete=true;v.contract.progress=contracts[id].goal
  v.contract.prize=reward(id,sector(area),1,elapsed<=PAR)
  return v
}
test('no boss commission on the quiet first trip or commissions in combat arenas',()=>{
  assert.equal(createVoyage({calm:true,contract:'hunt'}).contract,undefined)
  assert.equal(createVoyage({contract:'relay',duel:storyDuels.luoyan.ships}).contract,undefined)
  assert.equal(createVoyage({contract:'mining',op:{name:'station',hp:[5,15,5],fire:[1,1,1]}}).contract,undefined)
  assert.equal(createVoyage({contract:'constructor'}).contract,undefined)
})
test('every sector can supply each contract and the relay lane is unobstructed',()=>{
  for(const area of sectors)for(let n=1;n<=24;n++){
    const settings={sector:area.id,seed:n*7789}
    const v=createVoyage({...settings,contract:'relay'})
    assert.equal(v.contract.gates.length,3)
    for(const g of v.contract.gates)for(const o of [...v.wells,...v.rocks,...v.vents]){
      assert.ok(Math.hypot(g.x-o.x,g.y-o.y)>(o.r??0)+GATE)
    }
    for(const task of ['hunt','survey','mining']){
      const trip=createVoyage({...settings,contract:task})
      assert.ok(objective(trip),area.id+' '+task)
    }
  }
})
test('relay timing starts on movement and ordered crossings heal without overhealing',()=>{
  const v=empty('relay'),s=v.ship
  s.hull=86;track(v,60);assert.equal(v.contract.elapsed,0)
  const visit=(i,t)=>{const {x,y}=v.contract.gates[i];Object.assign(s,{x,y,vy:1});track(v,t)}
  visit(1,1);assert.equal(v.contract.progress,0)
  visit(0,6);assert.equal(s.hull,94);visit(1,6);assert.equal(s.hull,100)
  visit(2,7)
  assert.ok(v.contract.fast);assert.ok(v.contract.complete);assert.equal(v.contract.prize.ore,3)
  assert.equal(v.contract.elapsed,20);assert.equal(objective(v),null)
  visit(2,5)
  assert.equal(v.events.filter(x=>x.type==='contract').length,1)
})
test('a close approach does not remove a spatial gate and a high-speed crossing cannot skip it',()=>{
  const v=empty('relay'),s=v.ship,g=v.contract.gates[0]
  v.depth=1;v.view='chase'
  Object.assign(s,{x:g.x,y:g.y-2,z:0,vy:10})
  track(v,.02)
  assert.equal(v.contract.progress,0)
  s.y=g.y+2
  track(v,.15)
  assert.equal(v.contract.progress,1)
  assert.equal(v.contract.centres,1)
  assert.ok(v.events[0].precise)
  const miss=empty('relay')
  miss.depth=1
  Object.assign(miss.ship,{x:5,y:9,z:0,vy:20})
  track(miss,.02);miss.ship.y=12;track(miss,.12)
  assert.equal(miss.contract.progress,0)
})
test('precise passes add only the announced commission bonus, once',()=>{
  const v=empty('relay'),c=settlement()
  v.depth=1
  for(const g of v.contract.gates){
    Object.assign(v.ship,{x:g.x,y:g.y,z:g.lift,vy:1});track(v,4)
  }
  assert.equal(v.contract.centres,3)
  assert.equal(v.contract.bonus,225)
  assert.equal(c.land(v).gold,lanes.belt.gold+975)
  assert.equal(c.land(v).gold,0)
})
test('the opening slalom can actually be flown with ordinary input in all views',()=>{
  for(const view of ['above','chase','cockpit'])for(const seed of [1,6,17]){
    const result=sortie({view,seed,stage:'launch',arena:'relay',limit:PAR})
    assert.ok(result.won,view+' '+seed)
  }
})
test('ore, not currency, completes sampling, and magnet affects pickup distance',()=>{
  const v=empty('mining')
  v.gems=[{id:1,x:0,y:1,kind:'gold',size:120},...Array.from({length:3},(_,i)=>({id:i+2,kind:'ore',x:2.4,y:0,size:1}))]
  stepVoyage(v,{x:0,y:0},.02)
  assert.equal(v.contract.progress,0);assert.equal(v.cargo.gold,120)
  v.kit.pickup=1.4;stepVoyage(v,{x:0,y:0},.02)
  assert.equal(v.contract.progress,3);assert.ok(v.contract.complete)
})
test('survey uses the actual companion timer, hunt requires defeating a boss',()=>{
  const v=empty('survey')
  const animal=kind=>({kind,id:10,x:3,y:0,z:0,turn:0,phase:0,seen:0,hp:beasts[kind].hp,max:beasts[kind].hp})
  v.foes=[animal('whale')];v.kit.watch=.7
  for(let n=0;n<135;n++)stepVoyage(v,{x:0,y:0},.02)
  assert.ok(!v.contract.complete)
  for(let n=0;n<10;n++)stepVoyage(v,{x:0,y:0},.02)
  assert.ok(v.contract.complete);assert.equal(v.foes[0].listen,2.8)
  const fight=empty('hunt')
  fight.foes=[animal('mite')];fight.power=1e4
  stepVoyage(fight,{x:0,y:0},.02);assert.ok(!fight.contract.complete)
  fight.ship.wait=0;fight.foes=[animal('leviathan')]
  stepVoyage(fight,{x:0,y:0},.02);assert.ok(fight.contract.complete)
  assert.equal(fight.gems.length+fight.cargo.ore,3)
})
test('cargo cannot be deposited twice and a wreck cannot deliver a contract',()=>{
  const c=settlement(),v=delivery('mining')
  v.over=true;v.cargo={ore:5,gold:100,power:40}
  assert.deepEqual(c.land(v),{ore:2,gold:50,power:20,fresh:[],gifts:0})
  const gold=c.state.gold
  assert.equal(c.land(v).gold,0)
  assert.equal(c.state.gold,gold);assert.equal(c.log.merit,0)
  assert.equal(c.officers.ticketsLeft(),3)
})
test('only first returns grant discovery resources, income begins on the fourth distinct return',()=>{
  const c=settlement(),prior=c.rates(),m=c.front.merit()
  const v=delivery('relay')
  const a=c.land(v)
  assert.equal(a.gold,v.contract.prize.gold+lanes.belt.gold)
  assert.equal(a.power,v.contract.prize.power+lanes.belt.power)
  assert.ok(a.ticket&&a.first&&a.best)
  const again=c.land(delivery('relay','belt',23))
  assert.equal(again.first,undefined);assert.equal(again.best,false)
  assert.equal(c.log.times.belt,10)
  for(const id of ['mining','survey'])c.land(delivery(id))
  assert.deepEqual(c.rates(),prior)
  const last=c.land(delivery('hunt'))
  assert.ok(last.linked);assert.equal(c.front.merit(),m+4)
  const [gold,power]=c.rates()
  assert.ok(Math.abs(gold-prior[0]-lanes.belt.trade/600)<1e-9)
  assert.ok(Math.abs(power-prior[1]-lanes.belt.grid/600)<1e-9)
  c.depart()
  assert.ok(c.state.voyages.any&&c.log.complete('belt'))
  const saved=createColony(structuredClone(c.state),c.state.last)
  assert.equal(saved.log.merit,4);assert.deepEqual(saved.rates(),c.rates())
  assert.equal(saved.land(delivery('relay','frost',18)).best,true)
  assert.deepEqual(saved.log.times,{belt:10,frost:18})
})
test('limited recruitment signals renew at local midnight, unaffected by saving',()=>{
  const c=settlement()
  for(let i=0;i<3;i++)assert.ok(c.land(delivery('relay')).ticket)
  const again=createColony(structuredClone(c.state),c.state.last)
  const n=again.state.officers.tickets
  assert.equal(again.land(delivery('survey')).ticket,false)
  assert.equal(again.state.officers.tickets,n)
  again.tick(86400000);assert.equal(again.officers.ticketsLeft(),3)
  assert.ok(again.land(delivery('hunt')).ticket);assert.equal(again.officers.ticketsLeft(),2)
})
test('daily reduction never removes ore, first deliveries, or a bonus sample',()=>{
  for(const x of sectors)for(const id of Object.keys(contracts)){
    const a=reward(id,x,2),b=reward(id,x,.5)
    assert.equal(a.ore,b.ore);assert.equal(b.gold,Math.round(a.gold/4))
    assert.ok(Math.abs(b.power-a.power/4)<1)
  }
  const c=settlement(),v=delivery('mining')
  v.kit.watch=.7;v.cargo.ore=3
  const result=c.land(v)
  assert.equal(result.ore,5);assert.equal(result.extra,1)
})
test('story navigation picks unrecorded species, live bosses and missing route materials',()=>{
  const c=settlement(),s=c.state
  assert.deepEqual(planFor('flights',s),[sectors[0],'relay'])
  assert.deepEqual(planFor('ore',s),[sectors[0],'mining'])
  assert.deepEqual(planFor('charted',s,c.route()),[sectors[0],'mining'])
  assert.deepEqual(planFor('codex',s),[sectors[0],'survey'])
  s.ores.belt=8
  assert.equal(planFor('charted',s,c.route()),undefined)
  s.codex.whale=1
  assert.deepEqual(planFor('codex',s),[sectors[0],'mining'])
  s.codex.mite=s.codex.jelly=1
  assert.deepEqual(planFor('codex',s),[sectors[0],'hunt'])
  c.chart()
  s.front.bosses.leviathan=1
  assert.deepEqual(planFor('codex',s),[sectors[1],'survey'])
  assert.deepEqual(planFor('bosses',s),[sectors[1],'hunt'])
  assert.deepEqual(planFor('charted',s,c.route()),[sectors[1],'mining'])
})
test('only a surveyed lane can support a shipment and failures leave resources untouched',()=>{
  const c=settlement(),s=c.state
  s.gold=1e6;s.power=1e6
  assert.equal(c.dispatch('belt'),false)
  s.ships.push({kind:1,base:1})
  for(const id of ['relay','mining','survey'])c.land(delivery(id))
  assert.equal(c.log.next('belt'),'hunt')
  for(const id of ['belt','frost','constructor','nowhere'])assert.equal(c.dispatch(id),false)
  assert.ok(!c.shipment())
  c.land(delivery('hunt'))
  assert.equal(c.log.next('belt'),undefined)
  for(const [gold,power] of [[freight.belt.gold-1,1e5],[1e6,freight.belt.power-1]]){
    s.gold=gold;s.power=power
    assert.equal(c.dispatch('belt'),false)
    assert.deepEqual([s.gold,s.power],[gold,power])
  }
})
test('one freight job at a time, quoted cargo persists offline and pays once without pilot credit',()=>{
  for(const {id,ore} of sectors){
    const c=settlement(),s=c.state,p=freight[id]
    s.ships.push({kind:1,base:1});s.charted=4
    for(const job of Object.keys(contracts))c.land(delivery(job,id))
    s.gold=1e7;s.power=1e6
    const stock=s.ores[id],flights=s.front.flights,haul=s.front.ore,awards=s.officers.tickets
    assert.equal(c.dispatch(id),true)
    assert.equal(c.dispatch(id),false)
    assert.equal(c.shipment().end,p.minutes*60000)
    assert.deepEqual([s.gold,s.power],[1e7-p.gold,1e6-p.power])
    const copy=createColony(structuredClone(s),s.last)
    copy.tick(p.minutes*60000-1)
    assert.equal(copy.state.ores[id],stock)
    const returned=copy.tick(p.minutes*60000+5000)
    assert.equal(returned.length,1)
    assert.ok(returned[0].name.includes(ore.name))
    assert.ok(!copy.shipment())
    assert.deepEqual(copy.tick(copy.state.last),[])
    const restored=createColony(structuredClone(copy.state),copy.state.last)
    restored.tick(86400000)
    assert.equal(restored.state.ores[id],stock+p.ore)
    assert.equal(restored.state.front.flights,flights)
    assert.equal(restored.state.front.ore,haul)
    assert.equal(restored.state.officers.tickets,awards)
    assert.equal(restored.flown(),0)
    assert.equal(restored.dispatch(id),true)
  }
})
test('bulk sale protects the next route and the final engineering reserve',()=>{
  const c=settlement(),s=c.state
  s.ores={belt:11,void:15}
  assert.equal(c.sellOre(),3*100+3*800)
  assert.deepEqual(s.ores,{belt:8,void:RING.ore[1]})
  assert.ok(c.chart());assert.equal(c.sellOre(),0)
  s.front.ring=true
  assert.equal(c.sellOre(),800*RING.ore[1])
})
