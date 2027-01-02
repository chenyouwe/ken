import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createColony} from '../game/colony.js'
import {createOfficers,roster,officer,posts,ability,ELITE,LEGEND,MAX_RANK,EXCHANGE} from '../game/officers.js'
import {random,createVoyage,stepVoyage} from '../game/voyage.js'
import {tactics,available} from '../game/tactics.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)
function home(){
  const c=createColony(null,0,17)
  c.found('city',[0,0,1])
  return c
}
const load=c=>createColony(structuredClone(c.state),c.state.last)
function all(c){
  for(const o of roster)c.officers.state.ranks[o.id]=1
  return c.officers
}
const use={x:0,y:0,skill:'order'},idle={x:0,y:0}
function sortie(id){
  const c=home()
  if(id)all(c).assign(id)
  const v=createVoyage({kit:c.front.kit()})
  v.foes=[];v.rocks=[];v.gems=[]
  return v
}
test('the tactical seat and its one-use order are fixed at departure',()=>{
  assert.deepEqual(Object.keys(tactics).sort(),roster.filter(x=>x.post==='command').map(x=>x.id).sort())
  const v=sortie()
  stepVoyage(v,use,.01)
  assert.ok(!available(v)&&!v.events.some(e=>e.type==='order'))
  const c=home(),staff=all(c)
  staff.assign('qi')
  const first=createVoyage({kit:c.front.kit()})
  staff.assign('karim')
  assert.equal(first.order.id,'qi')
  assert.equal(createVoyage({kit:c.front.kit()}).order.id,'karim')
})
test('repair is reserved at full hull, cannot over-heal or be used twice',()=>{
  const v=sortie('karim')
  stepVoyage(v,use,.01)
  assert.ok(!v.order.spent)
  v.ship.hull=87;v.ship.rest=0
  stepVoyage(v,use,.01)
  assert.equal(v.ship.hull,100)
  assert.ok(v.order.spent)
  v.ship.hull=54;stepVoyage(v,use,.01)
  assert.equal(v.ship.hull,54)
  const next=sortie('karim')
  next.ship.hull=34;next.ship.rest=0
  stepVoyage(next,use,.01)
  assert.equal(next.ship.hull,59)
})
test('phase field applies before shields, then expires even without new hits',()=>{
  const v=sortie('qi')
  const bolt={x:0,y:0,z:0,vx:0,vy:0,vz:0,life:1,harm:20}
  v.bolts.push({...bolt});stepVoyage(v,use,.01)
  assert.equal(v.ship.guard,13);assert.equal(v.ship.hull,100)
  for(let n=0;n<202;n++)stepVoyage(v,idle,.02)
  v.ship.guard=0;v.ship.rest=2;v.bolts.push({...bolt})
  stepVoyage(v,use,.01)
  assert.equal(v.ship.hull,80)
  assert.equal(v.order.left,0)
})
test('interception spares friendly missiles and boosts only main gun cadence',()=>{
  const v=sortie('luo')
  const missile={x:0,y:9,z:0,turn:0,ship:true,harm:20,life:2}
  v.missiles=[{...missile,foe:true},{...missile,foe:false,ship:false,to:2}]
  v.foes.push({id:2,x:0,y:6,z:0,lift:0,kind:'gun',main:true,turn:0,hp:1e4,max:1e4,fire:1,wait:22})
  stepVoyage(v,use,.01)
  assert.equal(v.missiles.length,1)
  assert.equal(v.missiles[0].foe,false)
  near(v.ship.wait,.29)
  assert.equal(v.order.left,5)
  for(let n=0;n<252;n++)stepVoyage(v,idle,.02)
  v.ship.wait=0;stepVoyage(v,use,.01)
  near(v.ship.wait,.41)
})
test('the portrait atlas covers each grade at each seat and every ability has text',()=>{
  assert.equal(roster.length,9)
  assert.equal(new Set(roster.map(x=>x.id)).size,roster.length)
  for(const id of Object.keys(posts)){
    const grades=roster.filter(x=>x.post===id).map(x=>x.grade).sort()
    assert.deepEqual(grades,['R','SR','SSR'])
  }
  for(const o of roster){
    assert.ok(ability(o,1).length>5)
    assert.notEqual(ability(o,1),ability(o,5))
  }
})
test('no recruitment before settlement, no partial batch or currency loss',()=>{
  const c=createColony(null,0,11),crew=c.officers
  assert.deepEqual(crew.draw(),[])
  c.found('city',[0,0,1]);assert.equal(crew.state.tickets,5)
  for(const n of [-1,0,2,6,NaN])assert.deepEqual(crew.draw(n),[])
  assert.equal(crew.draw(1).length,1)
  const before=structuredClone(crew.state)
  assert.deepEqual(crew.draw(5),[]);assert.deepEqual(crew.state,before)
  assert.equal(crew.assign('missing'),false);assert.equal(crew.promote('missing'),false)
})
test('the fifth and fifteenth guarantees persist including mixed single and five draws',()=>{
  let c=home()
  c.officers.state.tickets=LEGEND
  const worst=()=>.9999,grades=[]
  for(const n of [1,1,1,1,1,5,5]){
    const cards=c.officers.draw(n,worst)
    grades.push(...cards.map(x=>officer(x.id).grade))
    c=load(c)
  }
  assert.deepEqual(grades.slice(0,ELITE-1),['R','R','R','R'])
  assert.equal(grades[ELITE-1],'SR');assert.equal(grades[ELITE*2-1],'SR')
  assert.equal(grades[LEGEND-1],'SSR')
  assert.equal(c.officers.state.elite,0);assert.equal(c.officers.state.legend,0)
  assert.equal(c.officers.state.draws,15);assert.equal(c.officers.state.tickets,0)
  assert.equal(c.officers.state.medals,12)
})
test('five draws and five singles consume the same random stream',()=>{
  const a=home().officers,b=home().officers,x=random(992),y=random(992)
  a.state.tickets=b.state.tickets=250
  for(let n=0;n<50;n++){
    const t=a.draw(5,x)
    assert.deepEqual(t,Array.from({length:5},()=>b.draw(1,y)[0]))
    assert.deepEqual(a.state,b.state)
    assert.ok(a.state.elite<5&&a.state.legend<15)
  }
})
test('duplicates become medals, auto-seat never replaces a chosen commander',()=>{
  const c=home(),crew=c.officers
  const roll=(quality,index)=>{const q=[quality,index];return crew.draw(1,()=>q.shift())[0]}
  const lan=roll(.95,0),nina=roll(.2,.99),again=roll(.95,0)
  assert.deepEqual([lan.id,nina.id,again.id],['lan','nina','lan'])
  assert.equal(lan.seated,true);assert.equal(nina.seated,false);assert.equal(again.repeat,true)
  assert.equal(crew.bonus('magnet'),40);assert.equal(crew.bonus('drive'),0)
  assert.ok(crew.promote('lan'));assert.equal(crew.bonus('magnet'),48)
  assert.equal(crew.state.medals,0);assert.equal(crew.promote('lan'),false)
  assert.equal(crew.assign('ilo'),false);assert.ok(crew.assign('nina'))
  assert.equal(crew.bonus('drive'),10);assert.equal(crew.bonus('magnet'),0)
  assert.equal(load(c).officers.state.seats.helm,'nina')
})
test('exchange does not change pity, promotions stop at rank five',()=>{
  const crew=home().officers
  crew.state.legend=13;crew.state.medals=EXCHANGE-1
  assert.equal(crew.exchange('qi'),false)
  crew.state.medals=EXCHANGE+10
  assert.equal(crew.exchange('qi').seated,true);assert.equal(crew.state.legend,13)
  assert.equal(crew.exchange('qi'),false)
  for(let i=1;i<MAX_RANK;i++)assert.ok(crew.promote('qi'))
  assert.equal(crew.state.medals,0);assert.equal(crew.bonus('shield'),34)
  crew.state.medals=100;assert.equal(crew.promote('qi'),false)
  assert.equal(crew.state.medals,100)
})
test('older saves get earlier chapter tickets once, with no lost town or balance',()=>{
  const c=home()
  c.state.front.chapter=8;delete c.state.officers
  const a=load(c),b=load(a)
  assert.equal(a.state.officers.tickets,13);assert.equal(b.state.officers.tickets,13)
  assert.equal(b.state.bases.length,1);assert.equal(b.state.gold,a.state.gold)
  const invalid={bases:[{}],officers:{ranks:{lan:9,qi:0,karim:-1,missing:5},seats:{helm:'qi',command:'qi',supply:'lan'},medals:-7,tickets:NaN,legend:90}}
  const {state}=createOfficers(invalid,()=>0)
  assert.deepEqual(state.ranks,{lan:5});assert.deepEqual(state.seats,{})
  assert.equal(state.tickets+state.medals,0);assert.equal(state.legend,14)
})
test('a sortie snapshots exactly one tactical and one navigation talent',()=>{
  const c=home(),crew=all(c)
  crew.assign('qi');crew.assign('lan')
  const first=c.front.kit()
  assert.equal(first.guard,18);assert.equal(first.pickup,1.4)
  crew.assign('ilo');crew.assign('luo')
  const next=c.front.kit()
  assert.equal(next.guard,0);near(next.power,1.1);near(next.watch,.7);near(next.pickup,1)
  assert.equal(first.guard,18);assert.equal(first.pickup,1.4)
  crew.assign('nina');crew.assign('karim')
  const last=c.front.kit()
  near(last.power,1);near(last.speed,1.1);near(last.turn,1.1);near(1/last.tough,.9)
})
test('supply discounts, in-progress research and offline income use the active assignment',()=>{
  const c=home(),crew=all(c),s=c.state,F=c.front
  s.peak=6;s.gold=1e5;s.power=1e5;s.people=c.beds()
  const quote=()=>c.buildOffers(s.bases[0].id).find(b=>b.kind===2).gold
  assert.equal(quote(),1000);crew.assign('zhou');assert.equal(quote(),940)
  const base=F.project('trade')
  crew.assign('aster')
  const discount=F.project('trade')
  assert.equal(discount.time,base.time*.85);assert.equal(discount.power,base.power*.85)
  assert.equal(F.study('trade'),'')
  crew.assign('sera')
  assert.equal(s.front.lab[0].end,51000)
  const before=c.rates(),gold=s.gold
  // At 51 s the newly researched +10% must start, even during a single catch-up tick.
  c.tick(111000,true)
  near(s.gold-gold,.5*before[0]*(51+60*1.1))
  near(c.rates()[0],before[0]*1.1)
  s.policy.manual=true
  const f=c.forecast(s.policy.tax)
  near(f.gold,c.rates()[0]);near(f.power,c.rates()[1])
  crew.assign('zhou');near(f.gold,c.rates()[0]*1.2);near(f.power,c.rates()[1]*1.2)
})
test('new chapters, paid tasks and unclaimed rollover each grant a ticket once',()=>{
  const c=home(),s=c.state,town=s.bases[0].id
  c.tick(1,false)
  for(const [k,x] of [[0,0],[1,4],[8,-4]]){
    assert.ok(c.build(k,town,x,0));c.tick(s.last+4000,false)
  }
  const start=s.officers.tickets
  assert.ok(c.front.advance('land'));assert.equal(s.officers.tickets,start+1)
  assert.equal(c.front.advance('land'),null)
  const n=c.collectable()
  assert.ok(n>0)
  c.collect(0);c.collect(0);assert.equal(s.officers.tickets,start+2)
  c.tick(s.last+86400000,true)
  const after=load(c),count=after.state.owed.count
  assert.ok(count>=n-1)
  after.collect('owed');after.collect('owed')
  assert.equal(after.state.officers.tickets,start+2+count)
})
