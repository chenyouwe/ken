import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createColony,pay} from '../game/colony.js'
import {landmarks,settle,total,cityTiers,soldier,GARDEN,ESTATE,FUSION,HEART} from '../game/fusion.js'
import {fits} from '../game/layout.js'
const POWER=0,HOME=1,WORKS=2,DOME=3,TOWER=5,FARM=8
function town(){const c=createColony(null,0);c.state.gold=1e9;c.state.paused=true;return {c,city:c.found('city',[0,0,1]).id}}
const finish=c=>{while(c.state.jobs.length)c.tick(Math.min(...c.state.jobs.map(j=>j.end)),false)}
const raise=(c,city,...list)=>list.map(([k,x,y])=>{const b=c.build(k,city,x,y);assert.ok(b,k+' at '+x+','+y);finish(c);return b})
const daily=c=>c.rates().map(v=>v*600)
test('ordinary building fuses three neighbours when the last one is finished',()=>{
  const {c,city}=town();raise(c,city,[HOME,0,0],[HOME,4,0])
  assert.deepEqual(c.preview(DOME,city,4,4).chain,[GARDEN])
  const b=c.build(DOME,city,4,4);assert.equal(c.state.buildings.length,3);finish(c)
  assert.equal(c.state.buildings.length,1);assert.equal(b.kind,GARDEN);assert.equal(b.x,4)
  assert.deepEqual(c.takeNews().filter(e=>e.type==='fuse').map(e=>[e.kind,e.first,e.used.length]),[[GARDEN,true,2]])
  assert.ok(c.state.claimed.marks1);assert.ok(c.build(FARM,city,0,0),'the ground is free again')
})
test('a landmark keeps all that its parts gave and adds its own',()=>{
  const near=town(),far=town()
  raise(near.c,near.city,[WORKS,0,0],[WORKS,4,0],[POWER,0,4],[HOME,-8,0]);raise(far.c,far.city,[WORKS,0,0],[WORKS,8,0],[POWER,0,8],[HOME,-8,0])
  assert.equal(near.c.state.buildings.length,2);assert.equal(far.c.state.buildings.length,4)
  assert.ok(Math.abs(daily(near.c)[0]-daily(far.c)[0]-landmarks[ESTATE].gives.gold)<.01)
  assert.equal(near.c.living().jobs-far.c.living().jobs,40);assert.equal(near.c.beds(),far.c.beds())
  for(const k of ['level','built','points','total'])assert.equal(near.c[k](),far.c[k](),k)
  assert.equal(near.c.progress('built'),4)
})
test('fusions chain up to the heart, and prices still count the parts inside',()=>{
  const {c,city}=town()
  raise(c,city,[HOME,-8,0],[HOME,-4,0],[DOME,-4,4],[WORKS,4,-4],[WORKS,4,0],[POWER,0,0])
  assert.equal(c.state.buildings.length,2)
  raise(c,city,[POWER,0,8],[POWER,4,4]);assert.deepEqual(c.preview(TOWER,city,0,4).chain,[FUSION,HEART])
  const [b]=raise(c,city,[TOWER,0,4]);assert.equal(b.kind,HEART);assert.equal(b.parts.length,9);assert.equal(c.state.buildings.length,1)
  assert.equal(c.buildOffers(city).find(o=>o.kind===HOME).gold,Math.round(800*pay.same**2/10)*10)
  assert.ok(c.beds()>=130+80+300);assert.equal(soldier(b).kind,TOWER)
})
test('upgrading a landmark lifts every part, and selling returns their share',()=>{
  const {c,city}=town(),[,,b]=raise(c,city,[HOME,0,0],[HOME,4,0],[DOME,0,4]),beds=c.beds(),offer=c.upgradeOffer(b.id)
  assert.equal(offer.gold,8000+8960+15000-0);assert.ok(c.upgrade(b.id));finish(c)
  assert.equal(b.level,2);assert.ok(b.parts.every(p=>p.level===2));assert.ok(c.beds()>=beds+80+60)
  const gold=c.state.gold,back=c.salvage(b.id);assert.ok(c.demolish(b.id));assert.equal(c.state.gold,gold+back);assert.ok(back>0&&back<offer.gold)
})
test('moving is cheap, respects the ground, and can complete a landmark',()=>{
  const {c,city}=town(),[a,,d]=raise(c,city,[HOME,0,0],[HOME,4,0],[DOME,0,-8]),gold=c.state.gold
  assert.equal(c.move(d.id,0,0),false);assert.equal(d.y,-8);assert.ok(c.moveCost(d.id)<200)
  assert.ok(c.move(d.id,4,4));assert.equal(d.kind,GARDEN);assert.ok(!c.building(a.id));assert.ok(c.state.gold>gold-200)
})
test('older cities keep their buildings until the player asks for a landmark',()=>{
  const {c,city}=town();raise(c,city,[HOME,0,0],[HOME,8,0],[DOME,0,8]);const s=JSON.parse(JSON.stringify(c.state))
  delete s.marks;for(const b of s.bases)delete b.tier
  s.buildings[1].x=4;s.buildings[2].y=4
  const old=createColony(s,s.last);assert.equal(old.state.buildings.length,3)
  const id=old.state.buildings[0].id;assert.deepEqual(old.mergeable(id),[GARDEN]);assert.ok(old.merge(id));assert.equal(old.state.buildings.length,1)
  const again=createColony(JSON.parse(JSON.stringify(old.state)),s.last);assert.equal(again.glory(city),old.glory(city));assert.equal(again.beds(),old.beds())
})
test('golden plots really fuse, wherever the city stands',()=>{
  const {c,city}=town();raise(c,city,[HOME,1,0],[HOME,5,1],[POWER,-3,-5],[WORKS,-4,2])
  const spots=c.hints(city);assert.ok(spots.length)
  for(const p of spots){assert.ok(fits(c.inside(city),p.x,p.y));assert.equal(c.preview(p.kind,city,p.x,p.y).chain.at(-1),p.top)}
})
test('the preview is exactly what finished work brings',()=>{
  const {c,city}=town();let dice=11
  for(let i=0;i<40;i++){
    const free=[];for(let x=-8;x<=8;x+=4)for(let y=-8;y<=8;y+=4)if(fits(c.inside(city),x,y))free.push([x,y]);if(!free.length)break
    dice=dice*16807%2147483647;const [x,y]=free[dice%free.length],o=c.buildOffers(city),k=o[dice%o.length].kind,v=c.preview(k,city,x,y),was=c.glory(city);c.takeNews()
    raise(c,city,[k,x,y]);assert.equal(c.glory(city)-was,v.gain);assert.deepEqual(c.takeNews().filter(e=>e.type==='fuse').map(e=>e.kind),v.chain)
  }
})
test('landmarks beat their loose parts, and city steps never fall back',()=>{
  for(const [id,m] of Object.entries(landmarks))if(+id!==HEART){const loose=m.parts.map((kind,i)=>({id:i+1,kind,level:1,x:[0,4,4][i],y:[0,0,4][i]}));assert.ok(m.base>total(loose),m.name);assert.equal(settle(loose.slice(0,2),loose[2]).chain[0].kind,+id)}
  const {c,city}=town(),list=raise(c,city,[WORKS,0,0],[WORKS,4,0],[POWER,0,4],[WORKS,0,8],[POWER,4,4],[POWER,-4,4],[TOWER,-8,0])
  const b=c.base(city);assert.ok(b.tier>=1,String(c.glory(city)));const beds=c.beds();for(const x of [...c.state.buildings])c.demolish(x.id)
  assert.ok(b.tier>=1&&c.beds()>=130+cityTiers[1].beds&&beds>0&&list.length)
})
