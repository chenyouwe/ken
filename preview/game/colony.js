// Each site defines its location, prerequisites and permanent per-level bonus.
export const sites = [
  {name:'聚光电站',x:0,z:0,needs:[],bonus:'每秒 +3 能源',cost:[60,0]},
  {name:'栖居舱群',x:-4,z:0,needs:[0],bonus:'接纳 40 名移民，税收 +1/秒',cost:[80,30]},
  {name:'精炼工厂',x:4,z:0,needs:[0],bonus:'每秒 +4 金币',cost:[90,40]},
  {name:'生态穹顶',x:-4,z:-4,needs:[1],bonus:'绿化街区，人口 +30',cost:[130,65]},
  {name:'星港船台',x:4,z:-4,needs:[2],bonus:'开通货运，金币 +3/秒',cost:[160,80]},
  {name:'星网高塔',x:0,z:-4,needs:[3,4],bonus:'发电 +4/秒，开启轨道工程',cost:[215,110]},
  {name:'轨道升降机',x:0,z:4,needs:[5],bonus:'点亮轨道环，解锁船坞',cost:[260,145]}
]
export const storageKey='lux.outpost.v1'
export function createColony(save,now=Date.now()){
  const s=save??{won:false,gold:300,power:100,levels:sites.map(()=>0),jobs:[],last:now}
  const rates=()=>[1+s.levels[1]+4*s.levels[2]+3*s.levels[4],1+3*s.levels[0]+4*s.levels[5]]
  function tick(time){
    if(time<s.last)return
    let from=Math.max(s.last,time-86400000)
    function produce(until){
      const dt=Math.max(0,until-from)/1000
      const [a,b]=rates()
      s.gold+=dt*a;s.power+=dt*b
      from=Math.max(from,until)
    }
    const completed=[]
    s.jobs.sort((a,b)=>a.end-b.end)
    while(s.jobs.length&&s.jobs[0].end<=time){
      const job=s.jobs.shift()
      produce(job.end)
      s.levels[job.id]++
      completed.push(job.id)
    }
    produce(time)
    s.last=time
    return completed
  }
  const level=()=>1+s.levels.filter(Boolean).length
  const battleDue=()=>level()>=6&&!s.won
  function project(id){
    const site=sites[id],lv=s.levels[id],job=s.jobs.find(j=>j.id===id)
    const [gold,power]=site.cost.map(cost=>cost*(1+lv*2))
    const need=site.needs.find(i=>!s.levels[i])
    const reason=battleDue()?'先完成防卫战':job?'施工中':lv>=3?'已满级':need!=null?'先建'+sites[need].name:
      s.jobs.length>=2?'两队施工中':s.gold<gold?'金币不足':s.power<power?'能源不足':''
    return {gold,power,job,reason,lv,seconds:6+id*2+lv*8}
  }
  function start(id){
    const p=project(id)
    if(p.reason)return false
    s.gold-=p.gold;s.power-=p.power
    s.jobs.push({id,start:s.last,end:s.last+p.seconds*1000})
    return true
  }
  function recommend(){
    return sites.map((_,i)=>i).filter(i=>!project(i).job&&s.levels[i]<3)
      .sort((a,b)=>s.levels[a]-s.levels[b]).find(i=>sites[i].needs.every(j=>s.levels[j]))??s.jobs[0]?.id??0
  }
  return {level,battleDue,state:s,start,tick,project,rates,recommend}
}
