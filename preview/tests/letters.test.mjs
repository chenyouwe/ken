import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createColony,FARM} from '../game/colony.js'
import {DAY,date,hour,sky,today} from '../game/calendar.js'
const spots=[[0,0],[4,0],[-4,0],[0,4],[0,-4],[4,4],[-4,4],[4,-4],[-4,-4]]
function town(kinds=[],gold=1e6){
  const c=createColony(null,0);c.state.gold=gold;c.state.won=true
  const city=c.found('city',[0,0,1]).id
  kinds.forEach((k,i)=>{assert.ok(c.build(k,city,...spots[i]));c.tick(c.state.jobs[0].end,false)})
  return {c,city}
}
// Playing with the page open: many short steps, never treated as away.
const play=(c,days)=>{for(let t=c.state.last,end=t+days*DAY;t<end;)c.tick(t=Math.min(end,t+60000))}
test('the calendar keeps months of thirty days and a full cycle of light',()=>{
  assert.equal(date(0),'1 年 1 月 1 日');assert.equal(date(31),'1 年 2 月 2 日');assert.equal(date(360),'2 年 1 月 1 日')
  const {c}=town();assert.equal(today(c.state.epoch,c.state.last),0)
  assert.ok(Math.abs(hour(c.state.epoch,c.state.last)-.1)<1e-9)
  assert.equal(sky(.4).night,0);assert.equal(sky(.9).night,1);assert.ok(sky(.75).glow>.5)
})
test('two residences without a farm: a late reminder and a mild cost',()=>{
  const {c}=town([1,2,0,1,3]);let warn,dry
  for(let h=0;h<48;h+=.1){play(c,.6);if(c.state.sent.grain!==undefined)warn??=h;if(c.food().dry)dry??=h}
  assert.ok(warn>3.5&&warn<6,'warned at '+warn);assert.ok(dry>5&&dry<8,'dry at '+dry)
  assert.equal(c.state.people,c.beds());assert.ok(c.state.hunger<=10)
})
test('a week away never shrinks a city, even one with nothing but homes',()=>{
  const {c}=town([1,1,1,1,1]),before=c.state.people
  c.tick(c.state.last+7*86400000)
  assert.ok(c.state.people>before);assert.equal(c.state.people,c.beds())
  assert.equal(c.state.exodus,0);assert.ok(c.unread()<=3);assert.ok(c.state.mail.length<=4)
})
test('farms refill the store and mood recovers',()=>{
  const {c,city}=town([1,2,0,1,3]);play(c,60)
  assert.ok(c.state.hunger>5)
  c.build(FARM,city,4,4);c.build(FARM,city,-4,4);play(c,10)
  assert.equal(c.state.hunger,0);assert.ok(c.food().net>0&&c.state.food>0)
  assert.ok(c.state.mail.some(l=>l.kind==='thanks'))
})
test('letters keep their distance and never exceed three waiting',()=>{
  const {c}=town([1,1,1,1,1]);play(c,120)
  const letters=c.state.mail.filter(l=>l.offers)
  letters.forEach((l,i)=>{if(i)assert.ok(l.day-letters[i-1].day>=2)})
  for(const kind of new Set(letters.map(l=>l.kind))){const d=letters.filter(l=>l.kind===kind).map(l=>l.day);d.forEach((v,i)=>{if(i)assert.ok(v-d[i-1]>=15)})}
  assert.ok(c.unread()<=3&&letters.length>0)
})
test('an answer is charged once, lasts its days, and prices stay as written',()=>{
  const {c}=town([1,2,0,1,3]);while(!c.state.mail.some(l=>l.kind==='grain'))play(c,1)
  const l=c.state.mail.find(l=>l.kind==='grain'),gold=c.state.gold,food=c.state.food
  assert.equal(c.reply(l.id,0),'')
  assert.equal(c.state.gold,gold-l.offers[0].gold);assert.equal(c.state.food,food+l.offers[0].food)
  assert.ok(c.reply(l.id,0));assert.equal(c.state.gold,gold-l.offers[0].gold)
  const h=town([1]);play(h.c,30);const m=h.c.state.mail.find(l=>l.kind==='home'),beds=h.c.beds()
  h.c.state.gold=10;assert.equal(h.c.reply(m.id,1),'金币不足');h.c.state.gold=5000
  assert.equal(h.c.reply(m.id,1),'');assert.equal(h.c.beds(),beds+20);play(h.c,16);assert.equal(h.c.beds(),beds)
})
test('people leave only after a month of present misery, and at most a tenth',()=>{
  const {c}=town([1,1,1,1,1]);play(c,40)
  const people=c.state.people;assert.ok(c.mood()>=30,'homes alone are not extreme')
  Object.assign(c.state.policy,{manual:true,tax:12});assert.ok(c.mood()<30)
  play(c,28);assert.equal(c.state.people,people);assert.ok(c.state.mail.some(l=>l.kind==='leave'))
  play(c,60);assert.ok(c.state.people<people&&c.state.people>=people*.9-1)
})
test('older saves start with a full store, a quiet note and no red dot',()=>{
  const c=createColony({won:true,gold:5,power:5,levels:[1,3,1,1,1,1,1],jobs:[],last:5e6,people:250,city:[0,0,1]},0)
  assert.equal(c.state.food,3000);assert.equal(c.unread(),0);assert.equal(c.state.mail[0].kind,'welcome')
  const again=createColony(JSON.parse(JSON.stringify(c.state)));assert.equal(again.state.mail.length,1)
})
