import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createColony} from '../game/colony.js'
import {classes,weapons,formations,favour,muster,might,places,createBattle,stepBattle,finishBattle,opponents,EDGE,WEAK,LIMIT,TOPLEVEL,MOST,FULLBATTLES} from '../game/armada.js'
import {upgradeCost} from '../game/flotilla.js'
const six=[0,1,2,2,2,3],guns=Object.keys(weapons),forms=Object.keys(formations)
const fleet=(form,kinds,level=5)=>({form,ships:kinds.map((kind,i)=>muster({kind,level,weapon:guns[i%3]}))})
const rate=(a,b,n=40)=>{let w=0;for(let s=1;s<=n;s++){const flip=s%2,g=finishBattle(flip?createBattle(a,b,s*991):createBattle(b,a,s*991));w+=flip?g.result==='win':g.result==='loss'}return w/n}
const outcome=g=>[g.result,g.time,g.ships.map(s=>[s.hp,s.guard,s.x,s.y,s.dealt])]
const own=(level=12,kinds=[0])=>{const c=createColony(null,0,7);c.found('city',[0,0,1]);Object.assign(c.state,{gold:1e9,power:1e9,peak:level});for(const kind of kinds)c.state.ships.push({kind,base:1});return {c,s:c.state,f:c.front.state,fl:c.front.flotilla}}
test('the same fleets and seed end the same way at any speed or frame rate',()=>{
  const make=()=>createBattle(fleet('wedge',six),fleet('wings',six),4711),whole=outcome(finishBattle(make()))
  for(const dt of [1/60,1/24,.25,.0371]){const g=make();for(let i=0;i<20000&&!g.result;i++)stepBattle(g,dt);assert.deepEqual(outcome(g),whole,'dt '+dt)}
  const half=make();stepBattle(half,7.3);assert.deepEqual(outcome(finishBattle(half)),whole,'skipped half way')
  assert.notDeepEqual(outcome(finishBattle(createBattle(fleet('wedge',six),fleet('wings',six),4712))),whole)
})
test('classes and formations each form a closed circle',()=>{
  assert.deepEqual([favour(0,3),favour(3,2),favour(2,0)],[EDGE,EDGE,EDGE]);assert.deepEqual([favour(3,0),favour(2,3),favour(0,2)],[WEAK,WEAK,WEAK])
  for(let k=0;k<4;k++)assert.equal(favour(1,k)*favour(k,1),1)
  let at='wedge';const seen=new Set();while(!seen.has(at)){seen.add(at);at=formations[at].beats}assert.equal(seen.size,3)
})
test('the favoured formation usually wins an even fight, and levels can overturn it',()=>{
  for(const a of forms){const b=formations[a].beats;let n=0;for(const k of [six,[0,1,2],[0,1,2,2,3]])n+=rate(fleet(a,k),fleet(b,k))/3;assert.ok(n>.6,a+' '+n);assert.ok(rate(fleet(b,six,8),fleet(a,six,5))>.8,b+' three levels up')}
})
test('no single weapon is best for every fleet',()=>{
  const all=(w,k)=>({form:'screen',ships:k.map(kind=>muster({kind,level:5,weapon:w}))})
  for(const w of guns){let worst=1;for(const k of [six,[0,1,2],[0,2],[0,2,2],[0]])for(const o of guns)if(o!==w)worst=Math.min(worst,rate(all(w,k),all(o,k),30));assert.ok(worst<.5,w+' never loses '+worst)}
})
test('ships never start on top of each other and every battle ends in time',()=>{
  for(const form of forms)for(let n=1;n<=6;n++)for(const row of [undefined,'front','back']){
    const ships=six.slice(0,n).map(kind=>muster({kind,row})),at=places(form,ships);assert.equal(at.filter(Boolean).length,n)
    at.forEach((p,i)=>at.slice(0,i).forEach(q=>assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>1.4,form+n)))
  }
  const slow={form:'screen',ships:[muster({kind:1}),muster({kind:1})]},g=finishBattle(createBattle(slow,slow,3));assert.ok(g.time<=LIMIT+.1&&g.result)
  for(const s of g.ships)assert.ok(Number.isFinite(s.x+s.y+s.hp)&&s.hp>=0&&s.hp<=s.max)
})
test('rivals grow by rank, and a lone first ship can win the first step',()=>{
  let last=0
  for(let r=0;r<10;r++){const list=opponents(r,42);assert.equal(list.length,3);assert.ok(list[1].might>last);last=list[1].might
    for(const o of list){assert.ok(o.ships.length<=MOST&&formations[o.form]&&o.loot>0);assert.ok(o.ships.every(s=>s.level<=TOPLEVEL))}}
  let wins=0;for(let i=1;i<=30;i++)wins+=finishBattle(createBattle({form:'wedge',ships:[muster({kind:0})]},opponents(0,i)[0],i)).result==='win'
  assert.ok(wins>=20,'wins '+wins)
  const top={form:'screen',ships:six.map((kind,i)=>muster({kind,level:10,weapon:guns[i%3]}))};assert.ok(rate(top,opponents(9,5)[1])>.5)
})
test('setting up, upgrading, paying and the ladder survive a reload',()=>{
  const {c,s,f,fl}=own(12,[0,2]);assert.equal(fl.bar(),'');assert.equal(fl.ships().length,2)
  const gold=s.gold,strong=fl.might();assert.equal(fl.upgrade(1),'');assert.equal(s.gold,gold-upgradeCost(2,1));assert.ok(fl.might()>strong)
  assert.ok(fl.arrange('wings'));assert.ok(!fl.arrange('circle'));fl.equip(0,{weapon:'rail',row:'back'});fl.equip(0,{weapon:'laser',row:'up'})
  const foe=fl.opponents()[2],power=s.power,begun=fl.challenge(foe.id);assert.equal(begun.battle.sides[0],'wings');assert.ok(s.power<power)
  const before=s.gold,lost=fl.settle(begun.foe,false);assert.equal(lost.gold,0);assert.equal(s.gold,before);assert.equal(fl.opponents()[2].id,foe.id,'a lost fight can be tried again')
  const won=fl.settle(begun.foe,true);assert.equal(won.gold,foe.loot);assert.equal(f.armada.mark,2);assert.notEqual(fl.opponents()[2].id,foe.id)
  assert.ok(fl.settle(fl.opponents()[0],true).up);assert.equal(f.armada.rank,1)
  for(let i=2;i<FULLBATTLES;i++)fl.settle(fl.opponents()[0],true);const late=fl.opponents()[0];assert.equal(fl.settle(late,true).gold,Math.round(late.loot*.25))
  const again=createColony(structuredClone(s),s.last).front;assert.deepEqual(again.flotilla.ships(),fl.ships());assert.equal(again.state.armada.rank,f.armada.rank);assert.equal(again.flotilla.form(),'wings')
  for(let i=0;i<20;i++)fl.upgrade(0);assert.equal(fl.ships()[0].level,TOPLEVEL);assert.equal(fl.upgrade(0),'已满级')
})
test('the door opens at its level with a ship, and a freighter at work stays away',()=>{
  assert.equal(own(12,[1]).fl.bar(),'需要逐光号');assert.equal(own(7).fl.bar(),'文明 Lv.8 开放')
  const {s,fl}=own(12,[0,1]);assert.equal(fl.ready().length,2);s.jobs.push({type:'freight',target:'belt',start:0,end:1e12});assert.equal(fl.ready().length,1)
  s.power=0;assert.equal(fl.bar(),'能源不足');assert.equal(fl.challenge(fl.opponents()[0].id),'能源不足')
  const old=structuredClone(s);delete old.front.armada;assert.equal(createColony(old,old.last).front.flotilla.form(),'wedge')
})
