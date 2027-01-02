import test from 'node:test'
import assert from 'node:assert/strict'
import {createColony} from '../game/colony.js'
import {chapters,cast,lines,chapterGold} from '../game/story.js'
import {createSiege,stepSiege,deploy,call,resolve,autopilot,units,RING,LIMIT} from '../game/siege.js'
import {createRival,rivalForce,might,stronghold,strongholds,challengers,storyDuels,ranks} from '../game/rivals.js'
import {createVoyage,stepVoyage} from '../game/voyage.js'
import {shipKit,refitCost,TOP} from '../game/refit.js'
const rich=(level=12)=>{const c=createColony(null,0,7);c.found('city',[0,0,1]);Object.assign(c.state,{gold:1e9,power:1e9,peak:level,launchGrant:true});c.state.ships.push({kind:0,base:1});c.state.ores={belt:99,frost:99,ember:99,void:99};return {c,F:c.front,f:c.front.state}}
test('every quest can be measured, is voiced by the cast, and has a reachable trigger',()=>{
  const {F}=rich()
  assert.equal(chapters.length,30);assert.equal(new Set(chapters.map(c=>c.id)).size,30)
  chapters.forEach((c,i)=>{
    for(const [stat,n] of c.goals){assert.equal(typeof F.count(stat),'number',stat);assert.ok(n>0)}
    for(const [who,text] of [...c.open,...c.close])assert.ok(cast[who]&&text,c.id)
    if(i)assert.ok(c.level>=chapters[i-1].level&&chapterGold(i)>=chapterGold(i-1))
    assert.ok(lines[c.line]);assert.ok((c.when??[]).every(([stat,n,name])=>Number.isFinite(F.count(stat))&&n>0&&name))
    assert.ok((c.after??[]).every(id=>chapters.findIndex(x=>x.id===id)>=0&&chapters.findIndex(x=>x.id===id)<i))
    if(c.duel)assert.ok(storyDuels[c.duel]);if(c.siege)assert.ok(strongholds[c.siege])
  })
  assert.equal(chapters.at(-1).level,30)
})
test('a quest pays once, waits for its goals, and remembers the choice',()=>{
  const {c,F,f}=rich(7);const q=()=>F.quest('luoyan');F.quests();assert.equal(q().title,'一样的涂装');assert.ok(q().open);assert.equal(F.advance('luoyan'),null);assert.equal(F.advance('posts'),null)
  const d=F.challenge('luoyan');assert.equal(d.ships.length,1);F.settleDuel(d,false);assert.ok(!q().done)
  F.settleDuel(d,true);const gold=c.state.gold,power=c.state.power,merit=F.merit()
  F.advance('luoyan',1);assert.equal(c.state.gold,gold+chapterGold(7));assert.equal(c.state.power,power+400);assert.equal(f.choice.luoyan,1);assert.equal(F.merit(),merit+3);assert.equal(f.chapter,1);assert.equal(F.advance('luoyan',1),null);assert.equal(c.state.gold,gold+chapterGold(7))
})
test('research takes real time, one line at first, and routes come at their levels',()=>{
  const {c,F}=rich(12);assert.equal(F.study('trade'),'');assert.ok(F.study('grid'))
  const before=c.rates()[0];c.tick(59000,false);assert.equal(F.tech('trade'),0);c.tick(61000,false);assert.equal(F.tech('trade'),1);assert.ok(c.rates()[0]>before)
  assert.ok(F.pickRoute('mind'));assert.ok(!F.pickRoute('steel'));assert.equal(F.lines(),2)
  assert.equal(F.study('trade'),'');assert.equal(F.study('grid'),'')
  c.state.peak=21;assert.ok(F.pickRoute('steel'))
})
test('a refit needs ore and gold, and makes a stronger ship',()=>{
  const {c,F}=rich(12),n=c.state.ores.belt;assert.equal(F.fit('gun'),'');assert.equal(c.state.ores.belt,n-refitCost(0).count)
  assert.ok(F.kit().power>shipKit().power);assert.ok(!F.arm('lance'));F.fit('gun');F.fit('gun');assert.ok(F.arm('lance'));assert.equal(F.kit().gun.id,'lance')
  c.state.ores={};assert.equal(F.fit('hull'),'矿物不足')
  for(let l=1;l<TOP;l++)assert.ok(refitCost(l).gold>refitCost(l-1).gold)
})
test('an assault is repeatable, lands only at the rim, and ends in time',()=>{
  const r=createRival(15,42),o=()=>({buildings:r.buildings,walls:r.walls,force:rivalForce(15,24),might:might(15),support:{strike:2,jam:1}})
  const a=resolve(o(),1),b=resolve(o(),1);assert.deepEqual([a.stars,a.share,a.time],[b.stars,b.share,b.time]);assert.ok(a.time<=LIMIT+1)
  const g=createSiege(o());assert.ok(!call(g,'strike',0,0),'support waits for the first craft')
  assert.ok(deploy(g,'fighter',.5,.1));assert.ok(Math.hypot(g.units[0].x,g.units[0].y)>RING-1.5)
  const idle=createSiege({...o(),force:{fighter:1}});deploy(idle,'fighter',1,0);while(!idle.result)stepSiege(idle,.1);assert.equal(idle.result,'loss')
})
test('guards draw fire, and a jammed gun stays silent',()=>{
  const base=[{id:1,kind:5,level:1,x:0,y:0},{id:2,kind:9,level:1,x:5,y:0}],g=createSiege({buildings:base,force:{guard:1,fighter:3},support:{strike:0,jam:1}})
  for(let i=0;i<3;i++)deploy(g,'fighter',9,0);deploy(g,'guard',9,0);for(let i=0;i<20;i++)stepSiege(g,.1)
  assert.equal(g.shots.find(s=>s.foe&&s.from.kind===9)?.to.type,'guard')
  call(g,'jam',5,0);stepSiege(g,.1);assert.ok(!g.shots.some(s=>s.foe&&s.from.kind===9))
})
test('rivals pay by stars, three times in full each day',()=>{
  const {c,F,f}=rich(12),win=()=>{const r=F.rivals()[0],g=F.besiege(r.id);Object.assign(g,{stars:3,share:1});return [r,F.settleSiege(r.id,g)]}
  const first=win();assert.equal(first[1].gold,first[0].loot);win();win();const late=win();assert.equal(late[1].gold,Math.round(late[0].loot*.25))
  assert.equal(f.stars,12);assert.equal(f.sieges,4);assert.ok(!F.rivals().some(r=>r.id===first[0].id))
  c.state.power=0;assert.equal(F.besiege(F.rivals()[0].id),'能源不足')
})
test('strongholds count once for the story',()=>{
  const {F,f}=rich(14),g=F.besiege('harbor');Object.assign(g,{stars:1,share:.4});assert.ok(F.settleSiege('harbor',g).gold>0);assert.ok(f.done.harbor);assert.equal(F.settleSiege('harbor',g).gold,0);assert.equal(f.stars,0)
  assert.ok(stronghold('haven').buildings.length>10)
})
test('nobody strikes a commander who never attacked, and a strike costs little',()=>{
  const {c,F,f}=rich(20),city=c.state.bases[0].id;for(const [x,y] of [[0,0],[4,0],[-4,0],[0,4]]){c.build(1,city,x,y);c.tick(c.state.last+4000,false)}
  c.tick(c.state.last+3*86400000);assert.equal(f.log.length,0)
  const g=F.besiege(F.rivals()[0].id);Object.assign(g,{stars:1,share:.5});F.settleSiege(F.rivals()[0].id,g)
  const n=c.state.buildings.length;c.tick(c.state.last+21*3600000);assert.equal(f.log.length,1);assert.ok(f.log[0].toll<=3000);assert.equal(c.state.buildings.length,n)
  if(f.log[0].back)assert.ok(F.target(f.log[0].from.id))
  c.tick(c.state.last+3600000);assert.equal(f.log.length,1)
})
test('duels: shields first, skills cool down, missiles home, and the last ship ends it',()=>{
  const d=challengers(2,9)[0],v=createVoyage({seed:1,duel:d.ships,kit:shipKit({level:20,modules:{shield:5}}),power:30}),a=v.foes[0]
  assert.equal(v.foes.length,d.ships.length);assert.equal(v.gems.length,0);assert.equal(v.ship.guard,30)
  a.x=v.ship.x;a.y=v.ship.y+7;const guard=a.guard,hp=a.hp;stepVoyage(v,{x:0,y:0},.04);assert.ok(a.guard<guard&&a.hp===hp)
  stepVoyage(v,{x:0,y:0,skill:'missile'},.04);assert.equal(v.missiles.length,4);assert.ok(v.ready.missile>10)
  stepVoyage(v,{x:0,y:0,skill:'missile'},.04);assert.ok(v.missiles.length<=4)
  a.guard=0;a.hp=1;for(let i=0;i<60&&!v.cleared;i++)stepVoyage(v,{x:0,y:0},.04);assert.ok(v.cleared)
})
test('three stars raise a rank and losses never lower it',()=>{
  const {F,f}=rich(12);for(let i=0;i<3;i++)F.settleDuel(F.challenge(F.duelists()[0].id),true)
  assert.equal(f.rank,1);F.settleDuel(F.challenge(F.duelists()[0].id),false);assert.equal(f.rank,1);assert.equal(ranks.length,10)
})
test('the ring closes only once its quest has appeared',()=>{
  const {c,F,f}=rich(30);assert.ok(!F.closeRing());f.told.qiheng=f.told.science=1;F.quests();assert.ok(F.closeRing());assert.ok(F.quest('ring').done);assert.ok(F.advance('ring'));assert.ok(F.quest('ring').told);assert.ok(!F.closeRing())
  assert.equal(createColony(JSON.parse(JSON.stringify(c.state)),c.state.last).front.state.ring,true)
})
test('an older save gains the new systems without losing anything',()=>{
  const {c}=rich(9),old=JSON.parse(JSON.stringify(c.state));delete old.front;delete old.tally.siege
  const again=createColony(old,old.last);assert.equal(again.front.current().id,'land');assert.equal(again.level(),9);assert.equal(again.state.tally.siege,0)
})
