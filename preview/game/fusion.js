// Landmarks. Buildings of a city are worth what they stand next to, and three
// connected buildings that match a recipe fuse into one landmark, which frees
// two plots. Only rules live here; colony.js owns the city, nothing draws.
import {fits} from './layout.js'
const POWER=0,HOME=1,WORKS=2,DOME=3,TOWER=5,FARM=8
export const GARDEN=20,MARKET=21,ESTATE=22,VALLEY=23,FUSION=24,SKYPORT=25,ACADEMY=26,HEART=27
// Prosperity of a plain building per level.
const plain={[HOME]:6,[POWER]:5,[DOME]:6,[FARM]:7,[WORKS]:12,[TOWER]:16,7:4,9:2}
// gives is per level and per game day where that applies. A landmark also
// keeps everything its parts provided. A secret recipe shows once built.
export const landmarks={
  [GARDEN]:{name:'空中花园',base:46,parts:[HOME,HOME,DOME],text:'人口上限 +60，民心 +1',gives:{beds:60,mood:1}},
  [MARKET]:{name:'霓虹夜市',base:40,parts:[HOME,HOME,POWER],secret:true,text:'每天 +30 金币，人口上限 +20',gives:{gold:30,beds:20}},
  [VALLEY]:{name:'垂直农谷',base:58,parts:[FARM,FARM,DOME],text:'每天 +120 食物',gives:{food:120}},
  [ESTATE]:{name:'自动化工业区',base:78,parts:[WORKS,WORKS,POWER],text:'每天 +40 金币，40 个岗位',gives:{gold:40,jobs:40}},
  [FUSION]:{name:'聚变核心',base:110,parts:[POWER,POWER,TOWER],text:'每天 +150 能源',gives:{power:150}},
  [SKYPORT]:{name:'云端空港',base:120,parts:[TOWER,WORKS,HOME],secret:true,text:'每天 +60 金币，40 个岗位',gives:{gold:60,jobs:40}},
  [ACADEMY]:{name:'星辉学府',base:88,parts:[TOWER,DOME,FARM],secret:true,text:'公共服务多覆盖 160 人，民心 +1',gives:{service:160,mood:1}},
  [HEART]:{name:'曙光之心',base:420,parts:[GARDEN,ESTATE,FUSION],text:'人口上限 +300，每天 +100 金币、+300 能源',gives:{beds:300,gold:100,power:300,mood:2}}
}
export const isLandmark=k=>k>=20
const pairs={}
const pair=(a,b,n)=>{pairs[a*100+b]=pairs[b*100+a]=n}
pair(HOME,HOME,3);pair(HOME,DOME,8);pair(HOME,POWER,2);pair(HOME,FARM,5);pair(HOME,WORKS,-6);pair(HOME,TOWER,6)
pair(WORKS,POWER,9);pair(WORKS,WORKS,4);pair(WORKS,FARM,-5);pair(WORKS,DOME,-3);pair(FARM,DOME,7);pair(FARM,FARM,2);pair(TOWER,POWER,9);pair(TOWER,DOME,4);pair(TOWER,WORKS,5)
const aura={[GARDEN]:k=>k===HOME?10:0,[MARKET]:()=>6,[VALLEY]:k=>k===HOME||k===FARM?10:0,[ESTATE]:k=>k===WORKS?12:k===POWER?6:k===HOME?-6:0,
  [FUSION]:()=>14,[SKYPORT]:k=>isLandmark(k)?24:0,[ACADEMY]:k=>k===HOME||isLandmark(k)?16:0,[HEART]:()=>30}
export const bond=(a,b)=>(pairs[a*100+b]??0)+(aura[a]?.(b)??0)+(aura[b]?.(a)??0)
// Every city climbs these steps and never falls back. Its level is the step
// plus one. plots caps the standing buildings, edge is the radius in cells.
export const cityTiers=[{name:'前哨',need:0,beds:0,gold:0,plots:13,edge:9.9},{name:'城镇',need:140,beds:40,gold:20,plots:17,edge:11},{name:'都市',need:420,beds:120,gold:60,plots:21,edge:12.3},{name:'星际都会',need:900,beds:250,gold:150,plots:25,edge:13.6},{name:'环球都会',need:1600,beds:400,gold:260,plots:30,edge:14.6}]

