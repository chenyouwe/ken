// Fleet battles that fight themselves. A battle advances in fixed steps and
// draws every random number from its seed, so the same two fleets always end
// the same way, at any speed and on any device. Nothing here draws.
export const ARMADA=8,STEP=1/30,LIMIT=90,TOPLEVEL=10,FULLBATTLES=5,MOST=6
export const classes=[
  {id:'scout',name:'侦察舰',ship:'逐光号',hp:460,guard:190,dps:46,speed:4.2,range:6.5,row:'back',dodge:.35,beats:3,size:1},
  {id:'freight',name:'运输舰',ship:'远帆号',hp:520,guard:200,dps:16,heal:17,speed:2,range:8,row:'back',size:1.1},
  {id:'cruiser',name:'巡航舰',ship:'磐石级',hp:900,guard:300,dps:50,speed:2.1,range:8,row:'front',beats:0,size:1.2},
  {id:'carrier',name:'母舰',ship:'天穹级',hp:1350,guard:420,dps:72,speed:1.5,range:11,row:'back',beats:2,size:1.5}
]
export const weapons={
  pulse:{name:'脉冲炮',text:'对护盾 +35%，对船体 −5%',guard:1.35,hull:.95,reload:.5,pace:26,range:1},
  rail:{name:'穿甲炮',text:'对护盾 −20%，对船体 +4%，单发重',guard:.8,hull:1.04,reload:1.5,pace:40,range:1},
  missile:{name:'导弹',text:'射程 +30%，伤害约 −15%，飞行较慢',guard:.89,hull:.81,reload:2.1,pace:11,range:1.3}
}
export const formations={
  wedge:{name:'锋矢阵',text:'伤害 +11%，射程 +4%，承受伤害 +9%',beats:'wings',harm:1.11,taken:1.09,speed:1,range:1.04,cover:4},
  screen:{name:'环卫阵',text:'承受伤害 −3%，后排更安全',beats:'wedge',harm:1,taken:.97,speed:1,range:1,cover:9},
  wings:{name:'双翼阵',text:'承受伤害 −5%，航速 +25%，射程 +6%，伤害 −4%',beats:'screen',harm:.96,taken:.95,speed:1.25,range:1.06,cover:4}
}
// Luck keeps an even fight open. It never outweighs a few levels.
export const HOLD=5
export const CRIT={chance:.12,harm:2}
export const EDGE=1.2,WEAK=.88,LEAD=1.16,GROWTH=.12
export const favour=(a,b)=>classes[a].beats===b?EDGE:classes[b].beats===a?WEAK:1
export const grade=level=>1+GROWTH*(level-1)
// A ship as it enters battle: {kind, level, weapon, row}. boost is optional.
export function muster({kind,level=1,weapon='pulse',row,name,boost:{harm=1,guard=1,all=1}={}}){
  const c=classes[kind],g=grade(level)*all
  return {kind,level,weapon:weapons[weapon]?weapon:'pulse',row:row==='front'||row==='back'?row:c.row,name:name??c.ship,size:c.size,hp:Math.round(c.hp*g),guard:Math.round(c.guard*g*guard),dps:c.dps*g*harm,heal:(c.heal??0)*g}
}
// One number to compare fleets with. It ignores counters on purpose.
export const might=ships=>Math.round(ships.reduce((n,s)=>n+Math.sqrt((s.hp+s.guard)/(1-(classes[s.kind].dodge??0))*(s.dps+s.heal*1.5)),0))
// Places in a formation: x across, y towards the enemy.
export function places(form,ships){
  const rows={front:[],back:[]};ships.forEach((s,i)=>rows[s.row].push(i))
  if(!rows.front.length)rows.front=rows.back.splice(0)
  const at=[],line=(list,step,y,bend)=>list.forEach((i,k)=>{const u=k-(list.length-1)/2;at[i]={x:u*step,y:y-Math.abs(u)*bend,z:(k%2?-.5:.5)+(y<-2?.9:0)}})
  if(form==='wings'){
    rows.front.forEach((i,k)=>{const side=k%2?-1:1,n=k>>1;at[i]={x:rows.front.length===1?0:side*(4.2+n*2.3),y:-n*1.3,z:side*.6}})
    line(rows.back,2.8,-4,.3)
  }else if(form==='screen'){line(rows.front,2.7,0,.2);line(rows.back,2.6,-4.4,.2)}
  else{line(rows.front,2.5,1,1.5);line(rows.back,2.8,-4.4,.5)}
  return at
}
export function createBattle(mine,theirs,seed=1){
  const g={sides:[mine.form,theirs.form],ships:[],shots:[],events:[],time:0,rest:0,serial:1,roll:1+Math.abs(Math.floor(seed))%2147483645,result:null}
  ;[mine,theirs].forEach((fleet,side)=>{
    const at=places(fleet.form,fleet.ships),sign=side?-1:1
    fleet.ships.forEach((s,i)=>g.ships.push({...s,id:g.ships.length+1,side,max:s.hp,full:s.guard,x:at[i].x*sign,y:sign*(at[i].y-13),z:at[i].z,vx:0,vy:0,turn:sign*Math.PI/2,
      wait:.3+.12*i,goal:0,swing:i%2?-1:1,dealt:0,healed:0}))
  })
  return g
}
const random=g=>(g.roll=g.roll*48271%2147483647)/2147483647
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const alive=(g,side)=>g.ships.filter(s=>s.side===side&&s.hp>0)
export function health(g,side){let now=0,full=0;for(const s of g.ships)if(s.side===side){now+=Math.max(0,s.hp)+s.guard;full+=s.max+s.full}return full?now/full:0}
function choose(g,s,foes){
  const cover=formations[g.sides[1-s.side]].cover
  let best=null,near=Infinity
  for(const f of foes){
    // The front row draws fire. Scouts slip past it, and everyone prefers a
    // class they counter and a target that is nearly down.
    const d=gap(s,f)+(f.row==='back'?s.kind===0?-3:cover:0)-(classes[s.kind].beats===f.kind?4:0)-2*(1-f.hp/f.max)
    if(d<near){near=d;best=f}
  }
  return best
}
function hit(g,b){
  const f=g.ships.find(s=>s.id===b.to),from=g.ships.find(s=>s.id===b.from)
  if(!f||f.hp<=0)return
  const w=weapons[b.weapon],dodge=classes[f.kind].dodge
  if(dodge&&random(g)<dodge)return g.events.push({type:'miss',id:f.id})
  let n=b.harm
  const held=Math.min(f.guard,n*w.guard)
  f.guard-=held;n-=held/w.guard
  const cut=Math.min(f.hp,n*w.hull);f.hp-=cut;from.dealt+=held+cut
  g.events.push({type:held?'shield':'hit',id:f.id,weapon:b.weapon,x:f.x,y:f.y,z:f.z})
  if(f.hp<=0){f.hp=0;f.guard=0;g.events.push({type:'lost',id:f.id,x:f.x,y:f.y,z:f.z,size:classes[f.kind].size})}
}
function tick(g){
  const dt=STEP;g.time+=dt
  for(const s of g.ships){
    if(s.hp<=0)continue
    const c=classes[s.kind],form=formations[g.sides[s.side]],w=weapons[s.weapon],foes=g.ships.filter(f=>f.side!==s.side&&f.hp>0)
    if(!foes.length)break
    let f=foes.find(f=>f.id===s.goal)
    if(!f||(s.think=(s.think??0)-dt)<=0){f=choose(g,s,foes);s.goal=f.id;s.think=2.5}
    const d=gap(s,f),reach=c.range*w.range*form.range,a=Math.atan2(f.y-s.y,f.x-s.x),pace=c.speed*form.speed*(s.kind===0&&g.time<HOLD?.45:1) // Scouts let the line engage first.
    // Close in, then circle. Heavy ships only drift once they are in range.
    const pull=Math.max(-1,Math.min(1,(d-reach*.8)*.6)),around=(1-Math.abs(pull))*(s.kind===0?.85:.3)*s.swing
    let gx=Math.cos(a)*pull-Math.sin(a)*around,gy=Math.sin(a)*pull+Math.cos(a)*around
    for(const o of g.ships)if(o!==s&&o.hp>0){const q=gap(o,s),room=1.5*(c.size+classes[o.kind].size)*.75;if(q<room){const k=(room-q)/room*1.6/Math.max(.2,q);gx+=(s.x-o.x)*k;gy+=(s.y-o.y)*k}}
    const ease=Math.min(1,dt*(s.kind===0?2.6:1.3));s.vx+=(gx*pace-s.vx)*ease;s.vy+=(gy*pace-s.vy)*ease
    s.x+=s.vx*dt;s.y+=s.vy*dt
    const out=Math.hypot(s.x,s.y);if(out>18){s.x*=18/out;s.y*=18/out;s.swing*=-1}
    const look=Math.atan2(Math.sin(a-s.turn),Math.cos(a-s.turn));s.turn+=look*Math.min(1,dt*(s.kind===0?4:1.8))
    if(s.heal){
      let hurt=null
      for(const o of g.ships)if(o.side===s.side&&o!==s&&o.hp>0&&o.hp<o.max&&gap(o,s)<11&&(!hurt||o.hp/o.max<hurt.hp/hurt.max))hurt=o
      s.mends=hurt?.id??0
      if(hurt){const n=Math.min(hurt.max-hurt.hp,s.heal*dt);hurt.hp+=n;s.healed+=n}
    }
    if((s.wait-=dt)<=0&&d<=reach){
      s.wait+=w.reload;if(s.wait<0)s.wait=w.reload
      const lead=formations[g.sides[s.side]].beats===g.sides[1-s.side]?LEAD:1
      const harm=s.dps*w.reload*(.7+.6*random(g))*(random(g)<CRIT.chance?CRIT.harm:1)*favour(s.kind,f.kind)*form.harm*formations[g.sides[1-s.side]].taken*lead
      g.shots.push({id:g.serial++,from:s.id,to:f.id,weapon:s.weapon,harm,born:g.time,lands:g.time+d/w.pace,x:s.x,y:s.y,z:s.z})
      g.events.push({type:'fire',id:s.id,weapon:s.weapon})
    }
  }
  const landed=g.shots.filter(b=>b.lands<=g.time)
  if(landed.length){g.shots=g.shots.filter(b=>b.lands>g.time);for(const b of landed)hit(g,b)}
  const a=alive(g,0).length,b=alive(g,1).length
  if(!a||!b)g.result=a?'win':'loss'
  else if(g.time>=LIMIT)g.result=health(g,0)>health(g,1)?'win':'loss'
}
// The caller may hand over any stretch of time. Only whole steps are taken.
export function stepBattle(g,dt){
  g.rest+=dt
  while(g.rest>=STEP-1e-9&&!g.result){g.rest-=STEP;tick(g)}
  if(g.result)g.rest=0
  return g
}
export function finishBattle(g){while(!g.result)tick(g);g.rest=0;return g}

