// Opponents. In this offline version they are generated from a seed; a server
// can later hand over real players in the same shape.
import {TURRET,TOWER} from './invasion.js'
import {hash} from './layout.js'
import {units} from './siege.js'
export const SIEGE=9,SPITE=15,FULLSIEGES=3
const people=['沈砚','顾北辰','林栖','陆鸣','苏黎','程野','白榆','江迟','叶澜','秦朔','唐糖','季遥','温故','韩川','许愿','周牧云','贺兰','罗盘','安歌','方舟','南乔','墨离','晏清','云深'],
  towns=['星落港','北境','长风城','望海','青岚','铁幕','流光','静默之地','金穗','雪线','白塔','黎明角','蜃楼','孤屿','深蓝','旧城']
const roll=(seed,k)=>hash(seed%997,seed%89,k)
// Craft grow with their owner, on both sides.
export const might=level=>1+.05*Math.max(0,level-SIEGE)
export const siegeLoot=l=>Math.round(9000*1.16**(l-9)/100)*100
// Where a base of this level puts its buildings, and how strong they are.
// Thirteen plots fill a base. Guns take the inner ones more often.
const plots=[[4,0],[-4,0],[0,4],[0,-4],[4,4],[-4,4],[4,-4],[-4,-4],[8,0],[-8,0],[0,8],[0,-8]]
export function layoutFor(level,seed,fortress=0){
  const total=Math.min(13,5+Math.floor(level*.3)+fortress),guns=Math.min(5,1+Math.floor(level/6)+Math.floor(fortress/2)),list=[]
  const grade=k=>Math.max(1,Math.min(3,Math.floor(.35+level/13+roll(seed,k)*.85+fortress*.1)))
  const plan=[TOWER,...Array(guns).fill(TURRET),3,1,2,0,8,1,TOWER,2,0,1,2].slice(0,total)
  const order=plots.map((p,k)=>[p,roll(seed,k+60)+(k>7?.55:0)]).sort((a,b)=>a[1]-b[1]).map(x=>x[0])
  plan.forEach((kind,k)=>{const [x,y]=k?order[k-1]:[0,0];list.push({id:k+1,kind,level:grade(k+40),x,y})})
  return list
}
export function createRival(level,seed){
  const l=Math.max(SIEGE,level)
  return {id:'r'+seed,seed,level:l,name:people[Math.floor(roll(seed,3)*people.length)],town:towns[Math.floor(roll(seed,4)*towns.length)],
    buildings:layoutFor(l,seed),walls:1+.02*Math.max(0,l-9)+.035*Math.max(0,l-19),loot:siegeLoot(l)}
}
// How much an attacker of this level brings, for strikes on the player.
export function rivalForce(level,capacity){
  const force={},mix=[['guard',.3],['bomber',.3],['medic',.12],['lancer',.18],['fighter',1]]
  let room=capacity
  for(const [type,part] of mix)if(units[type].level<=level){const n=Math.floor((type==='fighter'?room:capacity*part)/units[type].cost);force[type]=n;room-=n*units[type].cost}
  return force
}
// Story strongholds: fixed layouts, heavier than an ordinary rival.
export const strongholds={
  harbor:{name:'雾港要塞',level:14,seed:4111,fortress:1,walls:1.1,text:'断环舰队设在雾带里的补给要塞。'},
  haven:{name:'断环母港',level:23,seed:7203,fortress:3,walls:1.6,text:'断环舰队六十年来的家。'}
}
export function stronghold(id){
  const x=strongholds[id]
  return {id,story:true,name:x.name,town:'断环舰队',text:x.text,level:x.level,buildings:layoutFor(x.level,x.seed,x.fortress),walls:x.walls,loot:0}
}
// ---- Ship duels.
export const DUEL=7,FULLDUELS=5
export const ranks=['新锐','巡游','猎手','锋刃','先锋','精英','统领','元帅','传奇','逐光']
export const duelLoot=r=>Math.round(3000*1.42**r/100)*100
// One enemy ship. skill runs from 0 to 1: aim, pace and use of skills.
export const ace=(name,r,{hull='scout',size=1,skill}={})=>({name,hull,hp:Math.round(700*1.31**r*size),guard:Math.round(150*1.31**r*size),harm:9.5*1.125**r*(size>1?1.15:1),skill:skill??Math.min(1,.25+r*.08)})
export function challengers(rank,seed){
  return [['稳妥',-.6,1],['相当',.2,1],['强敌',1.1,2]].map(([tag,edge,stars],i)=>{
    const r=Math.max(0,rank+edge),k=seed+i*37,name=people[Math.floor(roll(k,3)*people.length)],pair=i===2&&rank>=3
    return {id:'d'+k,tag,stars,name,ships:pair?[ace(name,r-.8,{hull:'cruiser'}),ace(name+'·僚机',r-2.6)]:[ace(name,r,{hull:rank>=2&&i?'cruiser':'scout'})],loot:Math.round(duelLoot(rank)*(i===2?1.6:i?1:.7)/100)*100,arena:['belt','frost','ember','void'][Math.floor(roll(k,7)*Math.min(4,1+rank/2))]}
  })
}
export const storyDuels={
  luoyan:{name:'断环斥候　罗岩',text:'涂装和我们一样，机动却完全是另一套路数。',arena:'belt',ships:[ace('罗岩',.1,{skill:.35})]},
  night:{name:'长夜先遣队',text:'一艘重巡带着两架护航，堵在航线正中。',arena:'frost',ships:[ace('长夜号',3.6,{hull:'cruiser',size:1.2}),ace('护航甲',1.2),ace('护航乙',1.2)]},
  qiheng:{name:'断环旗舰　守夜人号',text:'祁衡亲自驾驶的旗舰，两艘重巡护在两翼。',arena:'void',ships:[ace('祁衡',4.5,{hull:'flagship',size:1.45,skill:.85}),ace('左翼',1.8,{hull:'cruiser'}),ace('右翼',1.8,{hull:'cruiser'})]}
}
