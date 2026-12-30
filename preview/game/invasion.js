// Attacks on the home city, fought on the city map itself. Coordinates are
// city blocks, the same ones buildings stand on. Nothing here draws.
export const TURRET=9,TOWER=5,SHIELD=100
export const arms={
  [TURRET]:{range:[8,9.5,11],power:[11,19,31]},
  [TOWER]:{range:[7,8,9],power:[4,7,11]}
}
// hit is the shield lost when one gets through its attack run.
export const craft={
  scout:{name:'侦察机',hp:60,speed:3.2,hit:0},
  raider:{name:'突击机',hp:42,speed:2.3,hit:14},
  bomber:{name:'轰炸舰',hp:210,speed:1.25,hit:34},
  flagship:{name:'旗舰',hp:820,speed:.75,hit:100}
}
const ATTACK=6,EDGE=22,FOCUS=1.5
// Each group: type, count, first arrival, seconds apart, bearing in degrees.
export const raids={
  scout:[['scout',1,0,0,200]],
  dawn:[['raider',4,0,2.6,150],['raider',4,14,2.2,40],['bomber',1,24,0,150]],
  harbor:[['raider',6,0,1.8,180],['bomber',2,9,6,180],['raider',5,24,1.6,320]],
  ring:[['raider',8,0,1.4,60],['bomber',4,8,4.5,60],['raider',8,24,1.2,240]],
  night:[['raider',10,0,1.1,90],['bomber',4,9,4,210],['flagship',1,18,0,90],['raider',10,30,1,330]]
}
export const roster=id=>raids[id].reduce((n,[type,count])=>({...n,[type]:(n[type]??0)+count}),{})
export function createRaid(id,buildings){
  let serial=1
  const goals=buildings.filter(b=>b.level&&b.kind!==TURRET)
  const foes=raids[id].flatMap(([type,count,start,gap,bearing])=>Array.from({length:count},(_,i)=>{
    const a=(bearing+(i%5-2)*7)*Math.PI/180,g=goals[(serial*7)%Math.max(1,goals.length)]
    return {id:serial++,type,hp:craft[type].hp,max:craft[type].hp,at:start+i*gap,x:EDGE*Math.cos(a),y:EDGE*Math.sin(a),turn:a+Math.PI,goal:[g?.x??0,g?.y??0],stay:0,state:'wait'}
  }))
  return {id,foes,time:0,shield:SHIELD,focus:0,shots:[],aims:{},result:null}
}
// Shots only report who fires at whom, for drawing.
export function stepRaid(raid,buildings,dt){
  if(raid.result)return raid
  raid.time+=dt
  const scouting=raid.id==='scout'
  for(const f of raid.foes){
    if(f.state==='wait'&&raid.time>=f.at)f.state='fly'
    if(f.state!=='fly'&&f.state!=='attack')continue
    const kind=craft[f.type]
    if(scouting){ // It circles and watches until something shoots it down.
      const r=Math.hypot(f.x,f.y),a=Math.atan2(f.y,f.x)
      const want=a+Math.PI/2+Math.max(-1.3,Math.min(1.3,(r-3.4)*.6))
      f.turn=want;f.x+=Math.cos(want)*kind.speed*dt;f.y+=Math.sin(want)*kind.speed*dt
      continue
    }
    const dx=f.goal[0]-f.x,dy=f.goal[1]-f.y,d=Math.hypot(dx,dy)
    if(d>.6){f.turn=Math.atan2(dy,dx);const go=Math.min(d,kind.speed*dt);f.x+=dx/d*go;f.y+=dy/d*go}
    else{
      f.state='attack';f.stay+=dt
      if(f.stay>=ATTACK){f.state='gone';raid.shield=Math.max(0,raid.shield-kind.hit)}
    }
  }
  raid.shots=[]
  const live=()=>raid.foes.filter(f=>f.state==='fly'||f.state==='attack')
  for(const b of buildings){
    const gun=arms[b.kind]
    if(!gun||!b.level||scouting&&b.kind!==TURRET)continue
    const range=gun.range[b.level-1],gap=f=>Math.hypot(f.x-b.x,f.y-b.y)
    const near=live().filter(f=>gap(f)<=range).sort((p,q)=>(q.id===raid.focus)-(p.id===raid.focus)||gap(p)-gap(q))[0]
    if(!near)continue
    near.hp-=gun.power[b.level-1]*(near.id===raid.focus?FOCUS:1)*dt
    raid.aims[b.id]=Math.atan2(near.y-b.y,near.x-b.x)
    raid.shots.push({from:b.id,to:near.id})
    if(near.hp<=0){near.hp=0;near.state='down';near.fell=raid.time}
  }
  if(!raid.shield)raid.result='loss'
  else if(raid.foes.every(f=>f.state==='down'||f.state==='gone'))raid.result='win'
  return raid
}
export const remaining=raid=>raid.foes.filter(f=>f.state!=='down'&&f.state!=='gone').length
