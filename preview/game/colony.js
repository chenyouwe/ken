import {assess,income,policies,recovery,warPressure,WAR_CAP} from './governance.js'
import {campaigns,campaign,posts} from './campaigns.js'
import {TURRET} from './invasion.js'
import {VOYAGE,beasts} from './voyage.js'
import {sectors,sector} from './sectors.js'
import {feats} from './feats.js'
import {dailyTasks,taskPrize} from './tasks.js'
import {fits,EDGE} from './layout.js'
import {landmarks,isLandmark,cityTiers,settle as fuseAll,total as glorySum,share as copies,goldenSpots} from './fusion.js'
import {DAY as GAMEDAY,today,hour} from './calendar.js'
import {createFrontier} from './frontier.js'
import {createLog,freight} from './contracts.js'
import {RING} from './story.js'
import {createOfficers} from './officers.js'
import {createGreats} from './greats.js'
import {supplyPlaytest} from './testSupplies.js'
import {letterKinds,nextLetter,offers,worst,GAP,REPEAT,OPEN,KEEP} from './letters.js'

// Building kinds. place lists the bases that offer them. There is no build
// order: anything a base offers can be raised on any free plot.
export const sites = [
  {name:'聚光电站',place:['city','port'],bonus:'每天 +30 能源，供能充足时人口增长更快',cost:600},
  {name:'栖居舱群',place:['city'],bonus:'人口上限 +40，人口增长更快',cost:800},
  {name:'精炼工厂',place:['city'],bonus:'每天 +10 金币，20 个岗位',cost:1000},
  {name:'生态穹顶',place:['city'],bonus:'公共服务多覆盖 80 人，人口增长更快',cost:1500},
  {name:'星港船台',place:['port'],bonus:'每天 +12 金币，可以建造飞船',cost:3000},
  {name:'星网高塔',place:['city'],bonus:'每天 +40 能源，附带少量防空火力',cost:3000},
  {name:'轨道升降机',place:['port'],bonus:'点亮轨道环，解锁轨道船坞',cost:8000,limit:1},
  {name:'防空避难所',place:['city'],bonus:'保护 100 人，减轻母星遇袭压力',cost:2000,level:8},
  {name:'立体农场',place:['city'],bonus:'每天 +60 食物，粮仓容量 +2000',cost:700},
  {name:'防空炮塔',place:['city'],bonus:'自动击落来袭敌机，升级扩大射程',cost:500}
]
// Construction costs gold only. Energy is kept for expeditions and later systems.
// MAIN kinds drive the civilization level. The shelter is optional.
export const MAIN=7,SHELTER=7,PORT=4,LIFT=6,FARM=8
export const ships=[
  {name:'逐光号',role:'侦察舰',bonus:'飞往外太空探索，发现敌方据点',cost:3000,limit:1,port:1},
  {name:'远帆号',role:'运输舰',bonus:'每天 +20 金币，可沿已开通的商路派遣采矿',cost:40000,limit:1,port:1},
  {name:'磐石级',role:'巡航舰',bonus:'火力提高一级，随行护航，进攻容量 +4',cost:150000,limit:3,port:2},
  {name:'天穹级',role:'母舰',bonus:'进攻编队容量 +8',cost:1500000,limit:1,port:3,level:21}
]
export const baseTypes={
  city:{name:'城市',bonus:'居住、生产和公共建筑，人口上限 +30',names:['曙光城','晨港','云泽','赤岩','北辰','星澜']},
  port:{name:'飞船基地',bonus:'船台、升降机和飞船',cost:6000,names:['天枢基地','远航基地','苍穹基地','长庚基地','摇光基地']}
}
// Civilization level at which each city may be founded, first to last. The
// price is the second hurdle. One spaceport serves the whole planet for now.
export const cityLevels=[1,11,14,17,20],cityPrices=[0,300000,1500000,6000000,20000000],MAX_PORTS=1,SPACING=.15,ROOM=.6 // New sites keep ROOM apart. Older ones may stand at SPACING.
// Up to Lv.8 every new kind of building is a level. After that levels
// ask for points, a little more each time: a point per building level over the whole planet,
// plus merit from the story, research, refits, battles and discoveries.
export const LADDER=8
export const pointsFor=l=>l<=LADDER?0:Math.round(24+9*(l-9)+.2*(l-9)**2)
export function levelFor(kinds,points){
  if(kinds<MAIN)return 1+kinds
  let l=LADDER;while(points>=pointsFor(l+1))l++
  return l
}
// The name and effect of anything that can stand in a base.
export const siteOf=kind=>isLandmark(kind)?{name:landmarks[kind].name,bonus:landmarks[kind].text}:sites[kind]
export const storageKey='lux.outpost.v1'
export const GOVERN_LEVEL=8,LAUNCH_GRANT=1500,FIRSTPORT=2000
export const zones={
  land:{name:'内陆',note:'平整地基 · 常规产出'},
  coast:{name:'海岸',note:'滨海港湾 · 工厂和船台金币 +10%'},
  sea:{name:'海上',note:'潮汐平台 · 聚光电站能源 +10%'}
}
function localBonus(zone,kind){
  return zone==='sea'&&kind===0||zone==='coast'&&(kind===2||kind===PORT)
}
export function localEffect(zone,kind){
  if(!localBonus(zone,kind))return siteOf(kind).bonus
  return kind===0?'海上 +10% · 每天 +33 能源':kind===PORT?'海岸 +10% · 每天 +13.2 金币，可造船':'海岸 +10% · 每天 +11 金币，20 个岗位'
}
const MINUTE=60000,COOLDOWN=5*MINUTE
// The prototype runs on seconds. Its protected 1 per second stands for the
// design's protected 10 per minute, so scores read ten times the raw rate.
const DESIGN=10
// Natural growth per minute: a small base plus a share for every residence
// level. Work, services and energy each speed it up while they keep pace.
export const growthRules={base:3,home:3,bonus:.2,beds:40,city:30}
// Food is settled once per game day. Residents always raise most of their own.
export const foodRules={city:130,town:30,farm:60,store:3000,barn:2000,self:.85,slow:.7}
const STEP=10000 // Births settle every ten seconds, in thousandths of a person.
// Work takes a few seconds, for show, and brings residents instead of gold.
// Idle income is per game day and stays small on purpose.
export const pay={level:[1,10,100],seconds:[3,5,8],same:1.12,city:2.5,port:3,salvage:.2}
export const settlers={home:10,other:3}
// Residents work the grid: every 500 people double the base energy output.
export const CROWD=500
export const idle={base:10,head:.1,factory:10,port:12,freight:20,rail:10,energy:10,station:30,tower:40,away:.5,hours:8}
const PERDAY=600,FIND=4*3600000,STORE=3
// Where the seven fixed plots of older saves stood, plus the shelter.
const classic=[[0,0],[-4,0],[4,0],[-4,4],[4,4],[0,4],[0,-4],[4,-4]]

