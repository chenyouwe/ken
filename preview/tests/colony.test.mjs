import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createColony,levelFor,pointsFor,cityLevels} from '../game/colony.js'
import {fits,snap,streets,houses} from '../game/layout.js'
import {feats,upcoming} from '../game/feats.js'
import {posts} from '../game/campaigns.js'
const at=[0,0,1],east=[Math.sin(.4),0,Math.cos(.4)],HOUR=3600000
function start(gold=3000,power=100){
  const c=createColony(null,0);c.state.gold=gold;c.state.power=power
  return {c,city:c.found('city',at).id}
}
const finish=c=>{while(c.state.jobs.length)c.tick(Math.min(...c.state.jobs.map(j=>j.end)),false)}
const near=(a,b,e=.01)=>assert.ok(Math.abs(a-b)<e,a+' != '+b)
test('plots cannot overlap, leave the base, or hide from a road',()=>{
  const list=[{x:0,y:0},{x:4,y:1}]
  assert.equal(fits(list,3,0),false);assert.equal(fits(list,0,4),true);assert.equal(fits(list,9,9),false)
  assert.deepEqual(snap(list,.4,3.2),{x:0,y:4})
  assert.equal(snap(list,1,0,1),null)
  const crowd=[]
  for(let i=0;i<361;i++){const x=(i*88%361)%19-9,y=Math.floor((i*88%361)/19)-9;if(fits(crowd,x,y))crowd.push({x,y})}
  assert.ok(crowd.length>=9)
  const net=streets(crowd,[[10,0]])
  for(const b of crowd)assert.ok(net.cells.has(b.x+','+(b.y-2)))
  assert.ok(net.cells.has('10,0'))
  for(const cell of net.cells)assert.ok(!net.solid.has(cell))
  for(const h of houses(crowd,net))assert.ok(!net.cells.has(h.x+','+h.y)&&!net.solid.has(h.x+','+h.y))
})
test('the first city is free and offers every city building in any order',()=>{
  const {c,city}=start(1e6)
  assert.equal(c.state.gold,1e6)
  assert.deepEqual(c.buildOffers(city).map(o=>o.kind),[0,1,2,3,5,8])
  assert.ok(c.build(5,city,6,-3));assert.ok(c.build(3,city,-5,2))
  finish(c);assert.equal(c.level(),3)
})
test('work takes seconds, brings residents once, and never pays gold',()=>{
  const {c,city}=start(1e6);c.state.paused=true
  const b=c.build(1,city,0,0),gold=c.state.gold
  const [job]=c.tick(3000,false)
  assert.equal(job.people,10);assert.equal(c.state.people,110);near(c.state.gold,gold+1000,.2)
  for(const seconds of [5,8]){const o=c.upgradeOffer(b.id);assert.equal(o.seconds,seconds);c.upgrade(b.id);finish(c)}
  assert.equal(c.state.people,130);c.build(2,city,4,0);finish(c);assert.equal(c.state.people,133)
  c.state.people=c.beds()-1;c.build(3,city,-4,0);finish(c);assert.equal(c.state.people,c.beds(),'never past the last bed')
})
test('selling and rebuilding loses gold and brings nobody',()=>{
  const {c,city}=start(1e6);c.state.paused=true
  let b=c.build(1,city,0,0);finish(c);c.demolish(b.id)
  const {gold,people}=c.state;b=c.build(1,city,0,0);finish(c)
  assert.equal(c.state.people,people);c.demolish(b.id);assert.ok(c.state.gold<gold)
})
test('later buildings and later cities cost more, each city on its own count',()=>{
  const {c,city}=start(1e7);c.build(1,city,0,0);finish(c)
  assert.equal(c.buildOffers(city).find(o=>o.kind===1).gold,900)
  c.state.peak=11;const next=c.found('city',east).id
  assert.equal(c.buildOffers(next).find(o=>o.kind===1).gold,2000)
  assert.equal(c.foundOffers().find(o=>o.type==='city').gold,1500000)
})
test('a spaceport offers its own facilities, then ships once a dock stands',()=>{
  const {c,city}=start(1e7),port=c.found('port',east).id
  assert.deepEqual(c.buildOffers(port).map(o=>o.kind),[0,4,6])
  assert.deepEqual(c.shipOffers(port),[]);assert.deepEqual(c.shipOffers(city),[])
  c.build(4,port,0,0);c.build(6,port,4,0);finish(c)
  assert.deepEqual(c.buildOffers(port).map(o=>o.kind),[0,4],'one tether per world')
  assert.deepEqual(c.shipOffers(port).map(o=>o.kind),[0,1])
  assert.ok(c.launch(0,port));assert.equal(c.launch(0,port),false)
  finish(c);assert.equal(c.fleet(0),1)
  c.upgrade(c.state.buildings.find(b=>b.kind===4).id);finish(c)
  assert.deepEqual(c.shipOffers(port).map(o=>o.kind),[1,2])
})
test('a railway links two bases once and trades after completion',()=>{
  const {c,city}=start(1e7)
  assert.deepEqual(c.railOffers(city),[])
  const port=c.found('port',east).id,[offer]=c.railOffers(city),before=c.rates()[0]
  near(offer.span,.4,1e-9);assert.equal(offer.gold,25000)
  assert.ok(c.connect(city,port));assert.deepEqual(c.railOffers(port),[])
  c.state.paused=true;assert.equal(c.rates()[0],before)
  finish(c);near(c.rates()[0]*600-before*600,10,1e-9)
})
test('short of money an offer stays listed with its reason',()=>{
  const {c,city}=start(750,0)
  assert.deepEqual(c.buildOffers(city).map(o=>o.reason),['','金币不足','金币不足','金币不足','金币不足',''])
  assert.equal(c.build(1,city,0,0),null);assert.equal(c.state.gold,750)
})
test('attacks on the city are optional and never block building',()=>{
  const {c,city}=start(1e6)
  for(const [k,x,y] of [[0,0,0],[1,4,0],[2,-4,0],[3,0,4],[5,0,-4]]){assert.ok(c.build(k,city,x,y));finish(c)}
  assert.equal(c.level(),6);assert.equal(c.battleDue(),false)
  for(const [x,y] of [[4,4],[-4,4],[4,-4]]){assert.ok(c.build(1,city,x,y));finish(c)}
  assert.equal(c.battleDue(),false,'the scout comes first')
  c.repelScout();assert.ok(c.battleDue());assert.ok(c.build(0,city,-4,-4))
  c.state.won=true;assert.equal(c.battleDue(),false)
})
test('older saves keep their city, cap their hoard, and finish long jobs at once',()=>{
  const old=createColony({won:true,gold:694000,power:894000,levels:[1,2,0,0,1,0,0],jobs:[{id:2,start:0,end:9000}],last:0,city:at,people:150},0)
  const paid=old.takeFinished();assert.ok(paid.length>3)
  assert.equal(old.state.gold-paid.reduce((n,f)=>n+f.gold,0),50000);assert.equal(old.state.power-paid.reduce((n,f)=>n+f.power,0),5000);assert.equal(old.fleet(0),1)
  finish(old);assert.deepEqual(old.state.levels,[1,2,1,0,1,0,0,0,0,0])
  assert.ok(old.state.buildings.every((b,i,a)=>fits(a.filter(o=>o!==b),b.x,b.y)))
  const timed=createColony(JSON.parse(JSON.stringify({...old.state,economy:2,gold:321000,jobs:[{type:'build',target:old.state.buildings[0].id,base:1,start:0,end:28800000,reward:9e5}]})))
  assert.equal(timed.state.gold,321000);const last=timed.state.last;timed.tick(last+8000,false)
  assert.equal(timed.state.jobs.length,0);assert.ok(timed.state.gold<321000+9e5)
})
test('construction never spends energy',()=>{
  const {c,city}=start(1e7,0),port=c.found('port',east).id
  assert.ok(c.build(4,port,0,0));assert.ok(c.connect(city,port));assert.ok(c.build(5,city,0,0))
  finish(c);const power=c.state.power
  assert.ok(c.launch(0,port));assert.ok(c.upgrade(c.state.buildings[0].id));assert.equal(c.state.power,power)
})
test('residences raise both the ceiling and the pace of natural growth',()=>{
  const {c,city}=start(1e7),a=c.growth()
  assert.equal(a.base,3);near(a.rate,3*1.6,1e-9);assert.equal(c.beds(),130)
  c.build(1,city,0,0);finish(c);c.upgrade(c.state.buildings[0].id);finish(c)
  assert.equal(c.beds(),210);assert.equal(c.growth().base,9)
  c.state.peak=11;c.found('city',east);assert.equal(c.beds(),240)
})
test('work, services and energy each speed growth only while they keep pace',()=>{
  const {c,city}=start(1e6);c.state.people=125;c.state.paused=true
  assert.deepEqual(c.growth().needs,{work:false,service:true,power:false})
  assert.equal(c.growth().rate,0);near(c.growth().potential,3.6,1e-9)
  c.build(0,city,0,0);c.build(2,city,4,0);finish(c)
  assert.deepEqual(c.growth().needs,{work:true,service:true,power:true})
})
test('goals pay themselves once and never again',()=>{
  const {c,city}=start(1e6);c.takeFinished();const {gold,power}=c.state
  const b=c.build(2,city,0,0),cost=gold-c.state.gold;finish(c)
  assert.deepEqual(c.takeFinished().map(f=>f.id),['built1'])
  near(c.state.gold,gold-cost+1000,1);near(c.state.power,power+50,1)
  c.demolish(b.id);c.build(2,city,0,0);finish(c);assert.deepEqual(c.takeFinished(),[])
  assert.equal(new Set(feats.map(f=>f.id)).size,feats.length)
  for(const f of feats)assert.equal(typeof c.progress(f.stat),'number',f.id)
})
test('goals left uncollected by an earlier version are paid on loading, once',()=>{
  const {c,city}=start(1e6);c.build(2,city,0,0);finish(c)
  const save=JSON.parse(JSON.stringify(c.state));save.claimed={};save.gold=0
  const a=createColony(save);assert.equal(a.state.gold,1000)
  assert.equal(createColony(JSON.parse(JSON.stringify(a.state))).state.gold,1000)
})
test('five tasks a day wait to be collected, and pay once',()=>{
  const {c,city}=start(1e6);c.state.paused=true;c.tick(1000,false)
  assert.equal(c.tasks().length,5);assert.equal(c.collectable(),0)
  for(const [x,y] of [[0,0],[4,0],[0,4]]){c.build(2,city,x,y);finish(c)}
  const told=c.takeFinished().filter(x=>x.type==='task'&&x.stat==='build');assert.equal(told.length,1)
  const task=c.tasks()[0];assert.ok(task.ready&&!task.paid)
  // Growing the city afterwards does not change what was earned.
  c.build(2,city,-4,0);finish(c);assert.equal(c.tasks()[0].gold,task.gold)
  const {gold,power}=c.state,got=c.collect(0)
  assert.deepEqual(got,{gold:task.gold,power:task.power});near(c.state.gold,gold+task.gold,1e-6);near(c.state.power,power+task.power,1e-6)
  assert.deepEqual(c.collect(0),{gold:0,power:0});assert.ok(c.tasks()[0].paid&&!c.tasks()[0].ready)
  c.tick(c.state.last+1000,false);assert.ok(!c.takeFinished().some(x=>x.type==='task'&&x.stat==='build'))
})
test('prizes left overnight are kept, across saves too',()=>{
  const {c,city}=start(1e6);c.tick(1000,false)
  for(const [x,y] of [[0,0],[4,0],[0,4]]){c.build(2,city,x,y);finish(c)}
  const due=c.tasks()[0].gold,key=c.state.daily.key;c.tick(c.state.last+3*86400000)
  assert.notEqual(c.state.daily.key,key);assert.ok(c.state.owed.count>=2&&c.state.owed.gold>due);assert.ok(c.tasks().every(t=>!t.paid))
  const again=createColony(JSON.parse(JSON.stringify(c.state)),c.state.last),{gold,owed}=again.state,extra=owed.gold
  assert.equal(again.collect('owed').gold,extra);near(again.state.gold,gold+extra,1e-6);assert.equal(again.state.owed.count,0)
  assert.ok(again.collect('owed').gold===0)
})
test('every daily task can be finished by simply playing on',()=>{
  const {c,city}=start(1e6);c.build(1,city,0,0);finish(c);c.tick(c.state.last+86400000)
  for(const [x,y] of [[4,0],[0,4],[-4,0]]){c.build(1,city,x,y);finish(c)}
  for(const l of c.state.mail.filter(l=>l.status==='open'))c.reply(l.id,l.offers.length-1)
  const day=c.state.daily.key;for(let i=0;i<600&&c.state.daily.key===day&&!c.tasks().every(t=>t.ready);i++)c.tick(c.state.last+60000,false)
  assert.ok(c.tasks().every(t=>t.ready),JSON.stringify(c.tasks()))
})
test('more residents make more energy, and people arrive while away',()=>{
  const {c,city}=start(1e6);c.build(0,city,0,0);finish(c);const low=c.rates()[1]
  c.state.people*=2;assert.ok(c.rates()[1]>low*1.15);c.state.people=100
  c.build(1,city,4,0);finish(c);c.tick(c.state.last+HOUR*3);assert.equal(c.state.people,c.beds())
})
test('scouts find a post every four hours and keep three, also while away',()=>{
  const {c}=start();c.tick(9*HOUR);assert.equal(c.targets().length,0)
  c.state.ships.push({kind:0,base:1});c.tick(c.state.last+1000);assert.equal(c.targets().length,1)
  c.tick(c.state.last+4*HOUR);assert.equal(c.targets().length,2)
  c.tick(c.state.last+90*HOUR);assert.equal(c.targets().length,3)
  c.state.power=1e4;const [t]=c.targets();c.declare(t.id);c.conclude(t.id,true)
  c.tick(c.state.last+HOUR);assert.equal(c.targets().length,2);c.tick(c.state.last+3*HOUR+1000);assert.equal(c.targets().length,3)
})
test('a raid costs energy every try, pays once, and strains only manual rule once',()=>{
  const {c}=start(0,450);c.state.ships.push({kind:0,base:1});c.state.policy.manual=true
  c.state.targets=[{id:'x',tier:0,main:0}]
  assert.equal(c.declare('x'),'');c.conclude('x',false);assert.equal(c.declare('x'),'')
  assert.deepEqual([c.state.power,c.state.policy.war],[50,5])
  assert.ok(c.conclude('x',true));assert.equal(c.state.gold-c.takeFinished().filter(f=>f.type==='feat').reduce((n,f)=>n+f.gold,0),posts[0].loot);assert.equal(c.conclude('x',true),false)
  c.state.power=100;c.state.targets=[{id:'y',tier:0,main:0}];assert.equal(c.declare('y'),'能源不足')
})
test('only the next goal of each kind is shown',()=>{
  const people=claimed=>upcoming(claimed).filter(f=>f.stat==='people').map(f=>f.goal)
  assert.deepEqual(people({}),[150]);assert.deepEqual(people({people150:1}),[200]);assert.deepEqual(people({people150:1,people200:1}),[300])
  assert.equal(upcoming({}).length,new Set(feats.map(f=>f.stat)).size)
  assert.deepEqual(upcoming(Object.fromEntries(feats.map(f=>[f.id,1]))),[])
})
test('levels go on past eight with points, each step a little longer',()=>{
  assert.deepEqual([0,3,6].map(k=>levelFor(k,50)),[1,4,7])
  assert.deepEqual([7,23,24,32,33,300,301].map(w=>levelFor(7,w)),[8,8,9,9,10,29,30])
  for(let l=8;l<60;l++)assert.ok(pointsFor(l+1)>pointsFor(l))
})
test('cities open with the civilization level, and there is one spaceport',()=>{
  const {c}=start(1e12),city=()=>c.foundOffers().find(o=>o.type==='city'),spot=i=>[Math.cos(i),Math.sin(i),0]
  assert.equal(city().reason,'文明 Lv.11 开放');assert.equal(c.found('city',spot(0)),null)
  cityLevels.slice(1).forEach((l,i)=>{
    c.state.peak=l-1;assert.equal(c.found('city',spot(i)),null)
    c.state.peak=l;assert.equal(city().reason,'');assert.ok(c.found('city',spot(i)));assert.equal(c.cities(),i+2)
  })
  assert.equal(city(),undefined)
  assert.ok(c.found('port',spot(5)));assert.equal(c.found('port',spot(6)),null);assert.deepEqual(c.foundOffers(),[])
})
test('a save with more bases than the rules now allow keeps them all',()=>{
  const {c}=start(1e7);c.state.bases.push({id:90,type:'port',name:'甲',at:east},{id:91,type:'port',name:'乙',at:[1,0,0]},{id:92,type:'city',name:'丙',at:[0,1,0]})
  const again=createColony(JSON.parse(JSON.stringify(c.state)),c.state.last)
  assert.equal(again.state.bases.length,4);assert.ok(!again.foundOffers().some(o=>o.type==='port'));assert.ok(again.foundOffers()[0].reason)
})