// Plots are free, so neighbours need not line up exactly: side by side with
// at most one cell of road between them and most of the front shared.
export function beside(a,b){
  const dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y)
  return Math.max(dx,dy)>=4&&Math.max(dx,dy)<=5&&Math.min(dx,dy)<=2
}
export const around=(b,list)=>list.filter(o=>o.id!==b.id&&beside(o,b))
// Second and later copies of a landmark count for less.
export const share=(b,list)=>isLandmark(b.kind)?.6**list.filter(o=>o.kind===b.kind&&o.id<b.id).length:1
const basis=(b,list)=>Math.round((landmarks[b.kind]?.base??plain[b.kind]??0)*Math.max(1,b.level)*share(b,list))
export const worth=(b,list)=>basis(b,list)+around(b,list).reduce((n,o)=>n+bond(b.kind,o.kind),0)
export const total=list=>list.reduce((n,b)=>n+basis(b,list)+around(b,list).reduce((m,o)=>m+(o.id>b.id?bond(b.kind,o.kind):0),0),0)

function groups(list,b){
  const near=around(b,list),out=[],seen=new Set()
  for(const p of near)for(const q of [...near,...around(p,list)]){
    if(q.id===p.id||q.id===b.id)continue
    const key=Math.min(p.id,q.id)+','+Math.max(p.id,q.id);if(!seen.has(key)){seen.add(key);out.push([p,q])}
  }
  return out
}
const recipes=new Map(Object.entries(landmarks).map(([k,m])=>[[...m.parts].sort((a,b)=>a-b).join(),+k]))
function match(list,b){
  let best=null,now=null
  for(const used of groups(list,b)){
    const kind=recipes.get([b.kind,...used.map(o=>o.kind)].sort((x,y)=>x-y).join())
    if(!kind)continue
    // Parts that are worth more apart stay apart.
    now??=total(list)
    const made={...b,kind,level:Math.min(...[b,...used].map(o=>Math.max(1,o.level)))},next=[...list.filter(o=>o.id!==b.id&&!used.includes(o)),made],score=total(next)
    if(score>=now&&(!best||score>best.score))best={kind,used,made,next,score}
  }
  return best
}
// What stands once b is among the others, with every fusion it sets off.
export function settle(others,b){
  const chain=[];let list=[...others,b],it=b
  for(let m;m=match(list,it);){list=m.next;it=m.made;chain.push({kind:m.kind,level:it.level,used:m.used})}
  return {list,chain}
}
// Free spots where one more building completes a landmark, best first.
export function goldenSpots(list,kinds,edge){
  const found=[]
  if(list.length<2||!kinds.length)return found
  const far=Math.floor(edge??9)
  for(let x=-far;x<=far;x++)for(let y=-far;y<=far;y++){
    const near=list.filter(o=>beside(o,{x,y}))
    if(!near.length||!fits(list,x,y,edge))continue
    let best=null
    const straight=near.filter(o=>o.x===x||o.y===y).length*.1
    for(const kind of kinds){
      const r=settle(list,{id:Infinity,kind,x,y,level:1});if(!r.chain.length)continue
      const top=r.chain.at(-1).kind,score=total(r.list)+straight
      if(!best||score>best.score)best={x,y,kind,top,score}
    }
    if(best)found.push(best)
  }
  const out=[]
  for(const s of found.sort((a,b)=>b.score-a.score))if(out.length<6&&out.every(o=>Math.abs(o.x-s.x)>=4||Math.abs(o.y-s.y)>=4))out.push(s)
  return out
}
// In a battle a landmark fights as the strongest thing it was made from.
export const soldier=b=>b.parts?{...b,kind:b.parts.some(p=>p.kind===TOWER)?TOWER:b.parts[0].kind,look:b.kind}:b
