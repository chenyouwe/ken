// The stage of a fleet battle: two fleets in open space, seen from a slow
// drifting lens or from behind one ship. It only reads the battle. Shots come
// straight from the rules, so a paused or skipped fight never leaves strays.
import * as G from '../render/index.js'
import {glow as halo,lamp,engineHeat,seeded,tau} from '../machinery.js'
import {illuminate} from './illumination.js'
import {createSky} from './skydome.js'
import {warpaint} from './vessels.js'
import {billboard,glow,beamVertex,beamFragment} from './ordnance.js'
const SPARKS=260,RAYS=110,SIZE=[.72,.85,.95,1.05],TAIL=[-1.3,-1.6,-2,-2.5]
const blue=[.25,.8,1.],red=[1.,.3,.1],hot=[1.,.72,.3],ice=[.45,.85,1.],mend=[.25,1.,.5]
const attr=(n,width)=>new G.Stream(new Float32Array(n*width),width).dynamic()
export function createFleetStage(models){
  const scene=new G.Stage('armada'),camera=new G.Lens(42,1,.5,400),live=new G.Group(),stage=new G.Stage('deep')
  scene.background=G.rgb(0x05080f);scene.add(stage,live)
  const sky=createSky(stage),pixels={value:600},flags={transparent:true,depthWrite:false,blending:G.Add}
  // Two draws hold every shot, flash and repair beam of the fight.
  const dots=new G.Shape(),at=attr(SPARKS,3),tint=attr(SPARKS,3),size=attr(SPARKS,1)
  dots.setAttribute('position',at).setAttribute('tint',tint).setAttribute('extent',size)
  const sparks=new G.Points(dots,new G.Surface({...flags,uniforms:{pixels},vertexShader:billboard,fragmentShader:glow}))
  const strips=new G.Shape(),ends=attr(RAYS*4,3),ink=attr(RAYS*4,3),axis=attr(RAYS*4,3),wide=attr(RAYS*4,1),index=[],uv=[]
  for(let i=0;i<RAYS;i++){const j=i*4;index.push(j,j+1,j+2,j+1,j+3,j+2);uv.push(0,-1,0,1,1,-1,1,1)}
  strips.setIndex(index).setAttribute('position',ends).setAttribute('axis',axis).setAttribute('tint',ink).setAttribute('width',wide).setAttribute('uv',new G.Stream(uv,2))
  const rays=new G.Body(strips,new G.Surface({...flags,side:G.Both,vertexShader:beamVertex,fragmentShader:beamFragment}))
  sparks.alwaysSelectAsActiveMesh=rays.alwaysSelectAsActiveMesh=true;sparks.alphaIndex=rays.alphaIndex=6
  scene.add(sparks,rays)
  const calm=matchMedia('(prefers-reduced-motion: reduce)'),rand=seeded(77),hulls=new Map(),paints=new Map(),pops=[]
  const eye=new G.V3(),aim=new G.V3(),goal=new G.V3(),look=new G.V3()
  let view=[1,1],last=0,clock=0,cut=true,dotsUsed=0,raysUsed=0
  function hull(s){
    const g=new G.Group(),bank=new G.Group(),m=models[s.kind].duplicate();m.scaling.setAll(SIZE[s.kind]);bank.add(m);g.add(bank)
    if(s.side){
      const name=['scout','cruiser','cruiser','flagship'][s.kind];if(!paints.has(name))paints.set(name,warpaint(name))
      const p=paints.get(name).duplicate();p.scaling.copyFrom(m.scaling);bank.add(p)
    }
    halo(bank,[TAIL[s.kind],0,0],s.side?0xff5a3a:0x7fd6ff,1.5+s.size)
    const shield=halo(g,[0,0,0],s.side?0xff8a6a:0x7fd6ff,4+s.size*1.4,4+s.size*1.4,0)
    live.add(g);return {g,bank,shield,turn:s.turn,z:s.z}
  }
  function clear(){live.clear();hulls.clear();pops.length=0;last=0;cut=true;sparks.visible=rays.visible=false;engineHeat.value=.28;lamp.value=0;illuminate()}
  function reset({arena}){clear();illuminate(arena);sky.settle(arena)}
  const pop=(x,y,z,color,radius,life,speed=0)=>{
    if(pops.length>=SPARKS-70)return
    const a=rand()*tau,h=rand()*2-1,k=speed*Math.sqrt(1-h*h);pops.push({x,y,z,color,radius,life,age:0,dx:k*Math.cos(a),dy:k*Math.sin(a),dz:h*speed})
  }
  const dot=(x,y,z,r,c,l)=>{if(dotsUsed>=SPARKS)return;at.setXYZ(dotsUsed,x,y,z);size.setX(dotsUsed,r);tint.setXYZ(dotsUsed++,c[0]*l,c[1]*l,c[2]*l)}
  function ray(x,y,z,u,v,w,width,c,l){
    if(raysUsed>=RAYS)return
    for(let i=0;i<4;i++){const j=raysUsed*4+i;ends.setXYZ(j,i<2?x:u,i<2?y:v,i<2?z:w);axis.setXYZ(j,u-x,v-y,w-z);ink.setXYZ(j,c[0]*l,c[1]*l,c[2]*l);wide.setX(j,width)}
    raysUsed++
  }
  function update({fleet:g,fresh,lens='wide',after=0},now,height,eco=false){
    const dt=last?Math.min(.1,now-last):.016;last=now;clock+=calm.matches?0:dt
    const quiet=eco||calm.matches,tall=view[0]<view[1];lamp.value=.4;engineHeat.value=.55
    dotsUsed=raysUsed=0
    const where=new Map()
    for(const s of g.ships){
      let o=hulls.get(s.id);if(!o){o=hull(s);hulls.set(s.id,o)}
      o.g.visible=s.hp>0;if(s.hp<=0)continue
      const x=s.x+s.vx*g.rest,y=s.y+s.vy*g.rest,z=s.z+(calm.matches?0:.22*Math.sin(clock*.8+s.id*1.7))
      const swing=Math.atan2(Math.sin(s.turn-o.turn),Math.cos(s.turn-o.turn));o.turn=s.turn
      const roll=Math.max(-.5,Math.min(.5,-swing/Math.max(dt,.008)*.3));o.bank.rotation.x+=(roll-o.bank.rotation.x)*(1-Math.exp(-dt*4))
      o.g.position.set(x,y,z);o.g.rotation.z=s.turn;o.shield.surface.opacity=Math.max(0,o.shield.surface.opacity-dt*3)
      where.set(s.id,{x,y,z})
    }
    for(const e of fresh.splice(0)){
      const p=where.get(e.id)??e
      if(e.type==='shield'){const o=hulls.get(e.id);if(o)o.shield.surface.opacity=.38;pop(p.x,p.y,p.z,ice,1.6,.2)}
      if(e.type==='hit'){pop(p.x,p.y,p.z,hot,e.weapon==='pulse'?1.3:2.4,.28);if(!quiet&&e.weapon!=='pulse')for(let i=0;i<4;i++)pop(p.x,p.y,p.z,hot,.3,.4,4)}
      if(e.type==='lost'){pop(e.x,e.y,e.z,red,9*e.size,.9);pop(e.x,e.y,e.z,hot,5*e.size,.5);for(let i=0;i<(quiet?5:26);i++)pop(e.x,e.y,e.z,i%3?red:hot,.35+rand()*.5,.5+rand()*.7,1.5+rand()*6)}
    }
    // Shots fly from where they left to where their target is now.
    for(const b of g.shots){
      const to=where.get(b.to);if(!to)continue
      const long=Math.max(.01,b.lands-b.born),k=Math.max(0,Math.min(1,(g.time+g.rest-b.born)/long)),c=g.ships[b.from-1].side?red:blue
      const px=b.x+(to.x-b.x)*k,py=b.y+(to.y-b.y)*k,pz=b.z+(to.z-b.z)*k,lift=b.weapon==='missile'?Math.sin(k*Math.PI)*1.8:0
      if(b.weapon==='missile'){dot(px,py,pz+lift,1.5,c,1.7);if(!quiet&&rand()<dt*40)pop(px,py,pz+lift,c,.6,.35);continue}
      const back=Math.max(0,k-(b.weapon==='rail'?.55:.3));ray(b.x+(to.x-b.x)*back,b.y+(to.y-b.y)*back,b.z+(to.z-b.z)*back,px,py,pz,b.weapon==='rail'?.2:.15,b.weapon==='rail'?hot:c,1.7)
    }
    for(const s of g.ships)if(s.hp>0&&s.mends&&!g.result){const a=where.get(s.id),b=where.get(s.mends);if(a&&b)ray(a.x,a.y,a.z,b.x,b.y,b.z,.12,mend,.55+.25*Math.sin(clock*9))}
    for(let i=pops.length-1;i>=0;i--){const m=pops[i],k=(m.age+=dt)/m.life;if(k>=1){pops.splice(i,1);continue}dot(m.x+m.dx*m.age,m.y+m.dy*m.age,m.z+m.dz*m.age,m.radius*(.5+.7*k),m.color,1.5*(1-k))}
    // ---- The lens.
    const mine=g.ships.filter(s=>s.side===0&&s.hp>0),foes=g.ships.filter(s=>s.side===1&&s.hp>0),any=[...where.values()]
    const middle=list=>list.reduce((m,p)=>[m[0]+p.x/list.length,m[1]+p.y/list.length],[0,0]),[mx,my]=any.length?middle(any):[0,0]
    if(lens==='follow'&&mine.length){
      const s=mine.find(s=>s.kind===0)??mine[0],p=where.get(s.id),f=where.get(s.goal)??(foes[0]?where.get(foes[0].id):{x:0,y:0,z:0}),a=Math.atan2(f.y-p.y,f.x-p.x),far=(tall?9:6.5)+s.size*2
      goal.set(p.x-Math.cos(a)*far+Math.sin(a)*1.5,p.y-Math.sin(a)*far-Math.cos(a)*1.5,p.z+3.4);look.set(p.x+(f.x-p.x)*.2,p.y+(f.y-p.y)*.2,p.z+(tall?-.8:0))
    }else{
      const reach=Math.max(8,...any.map(p=>Math.hypot(p.x-mx,p.y-my)))+2.5,a=-Math.PI/2+.45*Math.sin(clock*.09),half=Math.tan(21*Math.PI/180),far=Math.max(reach/(half*Math.min(1,camera.aspect)),15)*(tall?.82:1.02)
      goal.set(mx+Math.cos(a)*far*.72,my+Math.sin(a)*far*.72,far*.66);look.set(mx,my,0)
    }
    const ease=cut?1:1-Math.exp(-dt*(lens==='follow'?5:1.5));cut=false
    eye.addScaledVector(goal.clone().subtractInPlace(eye),ease);aim.addScaledVector(look.clone().subtractInPlace(aim),ease)
    camera.position.copyFrom(eye);camera.upVector.set(0,0,1);camera.aim(aim);camera.projectLens();camera.getViewMatrix(true)
    pixels.value=height*camera.lens.m[5]*.5
    sky.update(camera,.55,clock,0,eco)
    sparks.visible=dotsUsed>0;rays.visible=raysUsed>0
    if(dotsUsed){dots.setDrawRange(0,dotsUsed);at.needsUpdate=tint.needsUpdate=size.needsUpdate=true}
    if(raysUsed){strips.setDrawRange(0,raysUsed*6);ends.needsUpdate=ink.needsUpdate=axis.needsUpdate=wide.needsUpdate=true}
  }
  return {scene,camera,reset,clear,update,resize(w,h){view=[w,h];camera.aspect=w/h
    // Leave room for the bar below on a phone, or beside it when wide.
    const side=w<h?0:Math.min(330,w*.42);camera.offset(w,h,side/2,w<h?h*.09:0);camera.projectLens()}}
}