// ---- Computer fleets, in the shape a real player's fleet would have.
const names=['沈砚','顾北辰','林栖','陆鸣','苏黎','程野','白榆','江迟','叶澜','秦朔','唐糖','季遥','温故','韩川','许愿','周牧云','贺兰','安歌','方舟','南乔','墨离','晏清','云深']
const order=[0,2,1,2,3,2] // Ships join a fleet in the order a player can build them.
export const goalFor=r=>150*1.373**r
export const armadaLoot=r=>Math.round(3500*1.42**r/100)*100
export function opponents(rank,seed){
  return [['稳妥',-.7,1],['相当',0,1],['强敌',.8,2]].map(([tag,edge,stars],i)=>{
    const r=rank+edge,g={roll:1+Math.abs(seed*131+i*977)%2147483645};for(let k=0;k<4;k++)random(g)
    const pick=list=>list[Math.floor(random(g)*list.length)],count=Math.max(1,Math.min(MOST,1+Math.floor(r*.72))),guns=Object.keys(weapons)
    const plan=order.slice(0,count).map(kind=>({kind,level:1,weapon:pick(guns)}))
    // Levels go round the fleet until it is as strong as its rank asks.
    const build=()=>plan.map(muster)
    for(let k=0;k<count*(TOPLEVEL-1)&&might(build())<goalFor(r);k++)plan[k%count].level++
    // Trim the whole fleet by a few per cent to land on the mark.
    const all=Math.max(.5,Math.min(1.1,goalFor(r)/might(build()))),ships=plan.map(s=>muster({...s,boost:{all}}))
    return {id:'f'+seed+i,tag,stars,name:pick(names)+'的舰队',form:pick(Object.keys(formations)),ships,might:might(ships),loot:Math.round(armadaLoot(rank)*(i===2?1.6:i?1:.7)/100)*100,
      arena:pick(['belt','frost','ember','void'].slice(0,1+Math.min(3,Math.floor(rank/2)))),seed:seed*7+i}
  })
}
