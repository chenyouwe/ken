import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createColony} from '../game/colony.js'
import {chapters} from '../game/story.js'
import {sectors} from '../game/sectors.js'
import {systems,TOP} from '../game/refit.js'
import {MAX_RANK,roster} from '../game/officers.js'
import {amount,balance} from '../game/format.js'

const play=(save=null)=>createColony(save,save?.last??0,7,{unlimited:true})
const check=c=>{
  const s=c.state
  for(const n of [s.gold,s.power,s.food,c.larder(),s.officers.medals,s.officers.tickets,...sectors.map(x=>s.ores[x.id])]){
    assert.equal(n,Infinity)
    assert.equal(amount(n),'∞')
    assert.equal(balance(n),'∞')
  }
}
test('the live build keeps the normal opening and resources are opt-in',()=>{
  const c=createColony(null,0,7)
  const s=c.state
  assert.equal(c.unlimited,false)
  assert.deepEqual([s.gold,s.power,s.food,s.officers.tickets,s.officers.medals],[4000,100,3000,5,0])
  assert.equal(c.route().ready,false)
  const t=play()
  check(t)
  assert.equal(t.state.people,100)
  assert.equal(t.level(),1)
  assert.equal(t.sailing(),'需要逐光号')
  assert.equal(t.front.current().id,'land')
  assert.deepEqual(t.officers.draw(5),[])
  assert.equal(t.front.count('ore'),0)
})
test('construction, letter costs and hunger remain well-defined with unlimited stock',()=>{
  const c=play(),s=c.state
  const town=c.found('city',[0,0,1])
  const b=c.build(1,town.id,0,0)
  assert.equal(b.level,0)
  c.tick(4000)
  assert.equal(b.level,1)
  s.people=160
  s.mail.push({id:999,status:'open',offers:[{gold:1000000,food:-500000}]})
  assert.equal(c.reply(999,0),'')
  c.tick(8*3600*1000)
  assert.equal(c.food().dry,false)
  assert.equal(c.snapshot().stock,c.food().cap)
  assert.equal(s.hunger,0)
  assert.ok(Number.isFinite(s.tally.power))
  assert.ok(Number.isFinite(s.people))
  check(c)
})
test('the test save persists new ranks and draw counters, with no virtual values in JSON',()=>{
  const c=play(),s=c.state
  c.found('city',[0,0,1])
  for(let n=0;n<40;n++)assert.equal(c.officers.draw(5,()=>.95).length,5)
  for(const {id} of roster){
    if(!c.officers.rank(id))assert.ok(c.officers.exchange(id))
    while(c.officers.rank(id)<MAX_RANK)assert.ok(c.officers.promote(id))
    assert.equal(c.officers.promote(id),false)
  }
  check(c)
  const data=JSON.parse(JSON.stringify(s))
  assert.equal(Object.hasOwn(data,'gold'),false)
  assert.equal(Object.hasOwn(data.officers,'tickets'),false)
  assert.deepEqual(data.ores,{})
  const restored=play(data)
  check(restored)
  assert.equal(restored.officers.state.draws,200)
  for(const {id} of roster)assert.equal(restored.officers.rank(id),MAX_RANK)
})
test('an empty existing save can open all routes, refit, research and leave port repeatedly',()=>{
  const normal=createColony(null,0,7),s=normal.state
  const town=normal.found('city',[0,0,1])
  s.gold=s.power=s.food=s.officers.tickets=s.officers.medals=0
  s.ships.push({kind:0,base:town.id})
  s.peak=30
  const source=JSON.stringify(s),c=play(JSON.parse(source))
  assert.equal(c.state.charted,1)
  while(c.route())assert.equal(c.chart(),true)
  for(const {id} of systems){
    for(let i=0;i<TOP;i++)assert.equal(c.front.fit(id),'')
    assert.equal(c.front.refit(id).top,true)
  }
  assert.equal(c.front.study('guns'),'')
  for(let i=0;i<50;i++)assert.equal(c.sail('void'),'')
  assert.equal(c.front.count('ore'),0)
  assert.equal(c.sellOre(),0)
  assert.equal(c.front.ringNeeds().ready,true)
  assert.equal(c.front.closeRing(),false) // Waits for its quest, even in a test.
  for(const q of chapters)if(q.id!=='ring')c.state.front.told[q.id]=1
  assert.ok(c.front.quests().find(q=>q.id==='ring').open)
  assert.equal(c.front.closeRing(),true)
  assert.equal(c.front.closeRing(),false)
  check(c)
  assert.equal(JSON.stringify(s),source)
})
