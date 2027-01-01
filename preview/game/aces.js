// Enemy captains, wingmen, skills and missiles: everything a ship duel adds
// to a flight. Works on the plane and in the cockpit alike.
export const DASH={time:.45,speed:26},OVER={time:6,boost:1.5},MISSILE={count:4,speed:12,turn:3.4,life:5,power:5.5}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z??0)-(b.z??0)),shift=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))
const sizes={scout:1.5,cruiser:2.1,flagship:3}
export const aceSize=f=>sizes[f.hull]
export function addAces(v,ships,serial){
  ships.forEach((a,i)=>v.foes.push({...a,id:serial+i,kind:'ace',title:a.name,max:a.hp,full:a.guard,rest:9,x:(i-(ships.length-1)/2)*7,y:26+Math.abs(i-(ships.length-1)/2)*-3,vx:0,vy:0,turn:-Math.PI/2,lift:(i%2?-3:3),z:0,
    wing:i>0,wait:1.6+i*.5,side:i%2?1:-1,swap:2+i,burst:7+i*2,phase:i*2,awake:true,seen:0}))
}
export function addMates(v,mates){
  // Start on the same side as the assigned station. Swapping sides on the
  // first frame used to send both escorts straight through the chase lens.
  v.mates=mates.map((m,i)=>{
    const row=Math.floor(i/2),x=(i%2?-1:1)*(4.4+3.4*row),y=(v.duel?0:1.41)-2.3*row
    return {...m,id:'m'+i,max:m.hp,x,y,z:0,vx:0,vy:0,vz:0,lift:0,turn:Math.PI/2,wait:.6+i*.2,slot:i}
  })
}
// Damage meets the shield first. Returns what reached the hull.
export function soak(f,n){
  f.rest=0
  const held=Math.min(f.guard??0,n);if(f.guard!==undefined)f.guard-=held
  f.hp-=n-held
  return n-held
}
export function stepAce(v,f,dt,{shoot,inside,field,foe}){
  const {ship}=v
  let near=ship,best=gap(ship,f)
  // A lead captain presses the flagship. The other interceptors engage
  // nearby wingmen, so a cruiser really can draw a pursuer away.
  if(f.wing)for(const m of v.mates){
    if(m.hp<=0)continue
    const score=gap(m,f)-1.6
    if(score<best){near=m;best=score}
  }
  const d=gap(near,f),want=f.hull==='scout'?8:10.5,dx=near.x-f.x,dy=near.y-f.y,a=Math.atan2(dy,dx)
  f.rest+=dt
  if(f.rest>5&&f.guard<f.full){
    f.guard=Math.min(f.full,f.guard+f.full*.09*dt)
    if(f.guard>f.full*.45)f.broken=false
  }
  // Circle at a chosen distance, change sides now and then, break off when hurt.
  if((f.swap-=dt)<=0){f.side*=-1;f.swap=2+((v.time*7.3+f.phase)%1)*2.6}
  const far=f.hp<f.max*.3&&f.guard<=0?want+5:want,pull=Math.max(-1,Math.min(1,(d-far)*.35)),turnTo=a+f.side*(Math.PI/2)*(1-Math.abs(pull)*.8)+(pull<0?f.side*Math.PI/2*-pull*.8:0)
  const pace=(f.hull==='scout'?7.2:f.hull==='cruiser'?5.4:4.2)*(.75+.35*f.skill)*foe*(inside?.72:1)
  const k=Math.min(1,dt*2.6);f.vx+=(Math.cos(turnTo)*pace-f.vx)*k;f.vy+=(Math.sin(turnTo)*pace-f.vy)*k
  for(const o of v.foes)if(o!==f&&o.kind==='ace'&&gap(o,f)<4){const g=Math.max(.3,gap(o,f));f.vx+=(f.x-o.x)/g*6*dt;f.vy+=(f.y-o.y)/g*6*dt}
  f.x+=f.vx*dt;f.y+=f.vy*dt
  const out=Math.hypot(f.x,f.y);if(out>field-2){f.x*=(field-2)/out;f.y*=(field-2)/out;f.side*=-1}
  f.lift+=Math.max(-1,Math.min(1,(near.lift??0)+2*Math.sin(v.time*.7+f.phase)-f.lift))*2.6*dt
  f.turn+=shift(f.turn,a)*Math.min(1,dt*5)
  f.jam=Math.max(0,(f.jam??0)-dt);f.open=Math.max(0,(f.open??0)-dt)
  if((f.wait-=dt)<=0&&d<17&&!f.jam){
    f.wait=(f.hull==='flagship'?1.05:f.hull==='cruiser'?1.25:.95)/(.7+.5*f.skill)
    // Better captains lead their target. Others shoot where it just was.
    const lead=(.35+.6*f.skill)*d/16,aim=Math.atan2(near.y+(near.vy??0)*lead-f.y,near.x+(near.vx??0)*lead-f.x)+(1-f.skill)*.16*Math.sin(v.time*5+f.phase)
    for(const s of f.hull==='scout'?[0]:f.hull==='cruiser'?[-.07,.07]:[-.16,0,.16])shoot(f,aim+s,16,f.harm*(f.hull==='scout'?1:.62),1.7,near)
  }
  if((f.burst-=dt)<=0&&d<20&&!f.jam){
    f.burst=13-5*f.skill
    if(f.hull==='scout'){f.vx+=Math.cos(a+f.side*1.3)*15;f.vy+=Math.sin(a+f.side*1.3)*15}
    else launch(v,f,near,f.hull==='flagship'?4:2,f.harm*1.5,true)
  }
}
export function launch(v,from,to,count,harm,foe=false){
  for(let i=0;i<count;i++)v.missiles.push({x:from.x,y:from.y,z:from.z??0,turn:from.turn+(i-(count-1)/2)*.7,to:to?.id??0,ship:foe&&to===v.ship,foe,harm,life:MISSILE.life})
  v.events.push({type:'launch',foe,x:from.x,y:from.y,z:from.z??0})
}
export function stepMates(v,dt,hit){
  for(const m of v.mates){
    if(m.hp<=0)continue
    const s=v.ship,row=Math.floor(m.slot/2)+1,side=m.slot%2?1:-1,a=s.turn
    // Open up abreast of the flagship in an arena. Keeping cruisers two
    // rows astern left their guns out of range until the fight was over.
    const depth=v.duel?0:v.depth
    const aft=v.duel?(row-1)*2.3:2.4*row-depth*3.84
    const span=side*(3.4*row+(v.duel?1:depth))
    // Lead by the smoothing time constant so escorts keep pace at cruise.
    // Their real firing positions and the models use this same formation.
    const rate=1.7+.47*depth,k=1-Math.exp(-rate*dt),lead=depth/rate
    const tx=s.x+s.vx*lead-Math.cos(a)*aft-Math.sin(a)*span
    const ty=s.y+s.vy*lead-Math.sin(a)*aft+Math.cos(a)*span
    const previousZ=m.z
    m.vx=(tx-m.x)*rate;m.vy=(ty-m.y)*rate
    m.x+=(tx-m.x)*k;m.y+=(ty-m.y)*k
    m.lift+=(s.lift+s.vz*lead-m.lift)*k;m.z=m.lift*v.depth
    m.vz=(m.z-previousZ)/Math.max(.001,dt)
    let prey=null,closest=m.hull==='cruiser'?15:13
    for(const f of v.foes){
      if(f.hp<=0||f.hidden||f.kind!=='ace'&&f.kind!=='gun'&&!f.awake)continue
      const d=gap(f,m)
      if(d<closest){closest=d;prey=f}
    }
    m.turn+=shift(m.turn,prey?Math.atan2(prey.y-m.y,prey.x-m.x):a)*Math.min(1,dt*4)
    if(prey&&(m.wait-=dt)<=0){m.wait=.8;hit(prey,m.power);v.events.push({type:'mate',from:[m.x,m.y,m.z],x:prey.x,y:prey.y,z:prey.z})}
  }
}
// Missiles turn towards their mark. A sharp turn or a dash shakes them off.
export function stepMissiles(v,dt,{hit,hurt}){
  for(const m of v.missiles){
    if(m.life<=0)continue
    const mark=m.foe?m.ship?v.ship:v.mates?.find(x=>x.id===m.to&&x.hp>0)??v.ship:v.foes.find(f=>f.id===m.to)??v.foes.filter(f=>f.kind==='ace'||f.kind==='gun'||f.awake).sort((a,b)=>gap(a,m)-gap(b,m))[0]
    m.life-=dt;if(!mark){m.x+=Math.cos(m.turn)*MISSILE.speed*dt;m.y+=Math.sin(m.turn)*MISSILE.speed*dt;continue}
    m.turn+=Math.max(-1,Math.min(1,shift(m.turn,Math.atan2(mark.y-m.y,mark.x-m.x))*3))*(m.foe?1.7:MISSILE.turn)*dt
    m.x+=Math.cos(m.turn)*MISSILE.speed*(m.foe?.8:1)*dt;m.y+=Math.sin(m.turn)*MISSILE.speed*(m.foe?.8:1)*dt;m.z+=((mark.z??0)-m.z)*Math.min(1,2.4*dt)
    if(gap(m,mark)<(mark.kind==='ace'?aceSize(mark):1.1)+.3){
      m.life=0;v.events.push({type:'burst',x:m.x,y:m.y,z:m.z,gold:0,big:false,quiet:true})
      if(!m.foe)hit(mark,m.harm);else if(mark===v.ship)hurt(m.harm);else soak(mark,m.harm)
    }
  }
  v.missiles=v.missiles.filter(m=>m.life>0)
}
