import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createColony} from '../game/colony.js'
import {createVoyage,stepVoyage,beasts,FIELD,VOYAGE,CEILING} from '../game/voyage.js'
import {sectors} from '../game/sectors.js'
import {posts} from '../game/campaigns.js'
const still={x:0,y:0},fly=(v,input,s)=>{for(let t=0;t<s&&!v.over;t+=.04)stepVoyage(v,typeof input==='function'?input(v):input,.04);return v}
const to=(v,p,keep=0)=>{const x=p.x-v.ship.x,y=p.y-v.ship.y,d=Math.hypot(x,y);return d<=keep?still:{x:x/d,y:y/d}}
const empty=change=>Object.assign(createVoyage({seed:5}),{foes:[],gems:[],vents:[],wells:[]},change)
const beast=(kind,x,y)=>({id:900,kind,x,y,hp:beasts[kind].hp,max:beasts[kind].hp,turn:0,seen:0,phase:0})
test('the ship flies where it is steered and stays inside the sector',()=>{
  const v=fly(empty(),{x:1,y:0},2);assert.ok(v.ship.x>8&&Math.abs(v.ship.y)<.5)
  fly(v,{x:1,y:0},20);assert.ok(Math.hypot(v.ship.x,v.ship.y)<=FIELD+1e-9)
})
test('crystals fill the hold',()=>{
  const v=fly(empty({gems:[{id:1,x:4,y:0,kind:'gold',size:120},{id:2,x:8,y:0,kind:'power',size:12}],scale:.5}),{x:1,y:0},2)
  assert.deepEqual(v.cargo,{gold:60,power:6,ore:0})
})
test('whales are never shot, and flying alongside records one song',()=>{
  const v=empty({foes:[beast('whale',5,0)]});fly(v,v=>to(v,v.foes[0],5),12)
  assert.equal(v.foes.length,1);assert.deepEqual(v.found,['whale']);assert.equal(v.cargo.gold,beasts.whale.gold)
})
test('guns fire on their own, and a hunter can wreck an idle ship',()=>{
  const v=fly(empty({foes:[beast('mite',9,0)]}),still,8);assert.equal(v.foes.length,0);assert.deepEqual(v.found,['mite'])
  const hard=empty({power:0,foes:[beast('leviathan',6,0)]});fly(hard,still,90);assert.ok(hard.over)
})
test('the first flight is calm, later ones hide a leviathan',()=>{
  const has=v=>v.foes.some(f=>f.kind==='leviathan')
  assert.equal(has(createVoyage({calm:true})),false);assert.equal(has(createVoyage()),true)
})
test('each post can be cleared by a moving ship of its own class',()=>{
  posts.forEach((p,tier)=>{
    let wins=0
    for(let seed=1;seed<=10;seed++){
      const v=createVoyage({seed:seed*999,power:14+4*tier,op:{name:p.name,hp:[p.hp[1],p.hp[0],p.hp[1]],fire:[p.fire[1],p.fire[0],p.fire[1]]}})
      while(!v.over&&!v.cleared&&v.time<200)stepVoyage(v,(()=>{
        const g=v.foes.filter(f=>f.kind==='gun').sort((a,b)=>Math.hypot(a.x-v.ship.x,a.y-v.ship.y)-Math.hypot(b.x-v.ship.x,b.y-v.ship.y))[0]
        const x=g.x-v.ship.x,y=g.y-v.ship.y,d=Math.hypot(x,y),side=Math.sin(v.time*2)>0?1:-1
        return d>9?{x:x/d,y:y/d}:{x:-y/d*side,y:x/d*side}
      })(),.04)
      wins+=v.cleared
    }
    assert.ok(wins>=7,p.name+' '+wins)
  })
})
test('a flight costs energy, pays first records once, and fills the hold three times a day',()=>{
  const c=createColony(null,0);c.found('city',[0,0,1]);assert.equal(c.sail(),'需要逐光号')
  c.state.ships.push({kind:0,base:1});c.state.power=1000;c.state.gold=0
  for(let i=0;i<VOYAGE.full;i++){assert.equal(c.sail(),'');assert.equal(c.depart(),1)}
  assert.equal(c.depart(),VOYAGE.later);assert.equal(c.state.power,1000-VOYAGE.full*sectors[0].cost)
  const trip={cargo:{gold:100,power:10},found:['mite']}
  assert.deepEqual(c.land(trip),{gold:100,power:10,ore:0,fresh:['mite'],gifts:500})
  assert.deepEqual(c.land({...trip,over:true}),{gold:50,power:5,ore:0,fresh:[],gifts:0});assert.equal(c.state.gold,650)
  c.state.power=0;assert.equal(c.sail(),'能源不足')
})
test('the first ship is within reach of the opening purse',()=>{
  const c=createColony(null,0),city=c.found('city',[0,0,1]).id,wait=()=>c.tick(c.state.last+9000,false)
  for(const [k,x,y] of [[0,0,0],[8,4,0],[1,-4,0]]){assert.ok(c.build(k,city,x,y));wait()}
  const port=c.found('port',[1,0,0]);assert.ok(port);wait()
  assert.ok(c.build(4,port.id,0,0));wait()
  // Finished tasks wait for the player, and one visit is enough.
  assert.ok(c.collectable()>0);c.collect()
  assert.ok(c.launch(0,port.id),'gold '+c.state.gold);wait()
  assert.equal(c.sailing(),'')
})
test('each sector holds only its own surroundings, creatures and ore',()=>{
  for(const x of sectors){
    const v=createVoyage({seed:9,sector:x.id})
    assert.equal(v.vents.length,x.vents??0);assert.equal(v.wells.length,x.wells??0)
    assert.equal(v.gems.filter(g=>g.kind==='ore').length,5);assert.ok(v.foes.some(f=>f.kind===x.boss))
    const own=Object.keys(beasts).filter(k=>beasts[k].home===x.id);assert.ok(own.length>=3)
    for(const k of own)assert.ok(v.foes.some(f=>f.kind===k),k)
  }
  assert.ok(sectors.every((x,i)=>!i||x.cost>sectors[i-1].cost&&x.yield>sectors[i-1].yield))
})
test('ice drifts, vents burst once a cycle, and wells pull',()=>{
  const coast=sector=>{const v=empty({sector});fly(v,{x:1,y:0},1);const x=v.ship.x;fly(v,still,2);return v.ship.x-x}
  assert.ok(coast('frost')>coast('belt')*1.3)
  assert.equal(Math.round(fly(empty({vents:[{x:0,y:0,phase:0}]}),still,6.4).ship.hull),80)
  const v=fly(empty({wells:[{x:6,y:0}]}),still,2);assert.ok(v.ship.x>1)
})
test('a phantom cannot be shot until it is close',()=>{
  const v=empty({foes:[beast('phantom',10,0)]});stepVoyage(v,still,.04)
  assert.equal(v.foes[0].hidden,true);assert.equal(v.target,0)
})
test('ore opens routes in order, and only the surplus can be sold',()=>{
  const c=createColony(null,0);c.found('city',[0,0,1]);c.state.ships.push({kind:0,base:1});c.state.power=9999;c.state.gold=0
  assert.equal(c.sail('frost'),'航线未开通');assert.equal(c.chart(),false)
  c.land({cargo:{gold:0,power:0,ore:11},found:[],sector:'belt'})
  assert.equal(c.sellOre(),300);assert.equal(c.state.ores.belt,8)
  assert.equal(c.chart(),true);assert.equal(c.state.ores.belt,0);assert.equal(c.sail('frost'),'');assert.equal(c.sail('void'),'航线未开通')
  c.land({cargo:{gold:0,power:0,ore:3},found:[],over:true,sector:'frost'});assert.equal(c.state.ores.frost,1)
})
// First person.
const pilot=change=>{const v=empty({rocks:[],...change});v.view='cockpit';for(let i=0;i<30;i++)stepVoyage(v,{x:0,y:0,throttle:0},.04);return v}
const hold=(v,input,s)=>fly(v,{x:0,y:0,throttle:0,...input},s)
test('in the cockpit the nose turns, climbs, and thrust follows it',()=>{
  const v=pilot();assert.equal(v.depth,1)
  const turn=v.ship.turn;hold(v,{x:1},.4);assert.ok(v.ship.turn<turn-.5,'right stick turns right')
  hold(v,{y:1},5);assert.ok(v.ship.pitch>1&&v.ship.pitch<1.2,'pitch stops short of vertical')
  hold(v,{throttle:1},1);assert.ok(v.ship.lift>4);hold(v,{throttle:1},20);assert.ok(v.ship.lift<=CEILING)
})
test('cockpit guns only reach what lies ahead',()=>{
  const behind=pilot({foes:[beast('jelly',0,-9)]});hold(behind,{},1);assert.equal(behind.target,0)
  const ahead=pilot();ahead.foes.push(beast('jelly',0,9));stepVoyage(ahead,still,.04);assert.equal(ahead.target,900)
  const over=pilot();over.foes.push({...beast('jelly',0,9),lift:12});stepVoyage(over,still,.04);assert.equal(over.target,0)
})
test('changing view keeps the flight and folds height away smoothly',()=>{
  const v=pilot({gems:[{id:1,x:0,y:30,z:0,lift:8,kind:'gold',size:120}]});v.cargo.gold=77
  hold(v,{y:1},.6);hold(v,{throttle:1},1);const lift=v.ship.lift;assert.ok(v.ship.z>1)
  v.view='above';let last=v.ship.z
  for(let i=0;i<25;i++){stepVoyage(v,still,.04);assert.ok(last-v.ship.z<1&&v.ship.z<=last+1e-9);last=v.ship.z}
  assert.equal(v.ship.z,0);assert.equal(v.gems[0].z,0);assert.equal(v.cargo.gold,77)
  v.view='cockpit';fly(v,still,1);assert.ok(Math.abs(v.ship.z-lift)<1.5)
})
test('boulders block the cockpit but never the map view',()=>{
  const rock={x:0,y:10,z:0,r:2,phase:0}
  const v=pilot({rocks:[{...rock}]});hold(v,{throttle:1},3);assert.ok(v.ship.y<10&&v.ship.hull<100)
  const flat=empty({rocks:[{...rock}]});fly(flat,{x:0,y:1},3);assert.ok(flat.ship.y>12);assert.equal(flat.ship.hull,100)
})
test('boulders leave room for ore, wells and stations',()=>{
  for(const {id} of sectors)for(let seed=1;seed<6;seed++){
    const v=createVoyage({seed:seed*71,sector:id});assert.ok(v.rocks.length>25)
    for(const k of v.rocks){assert.ok(Math.hypot(k.x,k.y)>=8);for(const g of v.gems)assert.ok(Math.hypot(g.x-k.x,g.y-k.y,g.lift-k.z)>k.r+2)}
  }
})
