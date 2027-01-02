// An assault on a base, in city blocks. The same rules serve an attack on a
// rival, a drill at home, and a rival's strike that nobody watches.
// Nothing here draws, and the same orders always give the same result.
import {TURRET,TOWER} from './invasion.js'
import {EDGE} from './layout.js'
// RING is where craft arrive around a base of ordinary size.
export const LIMIT=100,RING=EDGE+2.2
export const units={
  fighter:{name:'突击机',cost:1,level:9,hp:70,dps:15,speed:3.4,range:2.2,text:'快而便宜，攻击最近的建筑'},
  guard:{name:'盾卫艇',cost:4,level:9,hp:640,dps:9,speed:2.3,range:1.8,taunt:true,text:'吸引附近炮塔的火力'},
  bomber:{name:'轰炸舰',cost:4,level:9,hp:190,dps:52,speed:1.9,range:1.6,hunts:true,text:'专找炮塔和高塔'},
  medic:{name:'维修艇',cost:3,level:12,hp:130,heal:34,speed:2.6,range:3.2,text:'跟随并修理友军'},
  lancer:{name:'光矛舰',cost:6,level:18,hp:170,dps:60,speed:1.5,range:6.2,text:'从远处射击最近的建筑'}
}
export const supports={
  strike:{name:'轨道打击',level:9,radius:2.6,delay:1,damage:420,text:'一秒后命中，伤害范围内的建筑'},
  jam:{name:'电磁干扰',level:14,radius:4,time:6,text:'范围内的炮塔停火六秒'}
}
export const defences={
  [TURRET]:{range:[6.4,7.2,8],dps:[28,48,76]},
  [TOWER]:{range:[5.4,6,6.6],dps:[11,19,30],splash:1.6}
}
const body={0:442,1:408,2:510,3:578,4:714,5:748,6:714,7:884,8:340,9:510},grow=[1,1.75,2.9],HEART=2.1
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
// The heart is the building that decides the first star.
export function heartOf(buildings){
  const rank=b=>(b.kind===TOWER?20:0)+b.level*5-Math.hypot(b.x,b.y)*.1
  return buildings.filter(b=>b.level&&b.kind!==TURRET).sort((a,b)=>rank(b)-rank(a))[0]
}
export function createSiege({buildings,force,walls=1,might=1,support={strike:1,jam:0},edge=EDGE}){
  const heart=heartOf(buildings)?.id
  const targets=buildings.filter(b=>b.level).map(b=>{
    const hp=Math.round(body[b.kind]*grow[b.level-1]*walls*(b.id===heart?HEART:1))
    return {id:b.id,look:b.look,kind:b.kind,level:b.level,x:b.x,y:b.y,hp,max:hp,heart:b.id===heart,off:0,aim:0}
  })
  return {ring:edge+2.2,targets,left:{...force},units:[],support:{...support},drops:[],shots:[],events:[],time:0,serial:1,walls,might,stars:0,share:0,started:false,result:null}
}
// Any point picks a bearing: craft always arrive from the rim.
export function landing(x,y,ring=RING){const d=Math.hypot(x,y)||1;return {x:x/d*ring,y:y/d*ring}}
export function deploy(g,type,x,y){
  if(g.result||!g.left[type])return false
  const at=landing(x,y,g.ring),n=g.serial++,u=units[type]
  g.left[type]--;g.started=true
  g.units.push({id:n,type,x:at.x+Math.cos(n*2.4)*.7,y:at.y+Math.sin(n*2.4)*.7,hp:u.hp*g.might,max:u.hp*g.might,turn:Math.atan2(-at.y,-at.x),goal:0,phase:n*1.7})
  return true
}
export function call(g,kind,x,y){
  if(g.result||!g.support[kind]||!g.started)return false
  g.support[kind]--
  if(kind==='jam'){for(const b of g.targets)if(gap(b,{x,y})<supports.jam.radius)b.off=g.time+supports.jam.time;g.events.push({type:'jam',x,y})}
  else g.drops.push({x,y,at:g.time+supports.strike.delay})
  return true
}
const waiting=g=>Object.values(g.left).some(Boolean)
export function stepSiege(g,dt){
  g.events=g.events.filter(e=>e.kept);g.shots=[]
  if(g.result||!g.started)return g
  g.time+=dt
  const live=()=>g.targets.filter(b=>b.hp>0)
  const fell=b=>{b.hp=0;g.events.push({type:'fall',x:b.x,y:b.y,id:b.id,heart:b.heart})}
  for(const d of g.drops)if(!d.done&&g.time>=d.at){
    d.done=true;g.events.push({type:'strike',x:d.x,y:d.y})
    for(const b of live())if(gap(b,d)<supports.strike.radius){b.hp-=supports.strike.damage*g.might;if(b.hp<=0)fell(b)}
  }
  g.drops=g.drops.filter(d=>!d.done)
  for(const u of g.units){
    const kind=units[u.type],left=live();if(!left.length)break
    let goal
    if(kind.heal){
      // Stay close to the most damaged friend, or to the sturdiest one.
      const mates=g.units.filter(o=>o!==u&&!units[o.type].heal)
      goal=mates.sort((a,b)=>a.hp/a.max-b.hp/b.max||b.max-a.max)[0]
      if(!goal)goal=left.sort((a,b)=>gap(a,u)-gap(b,u))[0]
      else for(const m of mates)if(m.hp<m.max&&gap(m,u)<kind.range){m.hp=Math.min(m.max,m.hp+kind.heal*g.might*dt);g.shots.push({from:u,to:m,mend:true});break}
    }else{
      goal=left.find(b=>b.id===u.goal)
      if(!goal){
        const guns=(kind.hunts||kind.taunt)?left.filter(b=>defences[b.kind]):[]
        goal=(guns.length?guns:left).sort((a,b)=>gap(a,u)-gap(b,u))[0];u.goal=goal.id
      }
    }
    const d=gap(goal,u),reach=kind.range+(goal.kind===undefined?0:1)
    if(d>reach*.92){u.turn=Math.atan2(goal.y-u.y,goal.x-u.x);const go=Math.min(d-reach*.9,kind.speed*dt);u.x+=Math.cos(u.turn)*go;u.y+=Math.sin(u.turn)*go}
    else if(kind.dps&&d<=reach){
      goal.hp-=kind.dps*g.might*dt;g.shots.push({from:u,to:goal})
      if(goal.hp<=0)fell(goal)
    }
  }
  for(const b of live()){
    const gun=defences[b.kind];if(!gun||b.off>g.time)continue
    const near=g.units.filter(u=>gap(u,b)<=gun.range[b.level-1]);if(!near.length)continue
    const rank=u=>(units[u.type].taunt?-6:0)+gap(u,b),mark=near.sort((p,q)=>rank(p)-rank(q))[0]
    b.aim=Math.atan2(mark.y-b.y,mark.x-b.x);g.shots.push({from:b,to:mark,foe:true})
    for(const u of gun.splash?near.filter(u=>gap(u,mark)<gun.splash):[mark])u.hp-=gun.dps[b.level-1]*g.walls*dt
  }
  for(const u of g.units)if(u.hp<=0)g.events.push({type:'lost',x:u.x,y:u.y,id:u.id})
  g.units=g.units.filter(u=>u.hp>0)
  const down=g.targets.filter(b=>b.hp<=0)
  g.share=down.length/g.targets.length
  g.stars=Number(down.some(b=>b.heart))+Number(g.share>=.5)+Number(g.share>=1)
  if(g.share>=1||g.time>=LIMIT||!g.units.length&&!waiting(g)&&!g.drops.length)g.result=g.stars?'win':'loss'
  return g
}
export function retreat(g){if(!g.result)g.result=g.stars?'win':'loss';return g}
// A plain plan any force can follow: shields first, then hitters, then the rest.
export function autopilot(g,bearing=0){
  const at=a=>[Math.cos(a)*20,Math.sin(a)*20],order=[['guard',.2],['bomber',1.6],['lancer',2],['medic',2.2],['fighter',5]]
  for(const [type,when] of order)if(g.left[type]&&(g.time>=when||type==='guard'||!g.left.guard&&!g.started)){
    const n=g.left[type];for(let i=0;i<n;i++)deploy(g,type,...at(bearing+(i-(n-1)/2)*.09))
  }
  if(!g.started)for(const type in g.left)if(g.left[type])deploy(g,type,...at(bearing))
  if(g.support.strike&&g.time>3){
    const guns=g.targets.filter(b=>b.hp>0&&defences[b.kind]),best=guns.sort((a,b)=>near(g,b)-near(g,a))[0]
    if(best)call(g,'strike',best.x,best.y)
  }
  if(g.support.jam&&g.time>6){const b=g.targets.find(b=>b.hp>0&&b.kind===TURRET);if(b)call(g,'jam',b.x,b.y)}
}
const near=(g,b)=>g.units.reduce((n,u)=>n+(gap(u,b)<8?1:0),0)
export function resolve(options,bearing=0){
  const g=createSiege(options)
  while(!g.result&&g.time<LIMIT+5){autopilot(g,bearing);stepSiege(g,.1);if(!g.started)break}
  return g
}
