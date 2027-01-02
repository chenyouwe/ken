// Officers are tactical records. Recruiting one never skips a story encounter.
// The order is also the order of the original 3 by 3 portrait atlas.
export const posts={helm:'领航',command:'战术',supply:'后勤'}
export const MAX_RANK=5, ELITE=5, LEGEND=15, EXCHANGE=8, DAILY_SIGNALS=3
export const roster=[
  {id:'lan',name:'岚',title:'调度副官',post:'helm',grade:'R',stat:'magnet',base:40,step:8,describe:n=>'物资吸附范围 +'+n+'%',quote:'听见信标了吗？那是回家的方向。'},
  {id:'zhou',name:'老周',title:'总工程师',post:'supply',grade:'R',stat:'build',base:6,step:1,describe:n=>'建筑建造和升级费用 −'+n+'%',quote:'同一块合金，换个切法就能多出一片翼。'},
  {id:'ilo',name:'伊洛',title:'科学官',post:'helm',grade:'SSR',stat:'survey',base:30,step:5,describe:n=>'伴飞记录耗时 −'+n+'%，带回至少 3 份矿物时额外获得 1 份',quote:'它们在唱歌。让引擎再安静一点。'},
  {id:'luo',name:'罗岩',title:'断环斥候',post:'command',grade:'SR',stat:'fire',base:10,step:2,describe:n=>'主舰武器伤害 +'+n+'%',quote:'先看对方的尾焰，你会知道他下一步往哪飞。'},
  {id:'qi',name:'祁衡',title:'断环舰队司令',post:'command',grade:'SSR',stat:'shield',base:18,step:4,describe:n=>'主舰护盾上限 +'+n+'，未改装也能恢复护盾',quote:'把灯留给返航的人。'},
  {id:'sera',name:'塞拉',title:'商路总督',post:'supply',grade:'SR',stat:'income',base:20,step:5,describe:n=>'母星金币与能源产量 +'+n+'%，离线生效',quote:'最远的一条商路，尽头也得有个家。'},
  {id:'aster',name:'星枢',title:'星网核心',post:'supply',grade:'SSR',stat:'science',base:15,step:3,describe:n=>'新研究耗时和能源费用 −'+n+'%',quote:'第七百一十三次模拟，找到了新的解。'},
  {id:'nina',name:'妮娜',title:'试飞队长',post:'helm',grade:'SR',stat:'drive',base:10,step:2,describe:n=>'常规航速和转向速度 +'+n+'%',quote:'弯道还有一半，先别急着收推力。'},
  {id:'karim',name:'卡里姆',title:'装甲主任',post:'command',grade:'R',stat:'armor',base:10,step:2,describe:n=>'护盾耗尽后，船体受到的伤害 −'+n+'%',quote:'让他们先开火。我知道装甲能扛住多少。'}
]
export const officer=id=>roster.find(o=>o.id===id)
export const value=(o,rank)=>rank?o.base+o.step*(rank-1):0
export const ability=(o,rank=1)=>o.describe(value(o,rank))
const pools=Object.fromEntries(['R','SR','SSR'].map(g=>[g,roster.filter(x=>x.grade===g)]))
const count=(n,max=1e6)=>Number.isSafeInteger(n)?Math.max(0,Math.min(n,max)):0

// A flight keeps a snapshot so a later personnel change cannot affect it.
// Training uses the same rules with a guest profile instead of a save.
export function staffShip(kit,command,bonus){
  const drive=1+bonus('drive')/100
  return {...kit,command,
    guard:kit.guard+bonus('shield'),
    power:kit.power*(1+bonus('fire')/100),
    tough:kit.tough/(1-bonus('armor')/100),
    speed:kit.speed*drive,turn:kit.turn*drive,
    pickup:1+bonus('magnet')/100,watch:1-bonus('survey')/100}
}

export function createOfficers(s,dayKey){
  // Older players receive the same signing bonus and all their chapter tickets.
  const old=s.officers??{tickets:5+count(s.front?.chapter,30)}
  const r=s.officers={
    tickets:count(old.tickets),medals:count(old.medals),draws:count(old.draws),
    elite:count(old.elite,ELITE-1),legend:count(old.legend,LEGEND-1),
    ranks:{},seats:{},day:old.day,signals:count(old.signals,DAILY_SIGNALS)
  }
  for(const o of roster){
    const n=count(old.ranks?.[o.id],MAX_RANK)
    if(n)r.ranks[o.id]=n
    if(n&&old.seats?.[o.post]===o.id)r.seats[o.post]=o.id
  }
  const rank=id=>r.ranks[id]??0
  const assigned=o=>r.seats[o.post]===o.id
  const bonus=key=>{
    const o=roster.find(o=>o.stat===key)
    return o&&assigned(o)?value(o,rank(o.id)):0
  }
  function join(o){
    if(rank(o.id)){r.medals++;return {id:o.id,repeat:true}}
    r.ranks[o.id]=1
    const seated=!r.seats[o.post]
    if(seated)r.seats[o.post]=o.id
    return {id:o.id,seated,repeat:false}
  }
  function draw(n=1,random=Math.random){
    if(!s.bases.length||![1,5].includes(n)||r.tickets<n)return []
    const results=[]
    for(let i=0;i<n;i++){
      // The 5th draw upgrades a would-be R to SR. SSR has its own counter.
      const roll=random(),grade=r.legend===LEGEND-1||roll<.06?'SSR':r.elite===ELITE-1||roll<.33?'SR':'R'
      const pool=pools[grade]
      const o=pool[Math.floor(random()*pool.length)]
      r.legend=grade==='SSR'?0:r.legend+1
      r.elite=grade==='R'?r.elite+1:0
      r.draws++;r.tickets--
      results.push(join(o))
    }
    return results
  }
  function assign(id){
    const o=officer(id)
    if(!o||!rank(id))return false
    r.seats[o.post]=id
    return true
  }
  function promote(id){
    const n=rank(id)
    if(!officer(id)||!n||n>=MAX_RANK||r.medals<n)return false
    r.medals-=n;r.ranks[id]++
    return true
  }
  function exchange(id){
    const o=officer(id)
    if(!s.bases.length||!o||rank(id)||r.medals<EXCHANGE)return false
    r.medals-=EXCHANGE
    return join(o)
  }
  const ticketsLeft=()=>DAILY_SIGNALS-(dayKey()===r.day?r.signals:0)
  function signal(){
    if(!ticketsLeft())return false
    if(r.day!==dayKey()){r.day=dayKey();r.signals=0}
    r.signals++;r.tickets++
    return true
  }
  return {state:r,rank,assigned,bonus,draw,assign,promote,exchange,signal,ticketsLeft}
}
