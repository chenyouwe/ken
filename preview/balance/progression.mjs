// Progression harness. All purchases, production, unlocks, combat, draws
// and rewards go through the game API. The strategy is deliberately fixed.
// Elapsed calendar time depends on assumed visits, not on actual human data.
import {createColony,pointsFor,PORT} from '../game/colony.js'
import {fits} from '../game/layout.js'
import {createVoyage,random} from '../game/voyage.js'
import {sectors} from '../game/sectors.js'
import {autopilot,stepSiege,LIMIT} from '../game/siege.js'
import {chapters,RING} from '../game/story.js'
import {fly} from './flight.mjs'

const hour=3600000
const plots=[]
for(let x=-8;x<=8;x+=4)for(let y=-8;y<=8;y+=4)if(fits([],x,y))plots.push({x,y})
plots.sort((a,b)=>a.x*a.x+a.y*a.y-b.x*b.x-b.y*b.y)
const schedule=['guns','grid','shields','build','troops','trade','life','walls']
const gear=['gun','shield','gun','hull','engine','shield','gun','hull','engine','shield','gun','shield','hull','engine','gun','shield','hull','engine','gun','shield','hull','engine']
// Visit budgets prevent a stalled battle from consuming the entire day.
const hours={2:[8,20],3:[8,14,21],5:[8,11,14,18,22]}
export function simulate({seed=51,visits=3,days=32,staff=true,freight=false,detail=false}={}){
  if(!Object.hasOwn(hours,visits))throw new RangeError('visits must be 2, 3 or 5')
  const start=new Date(2026,1,2,0).getTime(),rng=random(seed),pick=()=>Math.floor(rng()*1e8)+1
  const C=createColony(null,start+8*hour,seed),s=C.state,F=C.front,f=F.state,crew=C.officers
  const history=[],ledger=[],record={},crewRandom=random(seed+10001)
  let seconds=0,lastAction='建城',online=0,explored=0,attempts={},orders=0
  const note=(type,win)=>{
    attempts[type]=(attempts[type]??0)+1
    const o=record[type]??={attempts:0,wins:0}
    o.attempts++
    if(win)o.wins++
  }
  function act(label,elapsed=2){
    if(detail&&ledger.length<220)ledger.push([Math.round((s.last-start)/60000),f.chapter+1,C.level(),label,Math.floor(s.gold),Math.floor(s.power)])
    const ms=Math.round(elapsed*1000)
    C.tick(s.last+ms,false);seconds+=elapsed;online+=elapsed;lastAction=label
    return true
  }
  const home=C.found('city',[0,0,1]).id
  const port=()=>s.bases.find(b=>b.type==='port')?.id
  const place=(kind,id=home)=>{
    const at=plots.find(p=>fits(C.inside(id),p.x,p.y))
    return !!(at&&C.build(kind,id,at.x,at.y)&&act('建造'+kind,5))
  }
  const boat=kind=>!!(C.launch(kind,port())&&act('造舰'+kind,10))
  const improve=b=>!!(b&&C.upgrade(b.id)&&act('升级'+b.kind,10))
  const draw=()=>{
    if(!staff||!crew.state.tickets)return
    while(crew.state.tickets)crew.draw(1,crewRandom)
    if(!crew.rank('ilo')&&crew.state.medals>=8)crew.exchange('ilo')
    for(const ids of [['ilo','nina','lan'],['qi','karim','luo'],['sera','zhou','aster']]){
      const id=ids.find(x=>crew.rank(x))
      if(id)crew.assign(id)
    }
    for(const id of ['qi','sera','ilo','karim','luo'])crew.promote(id)
  }
  function opening(){
    for(const kind of [0,1,2,9])if(!s.levels[kind])return place(kind)
    // Assume a single functioning turret clears the scripted first scout.
    if(!s.scouted){C.repelScout();return act('击落侦察机',9)}
    if(!port())return !!(C.found('port',[.6,0,.8])&&act('新基地'))
    if(!s.levels[PORT])return place(PORT,port())
    return boat(0)
  }
  function flight(area,contract,op){
    if(op?C.declare(op.id):C.sail(area))return false
    if(!op)explored++
    const scale=C.depart()*(1+.5*(C.arms()-1))
    const v=createVoyage({sector:area,calm:!op&&F.count('flights')===1,seed:pick(),kit:F.kit(),power:C.firepower(),scale,op,contract,mates:F.mates(C.firepower())})
    const {won}=fly(v,{seed:pick(),limit:op?52:50})
    note(op?'post':contract,won)
    if(op)C.conclude(op.id,v.cleared)
    C.land(v)
    return act((op?'据点':contract+area)+(won?'✓':'×'),v.time+8)
  }
  function duel(id){
    const d=F.challenge(id)
    if(typeof d==='string')return false
    const v=createVoyage({duel:d.ships,seed:pick(),sector:d.arena,power:C.firepower(),kit:F.kit(),mates:F.mates(C.firepower())})
    const {won}=fly(v,{seed:pick()})
    note(d.story?id:'duel',won)
    F.settleDuel(d,v.cleared)
    return act(id+(won?'胜':'败'),v.time+9)
  }
  function siege(id){
    const g=F.besiege(id)
    if(typeof g==='string')return false
    const a=rng()*Math.PI*2
    while(!g.result&&g.time<LIMIT+1){autopilot(g,a);stepSiege(g,.05);if(!g.started)break}
    const result=F.settleSiege(id,g)
    note(result.rival.story?id:'siege',result.win)
    return act('攻城'+g.stars,g.time+8)
  }
  function build(){
    const first=s.bases.filter(b=>b.type==='city'),room=first.find(b=>plots.some(o=>fits(C.inside(b.id),o.x,o.y)))
    const count=k=>s.buildings.flatMap(b=>b.parts??[b]).reduce((n,b)=>n+(b.kind===k?b.level:0),0)
    const need=kind=>{
      const b=s.buildings.find(b=>b.kind===kind&&b.level===1)
      return !!(room&&place(kind,room.id)||improve(b))
    }
    const beds=Math.min(1050,Math.max(260,100+C.level()*49))
    if(C.beds()<beds&&need(1))return true
    if(count(8)*60+130<C.beds()*.85&&need(8))return true
    if(count(0)<12&&need(0))return true
    if(count(3)<4&&need(3))return true
    if(count(2)<9&&need(2))return true
    if(count(5)<8&&need(5))return true
    if(count(0)<16&&place(0,port()))return true
    const upgrades=s.buildings.filter(b=>b.level<3&&b.kind!==9&&b.kind!==8).map(b=>[b,C.upgradeOffer(b.id)])
        .sort((a,b)=>a[1].gold-b[1].gold)
    return !!(upgrades.length&&improve(upgrades[0][0]))
  }
  function actions(){
    const goal=F.chapter()
    if(!goal)return false
    if(goal.open&&goal.done){
      const h=F.advance(0)
      history.push({chapter:f.chapter,id:h.id,day:1+Math.floor((s.last-start)/86400000),level:C.level(),minutes:Math.round(online/60),gold:Math.round(s.gold),power:Math.round(s.power),points:C.points()})
      return act('章节'+f.chapter,6)
    }
    if(C.collectable()){C.collect();return act('任务')}
    draw()
    if(!C.fleet(0))return opening()
    const trip=(id,zone='belt')=>flight(zone,id)
    if(!f.flights)return trip('relay')
    const allowance=visits===2?3:visits===3?4:5
    if(F.count('codex')<2&&explored<allowance)return trip('survey')
    const tier=C.level(),entry=F.count('modules'),science=F.count('research')
    const pad=C.inside(port()).find(b=>b.kind===PORT)
    if(!s.levels[3]&&place(3))return true
    if(!s.levels[5]&&place(5))return true
    if(!s.levels[6]&&place(6,port()))return true
    if(F.routeOpen()){F.pickRoute(!f.routes.length?'steel':'mind');return act('路线')}
    if(C.route()?.ready&&C.chart())return act('航线')
    if(goal.open&&!goal.done&&(attempts[goal.id]??0)<2){
      if(goal.duel&&duel(goal.duel))return true
      if(goal.siege&&siege(goal.siege))return true
      if(goal.id==='ring'&&F.closeRing())return act('合环')
    }
    if(C.targets().length&&(attempts.post??0)<visits&&(!s.wins||tier>8)&&flight('belt',null,C.operation(C.targets()[0].id)))return true
    if(tier>=11&&C.cities()<2&&C.found('city',[-.8,0,.6]))return act('第二座城')
    if(tier>=14&&s.rails.length===0&&C.connect(home,port()))return act('铁路',9)
    if(tier>=12&&pad.level<2&&improve(pad))return true
    if(tier>=14&&C.fleet(2)<1&&boat(2))return true
    if(tier>=18&&pad.level<3&&improve(pad))return true
    if(tier>=21&&C.fleet(3)<1&&boat(3))return true
    if(tier>=23&&C.fleet(2)<2&&boat(2))return true
    if(tier>=9&&(attempts.siege??0)<Math.min(visits,3)&&siege(F.rivals()[0].id))return true
    if(tier>=7&&(attempts.duel??0)<Math.min(visits+1,5)&&duel(F.duelists()[0].id))return true
    const next=entry<gear.length?F.refit(gear[entry]):null
    // Buy one freighter after the first lane. Quote only material still
    // needed for the next refit, opening the map or building the ring.
    const reserve=tier>=21&&!C.fleet(3)?1380000:tier>=28?RING.gold:0
    const shortage=next?.ore&&next.have<next.count&&C.open(next.ore)?next.ore:null
    if(freight&&tier>=13&&!C.shipment()){
      if(!C.fleet(1)&&C.log.open().length&&s.gold>=reserve+40000&&boat(1))return true
      const area=shortage??C.route()?.from.id??((s.ores.void??0)<RING.ore[1]?'void':null)
      if(area){
        const q=C.freightOffer(area)
        if(!q.reason&&s.gold>=reserve+q.gold&&s.power>q.power+20000&&C.dispatch(area)){
          orders++;return act('派遣'+area)
        }
      }
    }
    const arriving=C.shipment()?.target
    if(shortage&&shortage!==arriving&&explored<allowance&&trip('mining',shortage))return true
    if(explored<allowance){
      for(const zone of sectors.slice(0,s.charted)){
        const job=C.log.next(zone.id)
        if(job&&trip(job,zone.id))return true
      }
      const zone=C.route()?.from.id
      if(zone&&arriving!==zone&&trip('mining',zone))return true
      if(s.charted===4&&arriving!=='void'&&(s.ores.void??0)<RING.ore[1]&&trip('mining','void'))return true
    }
    // Do not spend money set aside for the story ship or the closing ring.
    if(next&&!next.reason&&(s.gold>=next.gold+reserve||entry<20)&&!F.fit(next.id))return act('改装')
    if(science<24&&f.lab.length<F.lines()){
      const study=schedule.map(id=>F.project(id)).filter(p=>!p.reason&&s.gold>=reserve+p.gold).sort((a,b)=>a.level-b.level)[0]
      if(study&&!F.study(study.id))return act('研究')
    }
    if((C.points()<pointsFor(30)||C.beds()<930)&&s.gold>reserve&&build())return true
    return false
  }
  for(let day=0;day<days&&F.chapter();day++){
    explored=0;attempts={}
    for(const h of hours[visits]){
      C.tick(start+(day*24+h)*hour)
      seconds=0
      for(let n=0;n<80&&seconds<340;n++)if(!actions())break
      if(!F.chapter())break
    }
  }
  const progress={seed,visits,staff,freight,orders,chapters:f.chapter,total:chapters.length,
    day:F.chapter()?days:history.at(-1)?.day,level:C.level(),activeMin:Math.round(online/60),
    mining:record.mining?.attempts??0,chart:s.charted,points:C.points(),gold:Math.round(s.gold),energy:Math.round(s.power),next:F.chapter()?.id??'done'}
  return {progress,
    history,ledger,record,details:{lastAction,people:s.people,beds:C.beds(),goals:F.chapter()?.goals,stars:f.stars,rank:f.rank,modules:f.modules,ore:s.ores,tech:f.tech,draws:crew.state.draws}}
}
