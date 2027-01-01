import {soldier} from './fusion.js'
// Everything beyond the home world that a commander builds up: the story,
// research, the refit of the flagship, rivals and duels. It lives inside the
// colony and shares its purse. Nothing here draws.
import {chapters,chapterGold,RING} from './story.js'
import {techs,researchCost,routes,routeLevels,LAB,DEPTH} from './research.js'
import {systems,guns,refitCost,shipKit,REFIT,TOP} from './refit.js'
import {createSiege,units,supports,resolve,LIMIT} from './siege.js'
import {createRival,stronghold,strongholds,rivalForce,might,siegeLoot,challengers,storyDuels,duelLoot,ranks,SIEGE,SPITE,FULLSIEGES,DUEL,FULLDUELS} from './rivals.js'
import {sectors} from './sectors.js'
import {staffShip} from './officers.js'
export const MERIT={chapter:3,research:1,module:1,star:1,stars:30,rank:2,beast:1,sector:3}
const HOUR=3600000,STRIKE=20*HOUR,TOLL=3000
export function createFrontier(s,{officers,log,flat,level,refresh,fleet,dayKey,docks,rails,cities,beds}){
  const f=s.front??={chapter:0,heard:-1,choice:{},tech:{},lab:[],modules:{},gun:'pulse',routes:[],force:{},stars:0,sieges:0,faced:0,rank:0,mark:0,duels:0,done:{},bosses:{},ore:0,flights:0,ring:false,
    day:{key:null,sieges:0,duels:0},rivals:[],seed:1+(s.seed%9973),log:[],nextStrike:0}
  const today=()=>{const key=dayKey();if(f.day.key!==key)f.day={key,sieges:0,duels:0};return f.day}
  const sum=o=>Object.values(o).reduce((a,b)=>a+b,0)
  const has=id=>f.routes.includes(id)
  const tech=id=>f.tech[id]??0
  const earn=({gold=0,power=0,people=0,ore}={})=>{s.gold+=gold;s.power+=power;if(people)s.people=Math.max(s.people,Math.min(beds(),s.people+people));if(ore)s.ores[ore[0]]=(s.ores[ore[0]]??0)+ore[1]}
  // Merit adds to building levels on the way past Lv.8.
  const merit=()=>log.merit+MERIT.chapter*f.chapter+MERIT.research*sum(f.tech)+MERIT.module*sum(f.modules)+Math.min(MERIT.stars,f.stars)*MERIT.star+MERIT.rank*f.rank+MERIT.beast*Object.keys(s.codex).length+MERIT.sector*(s.charted-1)

  // ---- Story.
  const stats={built:()=>flat(s.buildings).filter(b=>b.level).length,spaceport:()=>Number(s.bases.some(b=>b.type==='port')),docks,classes:()=>Number(fleet(0)>0),flights:()=>f.flights,codex:()=>Object.keys(s.codex).length,ore:()=>f.ore,modules:()=>sum(f.modules),
    research:()=>sum(f.tech),wins:()=>s.wins,sieges:()=>f.sieges,stars:()=>f.stars,routes:()=>f.routes.length,charted:()=>s.charted,bosses:()=>Object.keys(f.bosses).length,people:()=>s.people,cities,cruisers:()=>fleet(2),
    carrier:()=>fleet(3),rank:()=>f.rank,rails,ring:()=>Number(f.ring)}
  const count=stat=>stat.startsWith('story:')?Number(!!f.done[stat.slice(6)]):stats[stat]()
  function chapter(){
    const c=chapters[f.chapter]
    if(!c)return null
    const goals=c.goals.map(([stat,goal,name])=>({stat,goal,name,have:Math.min(goal,count(stat))}))
    return {...c,index:f.chapter,open:level()>=c.level,goals,done:goals.every(g=>g.have>=g.goal),gold:chapterGold(f.chapter),lines:c.open}
  }
  // Closing a chapter pays once. pick is the choice, where there is one.
  function advance(pick=0){
    const c=chapter()
    if(!c?.open||!c.done)return null
    const extra=c.choice?.[pick]
    if(extra)f.choice[c.id]=pick
    earn({gold:c.gold});if(extra)earn(extra[2])
    f.chapter++;officers.state.tickets++;refresh()
    return {...c,extra}
  }

  // ---- Research.
  const lines=()=>has('mind')?2:1
  const labTime=ms=>ms*(has('mind')?.8:1)
  function project(id){
    const t=techs.find(x=>x.id===id),l=tech(id),busy=f.lab.find(j=>j.id===id)
    if(l>=DEPTH)return {...t,level:l,top:true,reason:'已完成'}
    const c=researchCost(t,l),discount=1-officers.bonus('science')/100
    const time=Math.round(labTime(c.time)*discount)
    c.power=Math.round(c.power*discount)
    return {...t,level:l,...c,time,busy,reason:busy?'研究中':level()<LAB?'文明 Lv.'+LAB+' 开放':f.lab.length>=lines()?'研究线占用中':s.gold<c.gold?'金币不足':s.power<c.power?'能源不足':''}
  }
  function study(id){
    const p=project(id)
    if(p.reason)return p.reason
    s.gold-=p.gold;s.power-=p.power;f.lab.push({id,start:s.last,end:s.last+p.time})
    return ''
  }
  function pickRoute(id){
    if(has(id)||!routes.some(r=>r.id===id)||f.routes.length>=routeLevels.filter(l=>l<=level()).length)return false
    f.routes.push(id);refresh()
    return true
  }
  const routeOpen=()=>f.routes.length<routeLevels.filter(l=>l<=level()).length

  // ---- Refit.
  function refit(id){
    const l=f.modules[id]??0,x=systems.find(x=>x.id===id)
    if(l>=TOP)return {...x,level:l,top:true,reason:'已满级'}
    const c=refitCost(l),have=s.ores[c.ore]??0
    return {...x,level:l,...c,have,oreName:sectors.find(o=>o.id===c.ore).ore.name,reason:!fleet(0)?'需要逐光号':level()<REFIT?'文明 Lv.'+REFIT+' 开放':have<c.count?'矿物不足':s.gold<c.gold?'金币不足':''}
  }
  function fit(id){
    const r=refit(id)
    if(r.reason)return r.reason
    s.gold-=r.gold;s.ores[r.ore]-=r.count;f.modules[id]=r.level+1;refresh()
    return ''
  }
  const gunOpen=g=>(f.modules.gun??0)>=g.level||g.level===1
  function arm(id){const g=guns.find(g=>g.id===id);if(!g||!gunOpen(g))return false;f.gun=id;return true}
  function kit(){
    const k=shipKit({modules:f.modules,gun:f.gun,level:level(),tech:f.tech})
    return staffShip(k,officers.state.seats.command,officers.bonus)
  }
  // Cruisers fly beside the flagship. After the war at home Luo Yan joins too.
  const mates=power=>[...Array.from({length:fleet(2)},(_,i)=>({name:'磐石 '+(i+1),hull:'cruiser',hp:180+14*level(),power:power*.5})),
    ...(f.chapter>16?[{name:'罗岩',hull:'scout',hp:130+10*level(),power:power*.4}]:[])]

  // ---- Assaults.
  const capacity=()=>10+Math.floor(level()/3)+4*fleet(2)+8*fleet(3)+2*tech('troops')+(has('steel')?4:0)
  const load=force=>Object.entries(force).reduce((n,[k,v])=>n+units[k].cost*v,0)
  const known=id=>units[id].level<=level()
  // The saved squadron, cut to what is allowed, or a sensible first one.
  function squadron(){
    const out={};let room=capacity()
    for(const k in units)if(known(k)&&f.force[k]){const n=Math.min(f.force[k],Math.floor(room/units[k].cost));if(n){out[k]=n;room-=n*units[k].cost}}
    return Object.keys(out).length?out:Object.fromEntries(Object.entries(rivalForce(level(),capacity())).filter(e=>e[1]))
  }
  function muster(force){if(load(force)>capacity())return false;f.force={...force};return true}
  const support=()=>({strike:1+Number(level()>=12)+Number(level()>=20)+Number(has('quantum')),jam:Number(level()>=supports.jam.level)+Number(level()>=26)})
  const deal=i=>createRival(level()+[-2,0,2][i],f.seed*7+f.faced++*13+i)
  function rivals(){while(f.rivals.length<3)f.rivals.push(deal(f.rivals.length));return f.rivals}
  function reroll(){f.rivals=[];return rivals()}
  const siegeCost=()=>Math.round(300*1.14**Math.max(0,level()-9)/10)*10
  const target=id=>strongholds[id]?stronghold(id):[...rivals(),...f.log.filter(l=>l.back).map(l=>l.from)].find(r=>r.id===id)
  const siegeBar=id=>level()<SIEGE?'文明 Lv.'+SIEGE+' 开放':!target(id)?'对手已离开':s.power<siegeCost()?'能源不足':''
  const siegeShare=()=>today().sieges<FULLSIEGES?1:.25
  function besiege(id){
    const no=siegeBar(id),r=target(id)
    if(no)return no
    s.power-=siegeCost();f.nextStrike||=s.last+STRIKE
    return createSiege({buildings:r.buildings,walls:r.walls,force:squadron(),might:might(level()),support:support()})
  }
  function settleSiege(id,g){
    const r=target(id);if(!r)return null
    const story=!!r.story,first=story&&!f.done[id],win=g.stars>0
    let gold=0
    if(win&&!story){gold=Math.round(r.loot*(.4+.6*g.share)*siegeShare());today().sieges++;f.stars+=g.stars;f.sieges++;s.tally.siege=(s.tally.siege??0)+1}
    // A stronghold falls with its command tower.
    if(win&&first){f.done[id]=g.stars;f.sieges++;gold=Math.round(siegeLoot(r.level)*3)}
    earn({gold})
    if(win&&!story){
      const i=f.rivals.findIndex(x=>x.id===id);if(i>=0)f.rivals[i]=deal(i)
      for(const l of f.log)if(l.back&&l.from.id===id){l.back=false;l.settled=true}
    }
    refresh()
    return {rival:r,stars:g.stars,share:g.share,gold,win,first}
  }
  // The home city as a target, for drills and for rivals who come unseen.
  const home=()=>s.bases[0]?s.buildings.filter(b=>b.base===s.bases[0].id&&b.level).map(soldier).map(({id,kind,level,x,y,look})=>({id,kind,level,x,y,look})):[]
  const wallsNow=()=>1+.02*Math.max(0,level()-SIEGE)+.06*tech('walls')
  const drill=()=>createSiege({buildings:home(),walls:wallsNow(),force:rivalForce(Math.max(SIEGE,level()),9+Math.floor(level()*.9)),might:might(level()),support:{strike:1,jam:0}})
  // Only those who attack others are ever struck back, at most once in
  // twenty hours. A lost defence costs a little energy and nothing else.
  function strike(time){
    if(level()<SPITE||!f.sieges||!f.nextStrike||time<f.nextStrike||home().length<3)return
    const n=f.faced++,from=createRival(level(),f.seed*11+n*17),g=resolve({buildings:home(),walls:wallsNow(),force:rivalForce(level(),8+Math.floor(level()*.8)),might:might(level()),support:{strike:1,jam:0}},n*1.9)
    const held=g.stars<2,toll=held?0:Math.min(TOLL,Math.floor(s.power*.05)),gold=held?Math.round(siegeLoot(level())*.3):0
    s.power-=toll;s.gold+=gold;f.nextStrike=time+STRIKE
    f.log.unshift({id:'l'+n,at:time,from,stars:g.stars,share:g.share,held,toll,gold,back:!held,fresh:true});f.log.length=Math.min(f.log.length,8)
  }

  // ---- Duels.
  const duelCost=()=>Math.round(80*1.12**Math.max(0,level()-7)/10)*10
  const duelists=()=>challengers(f.rank,f.seed*3+f.duels*5+f.rank)
  const duelBar=()=>!fleet(0)?'需要逐光号':level()<DUEL?'文明 Lv.'+DUEL+' 开放':s.power<duelCost()?'能源不足':''
  const duelOf=id=>storyDuels[id]?{id,story:true,...storyDuels[id],loot:0,stars:0}:duelists().find(d=>d.id===id)
  function challenge(id){
    const no=duelBar(),d=duelOf(id)
    if(no||!d)return no||'对手已离开'
    s.power-=duelCost()
    return d
  }
  function settleDuel(d,win){
    if(!win)return {win,gold:0,up:false}
    let gold=0,up=false
    if(d.story){if(!f.done[d.id]){f.done[d.id]=1;gold=duelLoot(f.rank)*4}}
    else{
      gold=Math.round(d.loot*(today().duels<FULLDUELS?1:.25));today().duels++;f.duels++;f.mark+=d.stars;s.tally.duel=(s.tally.duel??0)+1
      if(f.mark>=3&&f.rank<ranks.length-1){f.mark-=3;f.rank++;up=true}else f.mark=Math.min(f.mark,3)
    }
    earn({gold});refresh()
    return {win,gold,up}
  }

  // ---- The ring, and time passing.
  function ringNeeds(){const [id,n]=RING.ore;return {gold:RING.gold,power:RING.power,ore:n,oreName:sectors.find(x=>x.id===id).ore.name,have:s.ores[id]??0,ready:level()>=RING.level&&s.gold>=RING.gold&&s.power>=RING.power&&(s.ores[id]??0)>=n}}
  function closeRing(){
    const n=ringNeeds()
    if(f.ring||!n.ready||chapters[f.chapter]?.id!=='ring')return false
    s.gold-=RING.gold;s.power-=RING.power;s.ores[RING.ore[0]]-=RING.ore[1];f.ring=true
    return true
  }
  function learn(time){
    const out=[]
    for(const j of [...f.lab])if(j.end<=time){f.lab=f.lab.filter(x=>x!==j);f.tech[j.id]=tech(j.id)+1;out.push(techs.find(t=>t.id===j.id));}
    if(out.length)refresh()
    return out
  }
  function tick(time){
    const out=learn(time)
    strike(time)
    return out
  }
  function landed({ore=0,slain=[]}){f.ore+=ore;for(const k of slain)f.bosses[k]=(f.bosses[k]??0)+1}
  return {state:f,merit,count,chapter,advance,lines,project,study,pickRoute,routeOpen,refit,fit,gunOpen,arm,kit,mates,capacity,load,known,squadron,muster,support,rivals,reroll,siegeCost,siegeBar,siegeShare,besiege,settleSiege,home,drill,target,
    duelCost,duelists,duelBar,duelOf,challenge,settleDuel,ringNeeds,closeRing,tick,learn,landed,today,tech,has}
}