function migrate(s){
  const levels=s.levels??[],at=s.city??null
  s.bases=at||levels.some(Boolean)||s.jobs?.length?[{id:1,type:'city',name:'曙光城',at}]:[]
  s.buildings=[];s.serial=2
  const add=(kind,level)=>{const b={id:s.serial++,kind,base:1,x:classic[kind][0],y:classic[kind][1],level};s.buildings.push(b);return b}
  levels.forEach((level,kind)=>{if(level)add(kind,level)})
  s.jobs=(s.jobs??[]).map(j=>{
    const b=s.buildings.find(b=>b.kind===j.id)??add(j.id,0)
    return {type:'build',target:b.id,base:1,start:j.start,end:j.end}
  })
  // Those cities already showed a finished corvette on the pad.
  s.ships=levels[PORT]?[{kind:0,base:1}]:[]
  s.rails=[]
  delete s.city
}
export function createColony(save,now=Date.now(),seed=0,{unlimited=false}={}){
  const s=save??{won:false,gold:4000,power:100,jobs:[],last:now,seed,economy:3}
  // Older saves showed residents as a function of buildings. Keep those people.
  s.people??=100+(s.levels?.[1]??0)*40+(s.levels?.[3]??0)*30
  if(!s.buildings)migrate(s)
  s.births??=0
  s.paused??=false
  s.seed??=0
  s.policy??={manual:false,tax:10,pending:null,unlock:0,war:0}
  s.wars??={}
  s.story??={} // Campaign id to 'won' or 'abandoned'.
  s.peak??=1
  // The old defence reward and the launch grant are the same entitlement.
  s.launchGrant??=!!(s.scouted||s.won||s.front?.chapter>=2)
  delete s.scouted
  s.codex??={}
  s.ores??={}      // Sector id to the ore carried home from it.
  s.charted??=1    // How many sectors are open, nearest first.
  s.voyages??={key:null,count:0}
  const log=createLog(s.voyages),returned=new WeakSet()
  if(!s.mail){
    s.mail=[];s.sent={};s.effects=[];s.food=foodRules.store;s.hunger=0;s.lastMail=-9;s.exodus=0
    s.days={dry:0,full:0,idle:0,care:0,low:0,grim:0,plenty:0}
  }
  s.marks??={} // Landmark kind to how many were ever made.
  s.paid??={};s.reached??={};s.claimed??={};s.targets??=[];s.wins??=0
  // rank is a building's place among its kind in one base. Prices and the
  // one-time settlers hang on it, so rebuilding a sold plot brings nobody.
  for(const b of s.buildings)b.rank??=s.buildings.filter(o=>o.base===b.base&&o.kind===b.kind&&o.id<b.id).length
  const paidKey=(b,level)=>[b.base,b.kind,b.rank,level].join('/')
  s.tally??={build:0,people:0,raid:0,mail:0,feat:0,power:0,days:0,happy:0}
  s.daily??={key:null,tasks:[]}
  s.owed??={count:0,gold:0,power:0}
  s.tally.siege??=0;s.tally.duel??=0
  if((s.economy??0)<3){
    if(s.economy!==2){s.gold=Math.min(s.gold,50000);s.power=Math.min(s.power,5000)}
    // Long jobs from the timed rules finish within seconds.
    for(const j of s.jobs){j.end=Math.min(j.end,s.last+8000);j.start=Math.min(j.start,s.last);delete j.reward}
    s.economy=3
    for(const b of s.buildings)for(let l=1;l<=b.level+Number(s.jobs.some(j=>j.type==='build'&&j.target===b.id));l++)s.paid[paidKey(b,l)]=1
  }
  // The first morning of the calendar. New worlds wait for their first city.
  const dawn=()=>{
    s.epoch=s.last-.1*GAMEDAY
    s.mail.push({id:s.serial++,kind:'welcome',day:0,status:'read',fresh:true})
  }
  if(s.epoch==null&&s.bases.length)dawn()
  // A reload always returns to deployment, which counts as peace.
  for(const war of Object.values(s.wars))war.active=false
  const policy=s.policy
  // Tasks and goals pay themselves. The interface reads this list to say so.
  let finished=[]
  // Fusions and city steps since the interface last looked.
  let news=[]
  // A landmark keeps its parts, so all they provided still counts.
  const flat=list=>list.flatMap(b=>b.parts??[b])

  // levels holds the best finished building of each kind, for quick lookups.
  function refresh(){
    const all=flat(s.buildings)
    s.levels=sites.map((_,k)=>all.reduce((n,b)=>b.kind===k?Math.max(n,b.level):n,0))
    s.peak=Math.max(s.peak,levelFor(built(),points()))
    for(const b of s.bases)if(b.type==='city'){
      const score=glory(b.id);b.tier??=0
      while(cityTiers[b.tier+1]&&score>=cityTiers[b.tier+1].need)news.push({type:'tier',base:b.id,tier:++b.tier})
    }
  }
  const sum=kind=>{let n=0;for(const b of s.buildings)if(b.parts){for(const p of b.parts)if(p.kind===kind)n+=p.level}else if(b.kind===kind)n+=b.level;return n}
  // Only local production is multiplied. Jobs, capacity, merit and the
  // extra award of a fused landmark still count ordinary building levels.
  function production(kind){
    let levels=0,advantaged=0
    for(const b of s.buildings){
      let n=0
      if(b.parts){for(const part of b.parts)if(part.kind===kind)n+=part.level}
      else if(b.kind===kind)n=b.level
      if(!n)continue
      levels+=n
      if(localBonus(base(b.base)?.zone,kind))advantaged+=n
    }
    return levels+advantaged/10
  }
  const glory=id=>glorySum(inside(id).filter(b=>b.level))
  // What landmarks add on top of their parts.
  const gift=key=>{let n=0;for(const b of s.buildings)if(b.parts)n+=(landmarks[b.kind].gives[key]??0)*b.level*copies(b,inside(b.base));return Math.round(n)}
  const civic=key=>s.bases.reduce((n,b)=>n+cityTiers[b.tier??0][key],0)
  const fleet=kind=>s.ships.filter(x=>x.kind===kind).length
  const openRails=()=>s.rails.filter(r=>r.done).length
  const base=id=>s.bases.find(b=>b.id===id)
  const building=id=>s.buildings.find(b=>b.id===id)
  const inside=id=>s.buildings.filter(b=>b.base===id)
  // Each city has a level of its own, one to five.
  const townLevel=id=>base(id)?.type==='city'?(base(id).tier??0)+1:0
  const topTown=()=>s.bases.reduce((n,b)=>Math.max(n,townLevel(b.id)),0)
  const edge=id=>townLevel(id)?cityTiers[townLevel(id)-1].edge:EDGE
  // A landmark is one building here, so a fusion makes room for two more.
  const plots=id=>({used:inside(id).length,cap:townLevel(id)?cityTiers[townLevel(id)-1].plots:Infinity})
  const full=id=>{const p=plots(id);return p.used>=p.cap}

  const bonus=key=>s.effects.reduce((n,e)=>n+(e[key]??0),0)
  const cities=()=>s.bases.filter(b=>b.type==='city').length
  const beds=()=>130+growthRules.city*Math.max(0,cities()-1)+growthRules.beds*sum(1)+bonus('beds')+15*front.tech('life')+gift('beds')+civic('beds')
  // Per second. Residents, trade and freight are taxed. Factories are not.
  const gross=()=>({base:idle.base/PERDAY,taxed:(idle.head*s.people+idle.port*production(PORT)+idle.freight*fleet(1)+idle.rail*openRails())/PERDAY,other:(idle.factory*production(2)+gift('gold')+civic('gold'))/PERDAY})
  const hands=()=>1+s.people/CROWD
  const basePower=()=>idle.energy*hands()/PERDAY,grossPower=()=>(idle.station*production(0)+idle.tower*sum(5)+gift('power'))*hands()/PERDAY
  function living(){
    return {people:s.people,beds:beds(),
      jobs:110+10*sum(0)+20*sum(2)+20*sum(PORT)+10*sum(FARM)+gift('jobs'),
      service:130+80*sum(3)+gift('service'),shelter:100*sum(SHELTER),
      // Living standards keep the design scale and ignore the idle payout.
      gold:DESIGN*(1+sum(1)+3*sum(PORT)+3*fleet(1)+2*openRails()+4*sum(2)),power:DESIGN*(1+3*sum(0)+4*sum(5))}
  }
  // What manual governance would yield. Reading this never changes a balance.
  function forecast(tax,extra=0){
    const war=Math.min(WAR_CAP,policy.war+extra),score=assess(living(),tax,war,bonus('mood')+gift('mood')-s.hunger)
    const [gold,power]=boost(income(gross(),tax,score.output),basePower()+grossPower()*score.output)
    return {...score,war,tax,gold,power,...recovery(score.mood,war,tax)}
  }
  // Freight is received once in either governance mode. Apply the same
  // rates to forecast, live accrual and the offline simulation.
  function boost(gold,power){
    const factor=1+officers.bonus('income')/100
    return [(gold+log.income.gold/PERDAY)*(1+.1*front.tech('trade'))*factor*(1+greats.bonus('gold')/100),
      (power+log.income.power/PERDAY)*(1+.08*front.tech('grid'))*factor*(1+greats.bonus('power')/100)]
  }
  function rates(){
    if(policy.manual){const f=forecast(policy.tax);return [f.gold,f.power]}
    const {base,taxed,other}=gross()
    return boost(base+taxed+other,basePower()+grossPower())
  }
  const mood=()=>forecast(policy.manual?policy.tax:10).mood
  function food(){
    const farms=sum(FARM),make=Math.round((foodRules.city+foodRules.town*Math.max(0,cities()-1)+foodRules.farm*farms+gift('food'))*(1+greats.bonus('food')/100))
    const eat=Math.round(s.people*s.effects.reduce((n,e)=>n*(e.eat??1),1)),net=make-eat
    // Letters can sell a fraction of the granary. Base their offers on
    // physical capacity even when supplies are automatically replenished.
    const cap=foodRules.store+foodRules.barn*farms
    return {farms,make,eat,net,stock:unlimited?cap:s.food,cap,left:net<0?s.food/-net:Infinity,dry:net<0&&s.food<=0}
  }
  const starved=()=>food().dry
  // Between settlements the panel shows the store moving smoothly.
  const larder=()=>{if(unlimited)return Infinity;const f=food();return Math.max(0,Math.min(f.cap,f.stock+f.net*(s.epoch==null?0:hour(s.epoch,s.last))))}
  const snapshot=()=>{const l=living();return {...food(),...l,mood:mood(),days:s.days,day:today(s.epoch,s.last)}}
  // potential ignores pauses and full housing, so the panel can explain it.
  function growth(tax=policy.manual?policy.tax:10){
    const l=living(),needs={work:l.jobs>=l.people,service:l.service>=l.people,power:l.power>=.1*l.people}
    const base=growthRules.base+growthRules.home*sum(1),met=Object.values(needs).filter(Boolean).length
    const slow=(starved()?foodRules.slow:1)*(mood()<30?.5:1)
    const potential=base*(1+growthRules.bonus*met)*policies[tax].growth*slow*(1+greats.bonus('growth')/100),room=Math.max(0,l.beds-l.people)
    const rate=growing()?potential:0
    return {base,needs,slow,potential,rate,room,minutes:rate?Math.ceil(room/rate):null}
  }
  const growing=()=>!s.paused&&!s.exodus&&s.people<beds()
  const activeWar=()=>Object.values(s.wars).some(w=>w.active)
  const strain=n=>{policy.war=Math.min(WAR_CAP,policy.war+n)}

  function settle(){
    if(!growing())return
    s.births+=Math.round(growth().rate*1000*STEP/MINUTE)
    const born=Math.floor(s.births/1000),room=beds()-s.people
    s.people+=Math.min(born,room);s.tally.people+=Math.min(born,room)
    s.births=born>=room?0:s.births-born*1000
  }
  // A new day: eat, let moods drift, then see whether anyone writes.
  // Time spent away can never make a city worse than uneasy.
  function endDay(away,batch){
    const day=today(s.epoch,s.last)
    let f=food()
    s.food=Math.max(0,Math.min(f.cap,f.stock+f.net))
    f=food()
    const goal=f.dry?Math.min(10,(1-Math.max(f.make,foodRules.self*f.eat)/f.eat)*70):0
    if(goal>s.hunger){if(!away||mood()>60)s.hunger=Math.min(goal,s.hunger+1)}
    else s.hunger=Math.max(goal,s.hunger-2)
    s.effects=s.effects.filter(e=>e.until>day)
    s.tally.days++;if(mood()>=60)s.tally.happy++
    const l=living(),m=mood(),d=s.days,count=(key,on)=>{d[key]=on?d[key]+1:0}
    count('dry',f.dry);count('full',l.people>=l.beds);count('idle',l.jobs<.85*l.people);count('care',l.service<.85*l.people)
    count('low',m<45);count('plenty',f.stock>=f.cap)
    if(m>=30){d.grim=0;s.exodus=0}else if(!away)d.grim++
    // Only a long, present and total neglect makes people leave.
    if(d.grim>=30&&!away){
      s.exodus||=s.people
      const left=Math.max(0,Math.min(Math.ceil(s.people*.005),s.people-Math.ceil(s.exodus*.9)))
      s.people-=left
    }
    post(day,batch)
  }
  function post(day,batch){
    const c=snapshot()
    for(const l of s.mail)if(l.watch&&letterKinds[l.kind].solved(c)){
      l.watch=false
      if(l.status==='open')l.status='solved'
      if(letterKinds[l.kind].thanks&&day-(s.sent.thanks??-99)>=REPEAT&&batch.count<3){
        s.sent.thanks=day;batch.count++
        s.effects.push({mood:2,until:day+10})
        s.mail.push({id:s.serial++,kind:'thanks',from:letterKinds[l.kind].from,day,status:'read',fresh:true})
      }
    }
    if(day-s.lastMail<GAP||batch.count>=3)return
    const open=s.mail.filter(l=>l.status==='open'),kind=nextLetter(c,s.sent,open)
    if(kind){
      if(open.length>=OPEN)Object.assign(open[0],{status:'filed',watch:false})
      s.sent[kind]=s.lastMail=day;batch.count++
      s.mail.push({id:s.serial++,kind,day,status:'open',fresh:true,watch:true,offers:offers(kind,c)})
    }
    while(s.mail.length>KEEP){
      const i=s.mail.findIndex(l=>l.status!=='open')
      if(i<0)break
      s.mail.splice(i,1)
    }
  }
  // Answer once. Returns the reason when it cannot be paid for.
  function reply(id,index){
    const l=s.mail.find(l=>l.id===id),o=l?.status==='open'&&l.offers[index]
    if(!o)return '这封信已经处理过'
    if(o.gold>s.gold)return '金币不足'
    if(o.food<0&&-o.food>s.food)return '粮仓存粮不足'
    if(o.gold)s.gold-=o.gold
    // Bought grain may overfill the store. It is eaten before new harvests count.
    if(o.food)s.food+=o.food
    if(o.days)s.effects.push({...o.mood&&{mood:o.mood},...o.eat&&{eat:o.eat},...o.beds&&{beds:o.beds},until:today(s.epoch,s.last)+o.days})
    s.tally.mail++
    l.status='done';l.choice=index;l.fresh=false
    if(o.ask)l.note=worst(forecast(policy.manual?policy.tax:10).parts)
    return ''
  }
  function endMinute(time){
    const terms=policies[policy.manual?policy.tax:10]
    if(!activeWar())policy.war=Math.max(0,policy.war-terms.recover)
    const next=policy.pending
    if(next&&next.at<=time){
      if(next.manual&&next.tax!==policy.tax)policy.unlock=next.at+COOLDOWN
      policy.manual=next.manual
      if(next.manual)policy.tax=next.tax
      policy.pending=null
    }
  }
  function fight(ms){
    for(const war of Object.values(s.wars))if(war.active){
      war.fought+=ms
      const extra=Math.min(4,Math.floor(war.fought/(5*MINUTE)))
      if(extra>war.extra){
        if(war.counts&&policy.manual)strain(3*(extra-war.extra))
        war.extra=extra
      }
    }
  }
  function finish(job){
    if(job.type==='build'){
      const b=building(job.target),next=b.level+1
      job.people=0
      for(const p of b.parts??[b])if(p.level<next){
        const key=paidKey(p,++p.level),n=s.paid[key]?0:Math.max(0,Math.min(beds()-s.people,p.kind===1?settlers.home:settlers.other))
        job.people+=n;s.people+=n;s.tally.people+=n;s.paid[key]=1
      }
      b.level=next;s.tally.build++;job.name=siteOf(b.kind).name+' Lv.'+next
      merge(b)
    }
    if(job.type==='ship')s.ships.push({kind:job.target,base:job.base})
    if(job.type==='rail')s.rails.find(r=>r.id===job.target).done=true
    if(job.type==='freight'){
      const id=job.target
      s.ores[id]=(s.ores[id]??0)+job.ore
      job.name='远帆号带回'+sector(id).ore.name+' ×'+job.ore
    }
    refresh()
  }
  // ---- Landmarks. Finished neighbours that match a recipe fuse by themselves.
  const working=id=>s.jobs.some(j=>j.type==='build'&&j.target===id)
  const peers=b=>inside(b.base).filter(o=>o!==b&&o.level&&!working(o.id))
  function merge(b){
    if(base(b.base).type!=='city')return false
    const chain=fuseAll(peers(b),b).chain
    for(const c of chain){
      const used=c.used.map(u=>building(u.id)),from={kind:b.kind,level:b.level}
      const part=o=>o.parts??[{kind:o.kind,level:o.level,rank:o.rank,base:o.base}]
      news.push({type:'fuse',base:b.base,id:b.id,x:b.x,y:b.y,from,kind:c.kind,level:c.level,first:!s.marks[c.kind],used:used.map(({id,kind,level,x,y})=>({id,kind,level,x,y}))})
      b.parts=[b,...used].flatMap(part);b.kind=c.kind;b.level=c.level;b.rank=0
      s.buildings=s.buildings.filter(o=>!used.includes(o));s.marks[c.kind]=(s.marks[c.kind]??0)+1
    }
    if(chain.length)refresh()
    return chain.length>0
  }
  const mergeable=id=>{const b=building(id);return b?.level&&!working(id)&&base(b.base).type==='city'?fuseAll(peers(b),b).chain.map(c=>c.kind):[]}
  const takeNews=()=>{const list=news;news=[];return list}
  // What one more building, or a moved one, would do for the city.
  const planned=(where,moving)=>inside(where).filter(b=>b.id!==moving?.id).map(b=>({...b,level:b.level||1}))
  function preview(kind,where,x,y,moving){
    const r=fuseAll(planned(where,moving),{id:moving?.id??Infinity,kind,x,y,level:moving?.level??1})
    return {gain:glorySum(r.list)-glorySum(planned(where)),chain:r.chain.map(c=>c.kind)}
  }
  const hints=(where,moving)=>base(where)?.type!=='city'?[]:goldenSpots(planned(where,moving),moving?[moving.kind]:buildOffers(where).filter(o=>!o.reason).map(o=>o.kind),edge(where))
  const moveCost=id=>Math.round(flat([building(id)]).reduce((n,p)=>n+price(p.kind,p.base,p.rank,0),0)*.1/10)*10
  function move(id,x,y){
    const b=building(id),cost=b&&moveCost(id)
    if(!b||working(id)||s.gold<cost||!fits(inside(b.base).filter(o=>o!==b),x,y,edge(b.base)))return false
    s.gold-=cost;b.x=x;b.y=y;if(b.level)merge(b);refresh();review()
    return true
  }
  // Time away pays half, for the first eight hours only.
  function tick(time,away=time-s.last>300000){
    const completed=[],limit=s.last+idle.hours*3600000
    s.jobs.sort((a,b)=>a.end-b.end)
    const batch={count:0}
    while(s.last<time){
      const quiet=!growing()&&!policy.pending&&!policy.war&&!activeWar()
      const step=growing()?STEP:MINUTE,mark=(Math.floor(s.last/step)+1)*step
      const dayEnd=s.epoch==null?Infinity:s.epoch+(today(s.epoch,s.last)+1)*GAMEDAY
      const lab=front.state.lab.reduce((end,j)=>Math.min(end,j.end),Infinity)
      const next=Math.min(time,dayEnd,quiet?Infinity:mark,Math.max(s.last,s.jobs[0]?.end??Infinity),Math.max(s.last,lab))
      const dt=away?idle.away*Math.max(0,Math.min(next,limit)-s.last)/1000:(next-s.last)/1000,[gold,power]=rates()
      s.gold+=dt*gold;s.power+=dt*power;s.tally.power+=dt*power
      fight(next-s.last)
      s.last=next
      while(s.jobs.length&&s.jobs[0].end<=next){
        const job=s.jobs.shift()
        finish(job)
        completed.push(job)
      }
      if(next>=lab)completed.push(...front.learn(next).map(t=>({type:'research',target:t.id,name:t.name})))
      if(next===dayEnd)endDay(away,batch)
      if(next%STEP===0)settle()
      if(next%MINUTE===0)endMinute(next)
    }
    if(time>=s.last){completed.push(...front.tick(s.last).map(t=>({type:'research',target:t.id,name:t.name})));search();review();settleTasks();renew()}
    return completed
  }
  // Scouts report one enemy post every four hours and keep up to three.
  const arms=()=>Math.min(3,Math.max(1,s.levels[PORT])+fleet(2))
  function search(){
    if(!fleet(0)||s.targets.length>=STORE)return
    s.nextFind??=s.last
    while(s.targets.length<STORE&&s.nextFind<=s.last){
      const n=s.serial++,roll=Math.sin(n*127.1+s.seed%9973)*43758.5453
      s.targets.push({id:'post'+n,tier:arms()-1,main:Math.floor((roll-Math.floor(roll))*3)})
      s.nextFind+=FIND
    }
  }
  const target=id=>s.targets.find(t=>t.id===id)
  // Every battle the player can open, story or raid, in one shape.
  function operation(id){
    const t=target(id)
    if(!t){const c=campaign(id);return c&&{...c,gold:c.reward[0],plunder:false}}
    const p=posts[t.tier],lane=v=>[0,1,2].map(i=>v[i===t.main?0:1])
    return {id,name:p.name,text:p.text,kind:'plunder',plunder:true,cost:p.cost,gold:p.loot,hp:lane(p.hp),fire:lane(p.fire)}
  }
  // Goals stay reached even if the number later drops.
  function progress(stat){
    const done=flat(s.buildings).filter(b=>b.level)
    return {built:()=>done.length,two:()=>done.filter(b=>b.level>1).length,three:()=>done.filter(b=>b.level>2).length,
      people:()=>s.people,marks:()=>Object.values(s.marks).reduce((a,b)=>a+b,0),sorts:()=>Object.keys(s.marks).length,tier:()=>Math.max(0,...s.bases.map(b=>b.tier??0)),won:()=>Number(s.won),level:()=>s.peak,bases:()=>s.bases.length,rails:openRails,
      classes:()=>new Set(s.ships.map(x=>x.kind)).size,wins:()=>s.wins,chapters:()=>front.state.chapter,stars:()=>front.state.stars,rank:()=>front.state.rank,armada:()=>front.state.armada.rank,research:()=>front.count('research'),modules:()=>front.count('modules'),years:()=>Math.floor(today(s.epoch,s.last)/360)}[stat]()
  }
  // Daily tasks follow the player's own midnight. The list changes only
  // after finished work has been noted.
  const size=()=>flat(s.buildings).reduce((n,b)=>n+b.level,0)
  const taskDone=t=>Math.min(t.goal,s.tally[t.stat]-t.from)
  // The prize is fixed when the task is finished, so waiting to collect
  // neither gains nor loses anything.
  const prize=t=>{const gold=t.paid||t.won||taskPrize(size());return {gold,power:Math.round(gold/20)}}
  const tasks=()=>s.daily.tasks.map((t,index)=>({...t,index,done:taskDone(t),ready:!!t.won&&!t.paid,...prize(t)}))
  const dayKey=()=>Math.floor((s.last-new Date(s.last).getTimezoneOffset()*60000)/86400000)
  function renew(){
    if(!s.bases.length)return
    const key=dayKey()
    if(key===s.daily.key)return
    // Prizes nobody collected are kept together, however many days pass.
    for(const t of tasks())if(t.ready){s.owed.count++;s.owed.gold+=t.gold;s.owed.power+=t.power}
    const c={canBuild:s.bases.some(b=>b.type==='city'&&!full(b.id))||s.buildings.some(b=>b.level<3),room:beds()-s.people,scout:fleet(0)>0,letters:s.mail.some(l=>l.status==='open'),power:rates()[1]*PERDAY,front:!fleet(0)||level()<7?null:level()>=9&&key%2?'siege':'duel'}
    s.daily={key,tasks:dailyTasks(c).map(t=>({...t,from:s.tally[t.stat],paid:false}))}
  }
  function settleTasks(){
    for(const t of tasks())if(!t.paid&&!t.won&&t.done>=t.goal){
      s.daily.tasks[t.index].won=t.gold
      finished.push({...t,type:'task'})
    }
  }
  // Tasks wait for the player. No index collects everything that is ready.
  function collect(index){
    let gold=0,power=0
    for(const t of tasks())if(t.ready&&(index===undefined||t.index===index)){s.daily.tasks[t.index].paid=t.gold;gold+=t.gold;power+=t.power;officers.state.tickets++}
    if(index===undefined||index==='owed'){gold+=s.owed.gold;power+=s.owed.power;officers.state.tickets+=s.owed.count;s.owed={count:0,gold:0,power:0}}
    s.gold+=gold;s.power+=power
    return {gold,power}
  }
  const collectable=()=>tasks().filter(t=>t.ready).length+s.owed.count
  const takeFinished=()=>{const list=finished;finished=[];return list}
  // Goals reached under the earlier rules but never collected are paid here too.
  function review(){
    for(const f of feats)if(!s.claimed[f.id]&&(s.reached[f.id]||progress(f.stat)>=f.goal)){
      s.reached[f.id]=s.claimed[f.id]=1
      s.gold+=f.gold;s.power+=f.power;s.tally.feat++
      finished.push({...f,type:'feat'})
    }
    if(!s.launchGrant&&s.claimed.built3){
      s.launchGrant=true;s.gold+=LAUNCH_GRANT
      finished.push({type:'grant',gold:LAUNCH_GRANT})
    }
  }
  const built=()=>s.levels.slice(0,MAIN).filter(Boolean).length
  const works=()=>flat(s.buildings).reduce((n,b)=>n+(b.kind<MAIN?b.level:0),0)
  const points=()=>works()+front.merit()
  const total=()=>s.levels.slice(0,MAIN).reduce((a,b)=>a+b,0)
  // Selling a building never takes back a level that was reached.
  const level=()=>s.peak
  // How far the next level is, for the interface.
  function climb(){
    const now=level(),kinds=built()
    if(now<LADDER)return {now,have:kinds,need:now,share:Math.max(0,Math.min(1,kinds-now+1)),kinds:true}
    const need=pointsFor(now+1),from=pointsFor(now),have=points()
    return {now,have,need,share:Math.max(0,Math.min(1,(have-from)/(need-from))),kinds:false}
  }
  const cityLimit=()=>cityLevels.filter(l=>l<=level()).length
  // An optional side story. It waits for the player and never blocks work.
  const battleDue=()=>level()>=6&&!s.won&&flat(s.buildings).filter(b=>b.level).length>=8
  const canGovern=()=>level()>=GOVERN_LEVEL
  const nextMinute=()=>(Math.floor(s.last/MINUTE)+1)*MINUTE

  // Returns an empty string when the change is accepted, otherwise the reason.
  function govern(tax){
    if(!canGovern())return '文明 Lv.'+GOVERN_LEVEL+' 开放'
    if(!policies[tax])return '没有这项政策'
    if(policy.pending)return '已有政策等待生效'
    if(policy.manual&&policy.tax===tax)return '正在执行'
    if(policy.tax!==tax&&s.last<policy.unlock)return Math.ceil((policy.unlock-s.last)/MINUTE)+' 分钟后可调税'
    policy.pending={manual:true,tax,at:nextMinute()}
    return ''
  }
  function restore(){
    policy.pending=policy.manual?{manual:false,at:nextMinute()}:null
  }
  // Pressure is charged once per campaign id. Retries only resume the clock.
  function beginWar(id,kind,exempt=false){
    if(!s.wars[id]){
      const counts=!exempt&&policy.manual
      s.wars[id]={active:true,counts,fought:0,extra:0,lost:false}
      if(counts)strain(warPressure(kind,s.people,100*sum(SHELTER)))
    }else s.wars[id].active=true
  }
  // final: the campaign itself is lost, not just one attempt at it.
  function endWar(id,{final=false}={}){
    const war=s.wars[id]
    if(!war)return
    war.active=false
    if(final&&!war.lost){
      war.lost=true
      if(war.counts&&policy.manual)strain(5)
    }
  }
  function status(c){
    if(s.story[c.id])return s.story[c.id]
    return canGovern()&&total()>=c.total&&c.after.every(id=>s.story[id])&&c.won.every(id=>s.story[id]==='won')?'ready':'locked'
  }
  const available=()=>campaigns.filter(c=>status(c)==='ready')
  // Port upgrades arm the ship, and a cruiser counts as one upgrade.
  const firepower=()=>14+4*(arms()-1)
  // The first few flights each day carry a full hold.
  const flown=()=>s.voyages.key===dayKey()?s.voyages.count:0
  const fullHolds=()=>VOYAGE.full+(front.has('quantum')?2:0)
  const share=()=>flown()<fullHolds()?1:VOYAGE.later
  const open=id=>sectors.slice(0,s.charted).some(x=>x.id===id)
  const sailing=(id='belt')=>!fleet(0)?'需要逐光号':activeWar()?'已有战役进行中':!open(id)?'航线未开通':s.power<sector(id).cost?'能源不足':''
  function sail(id='belt'){
    const no=sailing(id)
    if(!no)s.power-=sector(id).cost
    return no
  }
  // The next route is paid for with ore from the sector before it.
  function route(){
    const next=sectors[s.charted]
    if(!next)return null
    const from=sectors[s.charted-1],have=s.ores[from.id]??0
    return {next,from,have,need:next.need,ready:have>=next.need}
  }
  function chart(){
    const r=route()
    if(!r?.ready)return false
    s.ores[r.from.id]-=r.need;s.charted++;refresh()
    return true
  }
  // Keep the next route and the closing ring safe during bulk sales.
  function spare(id){
    const r=route()
    const reserve=id===RING.ore[0]&&!front.state.ring?RING.ore[1]:r?.from.id===id?r.need:0
    return Math.max(0,(s.ores[id]??0)-reserve)
  }
  function sellOre(){
    if(unlimited)return 0
    let gold=0
    for(const x of sectors){const n=spare(x.id);gold+=n*x.ore.price;if(n)s.ores[x.id]-=n}
    s.gold+=gold
    return gold
  }
  // A voyage by the freighter can run alongside a piloted flight. Store
  // the quoted yield in the job so a tuning change won't alter it en route.
  const shipment=()=>s.jobs.find(j=>j.type==='freight')
  function freightOffer(id){
    if(!Object.hasOwn(freight,id)||!open(id))return {reason:'航线未开通'}
    const terms=freight[id]
    const reason=!fleet(1)?'需要远帆号':shipment()?'远帆号在途中':!log.complete(id)?'商路未开通':
      s.gold<terms.gold?'金币不足':s.power<terms.power?'能源不足':''
    return {...terms,reason}
  }
  function dispatch(id){
    const offer=freightOffer(id)
    if(offer.reason)return false
    const {gold,power,minutes,ore}=offer
    s.gold-=gold;s.power-=power
    s.jobs.push({type:'freight',base:s.ships.find(x=>x.kind===1).base,target:id,ore,start:s.last,end:s.last+minutes*60000})
    return true
  }
  // Every flight, whatever its goal, uses up one full hold.
  function depart(){
    const part=share()
    Object.assign(s.voyages,{count:flown()+1,key:dayKey(),any:1});front.state.flights++
    return part
  }
  function land(trip){
    if(returned.has(trip))return {gold:0,power:0,ore:0,fresh:[],gifts:0}
    returned.add(trip)
    const {cargo,found,over,slain=[],sector:id='belt',contract,kit}=trip
    const keep=over?VOYAGE.salvage:1,raw=Math.floor((cargo.ore??0)*keep)
    const extra=raw>=3&&kit?.watch<1?1:0
    const prize=!over&&contract?.complete&&!contract.paid?contract.prize:null
    if(prize)contract.paid=true
    const record=prize?log.record(id,contract):{}
    const gold=Math.round(cargo.gold*keep)+(prize?.gold??0)+(record.first?.gold??0)
    const power=Math.round(cargo.power*keep)+(prize?.power??0)+(record.first?.power??0),ore=raw+extra+(prize?.ore??0)
    if(ore)s.ores[id]=(s.ores[id]??0)+ore
    const fresh=[...new Set(found)].filter(kind=>!s.codex[kind]),gifts=fresh.reduce((n,kind)=>n+beasts[kind].gift,0)
    for(const kind of fresh)s.codex[kind]=1
    s.gold+=gold+gifts;s.power+=power;front.landed({ore,slain});refresh()
    const result={gold,power,ore,fresh,gifts,...record}
    if(extra)result.extra=extra
    if(prize){
      result.prize=prize;result.ticket=officers.signal()
    }
    return result
  }
  // What the first declaration would do to a manually governed colony.
  function outlook(id){
    if(!policy.manual||s.wars[id])return null
    const now=forecast(policy.tax),next=forecast(policy.tax,warPressure(campaign(id).kind,s.people,100*sum(SHELTER)))
    return {before:now.stability,after:next.stability,gold:PERDAY*(now.gold-next.gold),power:PERDAY*(now.power-next.power),
      minutes:next.minutes,gap:next.gap}
  }
  // Returns an empty string once the fight may begin, otherwise the reason.
  function refusal(id){
    const t=target(id)
    if(t)return activeWar()?'已有战役进行中':s.power<posts[t.tier].cost?'能源不足':''
    const c=campaign(id)
    if(!c||status(c)!=='ready')return '战役未开放'
    if(activeWar())return '已有战役进行中'
    if(c.kind==='expedition'&&!fleet(0))return '需要逐光号'
    return !s.wars[id]&&s.power<c.cost?'能源不足':''
  }
  function declare(id){
    const no=refusal(id),c=campaign(id)
    if(no)return no
    const t=target(id)
    if(t){
      s.power-=posts[t.tier].cost
      if(!t.fought&&policy.manual)strain(5)
      t.fought=true
      return ''
    }
    if(!s.wars[id])s.power-=c.cost
    beginWar(id,c.kind)
    return ''
  }
  function conclude(id,victory){
    const t=target(id)
    if(t){
      if(!victory)return false
      if(s.targets.length>=STORE)s.nextFind=s.last+FIND
      s.targets=s.targets.filter(x=>x!==t);s.gold+=posts[t.tier].loot;s.wins++;s.tally.raid++;review()
      return true
    }
    const c=campaign(id)
    if(!s.wars[id]?.active)return false
    endWar(id)
    if(!victory||s.story[id])return false
    s.story[id]='won';s.gold+=c.reward[0];s.power+=c.reward[1]
    return true
  }
  // Only a campaign that has been fought can be conceded. Others can wait.
  function abandon(id){
    if(s.story[id]||!s.wars[id]||s.wars[id].active)return false
    endWar(id,{final:true})
    s.story[id]='abandoned'
    return true
  }

  // ---- Construction. Offers list only what a place can really build; an
  // offer that merely waits for money or a crew says so in its reason.
  const hold=gold=>s.gold<gold?'金币不足':''
  const priced=offer=>({...offer,reason:hold(offer.gold)})
  const spend=({gold})=>{s.gold-=gold}
  const queue=(type,target,where,seconds)=>s.jobs.push({type,target,base:where,start:s.last,end:s.last+seconds*1000})
  // Later cities are grander: everything in them costs more.
  const scale=where=>{const b=base(where);return b?.type==='city'?pay.city**s.bases.filter(x=>x.type==='city').indexOf(b):1}
  const thrift=()=>(1-.02*front.tech('build')-(front.has('steel')?.08:0))*(1-officers.bonus('build')/100)*(1-greats.bonus('build')/100)
  const price=(kind,where,rank,level)=>Math.round(sites[kind].cost*pay.level[level]*pay.same**rank*scale(where)*thrift()/10)*10
  // How many people a finished level would bring, ignoring the bed limit.
  const arrivals=(b,level)=>s.paid[paidKey(b,level+1)]?0:b.kind===1?settlers.home:settlers.other
  const freeRank=(kind,where)=>{const used=new Set(flat(inside(where)).filter(b=>b.kind===kind).map(b=>b.rank));let n=0;while(used.has(n))n++;return n}

  function buildOffers(where){
    const type=base(where)?.type,crowded=full(where)
    return sites.flatMap((site,kind)=>{
      const count=flat(s.buildings).filter(b=>b.kind===kind).length
      if(!site.place.includes(type)||kind===TURRET&&(where!==s.bases[0].id||!s.launchGrant)||count>=(site.limit??Infinity)||level()<(site.level??0))return []
      const rank=freeRank(kind,where),gold=price(kind,where,rank,0)
      const offer=priced({kind,name:site.name,bonus:localEffect(base(where)?.zone,kind),gold,rank,seconds:pay.seconds[0],settlers:arrivals({base:where,kind,rank},0)})
      return [crowded?{...offer,reason:'城区已满'}:offer]
    })
  }
  function build(kind,where,x,y){
    const offer=buildOffers(where).find(o=>o.kind===kind)
    if(!offer||offer.reason||!fits(inside(where),x,y,edge(where)))return null
    spend(offer)
    const b={id:s.serial++,kind,base:where,x,y,level:0,rank:offer.rank}
    s.buildings.push(b);queue('build',b.id,where,offer.seconds)
    return b
  }
  function upgradeOffer(id){
    const b=building(id),job=s.jobs.find(j=>j.type==='build'&&j.target===id)
    // A landmark lifts every part that is still below its next level.
    const next=Math.min(2,b.level),low=(b.parts??[b]).filter(p=>p.level<=next),gold=low.reduce((n,p)=>n+price(p.kind,p.base,p.rank,next),0)
    return {gold,seconds:pay.seconds[next],settlers:low.reduce((n,p)=>n+arrivals(p,next),0),job,level:b.level,
      reason:job?'施工中':b.level>=3?'已满级':hold(gold)}
  }
  function upgrade(id){
    const offer=upgradeOffer(id)
    if(offer.reason)return false
    spend(offer);queue('build',id,building(id).base,offer.seconds)
    return true
  }
  const salvage=id=>{let sum=0;for(const b of flat([building(id)]))for(let l=0;l<b.level;l++)sum+=price(b.kind,b.base,b.rank,l);return Math.round(sum*pay.salvage)}
  function demolish(id){
    if(s.jobs.some(j=>j.type==='build'&&j.target===id))return false
    s.gold+=salvage(id)
    s.buildings=s.buildings.filter(b=>b.id!==id);refresh()
    return true
  }
  function shipOffers(where){
    const dock=inside(where).reduce((n,b)=>b.kind===PORT?Math.max(n,b.level):n,0)
    return ships.flatMap((ship,kind)=>{
      const count=fleet(kind)+s.jobs.filter(j=>j.type==='ship'&&j.target===kind).length
      if(dock<ship.port||count>=ship.limit||level()<(ship.level??0))return []
      const gold=Math.round(ship.cost*(1+.5*count)*(front.has('steel')?.92:1))
      return [priced({kind,name:ship.name,role:ship.role,bonus:ship.bonus,gold,seconds:8},where)]
    })
  }
  function launch(kind,where){
    const offer=shipOffers(where).find(o=>o.kind===kind)
    if(!offer||offer.reason)return false
    spend(offer);queue('ship',kind,where,offer.seconds)
    return true
  }
  // The caller checks the terrain. The first city is free.
  function foundOffers(){
    const towns=cities(),ports=s.bases.length-towns
    if(!towns)return [{type:'city',name:'城市',bonus:baseTypes.city.bonus,gold:0,reason:''}]
    const open=[['city',towns-1,towns<cityLevels.length],['port',ports,ports<MAX_PORTS]].filter(o=>o[2])
    return open.map(([type,n])=>{
      // The first port is cheap, so the first ship comes early.
      const gold=type==='city'?cityPrices[towns]:n?Math.round(baseTypes.port.cost*pay.port**n/1000)*1000:FIRSTPORT
      const offer=priced({type,name:baseTypes[type].name,bonus:baseTypes[type].bonus,gold})
      if(type==='city'&&towns>=cityLimit())offer.reason='文明 Lv.'+cityLevels[towns]+' 开放'
      return offer
    })
  }
  function found(type,at,zone='land'){
    if(!Object.hasOwn(zones,zone))return null
    const offer=foundOffers().find(o=>o.type===type)
    if(!offer||offer.reason)return null
    spend(offer)
    const taken=s.bases.map(b=>b.name),name=baseTypes[type].names.find(n=>!taken.includes(n))
    const b={id:s.serial++,type,name,at,zone}
    s.bases.push(b)
    if(s.epoch==null)dawn()
    return b
  }
  const linked=(a,b)=>s.rails.some(r=>r.a===a&&r.b===b||r.a===b&&r.b===a)
  const distance=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a.at[0]*b.at[0]+a.at[1]*b.at[1]+a.at[2]*b.at[2])))
  function railOffers(where){
    const from=base(where)
    return s.bases.filter(b=>b.id!==where&&!linked(where,b.id)).map(to=>{
      const span=distance(from,to)
      return priced({to:to.id,name:'通往'+to.name,bonus:'列车通行，每天 +'+idle.rail+' 金币',span,
        gold:Math.round((12000+span*32500)/100)*100,seconds:8},where)
    }).sort((a,b)=>a.span-b.span)
  }
  function connect(where,to){
    const offer=railOffers(where).find(o=>o.to===to)
    if(!offer||offer.reason)return null
    spend(offer)
    const r={id:s.serial++,a:where,b:to,done:false}
    s.rails.push(r);queue('rail',r.id,where,offer.seconds)
    return r
  }
  const officers=createOfficers(s,dayKey),greats=createGreats(s,topTown)
  if(unlimited)supplyPlaytest(s)
  const front=createFrontier(s,{officers,greats,topTown,edge,log,flat,level,refresh:()=>refresh(),fleet,dayKey,cities,beds,docks:()=>s.levels[PORT]?1:0,rails:openRails})
  // Voyages flown before the log was kept still count.
  if(!front.state.flights&&s.voyages.any)front.state.flights=1
  refresh();review();settleTasks();renew()
  return {unlimited,level,built,total,status,available,firepower,flown,share,open,route,chart,spare,sellOre,sailing,sail,depart,land,outlook,refusal,declare,conclude,abandon,battleDue,canGovern,state:s,tick,rates,
    food,larder,mood,reply,snapshot,unread:()=>s.mail.filter(l=>l.status==='open').length,
    operation,search,arms,progress,tasks,collect,collectable,takeFinished,hands,targets:()=>s.targets,
    beds,living,growth,forecast,govern,restore,beginWar,endWar,
    base,building,inside,fleet,buildOffers,build,upgradeOffer,upgrade,salvage,demolish,
    townLevel,topTown,edge,plots,full,greats,glory,preview,hints,mergeable,merge:id=>mergeable(id).length>0&&merge(building(id))&&(review(),true),move,moveCost,takeNews,
    front,officers,log,points,fullHolds,shipment,freightOffer,dispatch,shipOffers,launch,cities,cityLimit,climb,foundOffers,found,railOffers,connect}
}
