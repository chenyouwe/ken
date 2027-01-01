import * as T from 'three'
import {seeded,tau} from '../machinery.js'

// Two fixed batches cover all guns, missiles, sparks and hit flashes.
// Pool slots always use simulation time, including when the game is paused.
const capacity=320,tracks=24
const attr=(n,width)=>new T.BufferAttribute(new Float32Array(n*width),width).setUsage(T.DynamicDrawUsage)
const billboard=`
  attribute vec3 tint;
  attribute float extent;
  uniform float pixels;
  varying vec3 colour;
  void main(){
    vec4 eye=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp(extent*pixels/max(.3,-eye.z),1.,240.);
    colour=tint;
  }`
const glow=`
  varying vec3 colour;
  void main(){
    vec2 xy=gl_PointCoord*2.-1.;
    float r=max(0.,1.-length(xy));
    float core=pow(r,9.);
    gl_FragColor=vec4(colour*(.61*r*r*r+core)+core*core*.32*colour,1.);
  }`
const beamVertex=`
  attribute vec3 tint,axis;
  attribute float width;
  varying vec3 shade;
  varying vec2 v;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    vec3 dir=mat3(modelViewMatrix)*axis;
    vec3 crossway=cross(p.xyz,dir);
    float dist=max(length(crossway),.0001);
    p.xyz+=crossway/dist*width*uv.y;
    v=uv;
    shade=tint;
    gl_Position=projectionMatrix*p;
  }`
const beamFragment=`
  varying vec3 shade;
  varying vec2 v;
  void main(){
    float strength=1.-abs(v.y);
    float ends=.8+.2*sin(v.x*3.14159);
    vec3 colour=shade*(.4*strength*strength+1.4*pow(strength,9.));
    gl_FragColor=vec4(colour*ends,1.);
  }`
const colours={
  pulse:[.19,.85,1.],scatter:[.25,1.,.69],lance:[1.,.64,.14],
  mate:[.26,.6,1.],fire:[1.,.27,.065],hot:[1.,.76,.33],ice:[.4,.89,1.],
  ore:[.26,1.,.57],ring:[.3,1.,.88]
}
// The tactical field hugs the moving hull. The honeycomb is evaluated
// only on the rim mesh, never as a full-screen effect.
function createBarrier(scene){
  const uniforms={intensity:{value:0},wave:{value:0}}
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`
      varying vec3 p,n,eye;
      void main(){
        p=position;
        vec4 v=modelViewMatrix*vec4(position,1.);
        eye=-v.xyz;n=normalMatrix*normal;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec3 p,n,eye;
      uniform float intensity,wave;
      float hex(vec2 uv){
        vec2 scale=vec2(1.,1.732);
        vec2 a=mod(uv,scale)-scale*.5,b=mod(uv+scale*.5,scale)-scale*.5;
        vec2 v=abs(dot(a,a)<dot(b,b)?a:b);
        return smoothstep(.42,.51,max(dot(v,vec2(.5,.866)),v.x));
      }
      void main(){
        float grazing=1.-max(0.,dot(normalize(n),normalize(eye)));
        float lines=hex(vec2(p.y,p.z*.67+p.x*.29)*6.);
        float band=1.-smoothstep(.015,.27,abs(p.x-wave));
        float k=.022+lines*(.09+.19*band)+.75*grazing*grazing+.07*band;
        gl_FragColor=vec4(.16,.86,1.,k*intensity);
      }`})
  const shell=new T.Mesh(new T.SphereGeometry(1,28,16),material)
  shell.scale.set(1.73,1.59,.98)
  shell.renderOrder=5;shell.visible=false;scene.add(shell)
  return (v,craft,quiet)=>{
    shell.visible=!!(craft?.visible&&v.order?.id==='qi'&&v.order.left>0)
    if(!shell.visible)return
    shell.position.copy(craft.position);shell.quaternion.copy(craft.quaternion)
    uniforms.intensity.value=Math.min(1,v.order.left*3)*(v.ship.rest<.16?1.8:1)
    uniforms.wave.value=quiet?1.3:v.order.left%2.5-1.25
  }
}
export function createOrdnance(scene){
  const barrier=createBarrier(scene)
  const pixels={value:600},flags={transparent:true,depthWrite:false,blending:T.AdditiveBlending}
  const particles=new T.BufferGeometry(),centres=attr(capacity,3),tints=attr(capacity,3),size=attr(capacity,1)
  particles.setAttribute('position',centres).setAttribute('tint',tints).setAttribute('extent',size)
  const sparks=new T.Points(particles,new T.ShaderMaterial({...flags,uniforms:{pixels},vertexShader:billboard,fragmentShader:glow}))
  const ribbons=new T.BufferGeometry(),at=attr(tracks*4,3),rgb=attr(tracks*4,3),axis=attr(tracks*4,3),width=attr(tracks*4,1)
  const index=[],uv=[]
  for(let i=0;i<tracks;i++){
    const j=4*i
    index.push(j,j+1,j+2,j+1,j+3,j+2)
    uv.push(0,-1,0,1,1,-1,1,1)
  }
  ribbons.setIndex(index).setAttribute('position',at).setAttribute('axis',axis).setAttribute('tint',rgb).setAttribute('width',width)
    .setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const rays=new T.Mesh(ribbons,new T.ShaderMaterial({...flags,side:T.DoubleSide,vertexShader:beamVertex,fragmentShader:beamFragment}))
  rays.material.forceSinglePass=true
  sparks.frustumCulled=rays.frustumCulled=false
  sparks.renderOrder=rays.renderOrder=6
  scene.add(sparks,rays)
  const pops=Array.from({length:capacity},()=>({life:0}))
  const beams=Array.from({length:tracks},()=>({life:0,start:new T.Vector3(),end:new T.Vector3()}))
  const rand=seeded(217),dir=new T.Vector3()
  let pointer=0,next=0,lastTrail=0,time=0,side=1,used=0
  function flash(at,c,r,life,speed=0){
    const m=pops[pointer++%capacity]
    m.x=at.x;m.y=at.y;m.z=at.z??0;m.radius=r;m.colour=c;m.life=life;m.start=time
    if(speed){
      const a=rand()*tau,h=rand()*2-1,k=speed*Math.sqrt(1-h*h)
      m.dx=Math.cos(a)*k;m.dy=Math.sin(a)*k;m.dz=h*speed
    }else m.dx=m.dy=m.dz=0
  }
  function point(x,y,z,r,c,l){
    if(used>=capacity)return
    centres.setXYZ(used,x,y,z)
    size.setX(used,r)
    tints.setXYZ(used,c[0]*l,c[1]*l,c[2]*l)
    used++
  }
  function clear(){
    for(const b of beams)b.life=0
    for(const m of pops)m.life=0
    lastTrail=time=0
    sparks.visible=rays.visible=false;barrier(null,null,true)
  }
  function update(v,events,camera,craft,seat,height,eco,calm,fade=0){
    used=0;time=v.time+fade
    barrier(v,craft,eco||calm)
    const rapid=v.order?.id==='luo'&&v.order.left>0
    pixels.value=height*camera.projectionMatrix.elements[5]*.5
    for(const e of events){
      if(e.type==='shot'||e.type==='mate'){
        const b=beams[next++%tracks],lance=e.gun==='lance',support=e.type==='mate'
        b.colour=colours[support?'mate':rapid?'hot':e.gun]??colours.pulse
        b.startTime=time;b.life=lance?.24:support?.09:.12
        b.width=(lance?.18:support?.075:.103)*(1.64-.64*v.depth)
        b.end.set(e.x,e.y,e.z)
        b.side=support?0:(side*=-1)
        if(support)b.start.fromArray(e.from)
        flash(e,b.colour,lance?3.5:1.8,.22)
      }else if(e.type==='burst'||e.type==='impact'){
        const big=e.big,hit=e.type==='impact'
        flash(e,colours.fire,big?12:hit?3.2:5,big?.87:.4)
        const n=calm?0:eco?3:big?29:hit?8:11
        for(let i=0;i<n;i++)flash(e,i%3?colours.fire:colours.hot,.35+rand()*.52,.24+rand()*(big?.69:.37),(rand()+.2)*(big?7:4.8))
      }else if(e.type==='break'){
        flash(e,colours.ice,6,.33)
        if(!calm&&!eco)for(let i=0;i<14;i++)flash(e,colours.ice,.52,.5,5.7)
      }else if(e.type==='order'){
        const tone=e.id==='qi'?colours.ice:e.id==='karim'?colours.ore:colours.hot
        flash(v.ship,tone,4,.36)
        if(!calm&&!eco)for(let i=0;i<16;i++)flash(v.ship,tone,.45,.48,4.6)
      }else if(e.type==='gate')flash(e,colours.ring,7,.45)
      else if(e.type==='skill'&&e.id==='dash')flash(v.ship,colours.ice,5,.4)
      else if(e.type==='gem')flash(e,e.gold?colours.hot:e.ore?colours.ore:colours.ice,e.ore?5:3,.35)
      else if(e.type==='song')flash(e,colours.ice,18,1.4)
    }
    // Keep fired projectiles visible even if a large explosion filled the pool.
    for(const b of v.bolts)point(b.x,b.y,b.z,1.65,colours.fire,1.6)
    const trails=!eco&&!calm&&!fade&&time-lastTrail>1/32
    for(const m of v.missiles){
      const tint=m.foe?colours.fire:colours.ice
      point(m.x,m.y,m.z,1.48,tint,1.6)
      if(trails)flash(m,tint,.7,.32)
    }
    if(trails)lastTrail=time
    if(rapid&&craft.visible)for(const side of [-1,1]){
      dir.set(.71,side*.36,.08).applyQuaternion(craft.quaternion).add(craft.position)
      point(dir.x,dir.y,dir.z,.73,colours.hot,1.25)
    }
    for(const m of pops){
      if(!m.life)continue
      const t=time-m.start,f=t/m.life
      if(f>=1){m.life=0;continue}
      const drift=t*(1-.35*f)
      point(m.x+drift*m.dx,m.y+drift*m.dy,m.z+drift*m.dz,m.radius*(.46+.76*f),m.colour,1.6*(1-f))
    }
    sparks.visible=used>0
    if(used){
      particles.setDrawRange(0,used)
      centres.needsUpdate=tints.needsUpdate=size.needsUpdate=true
    }
    let count=0
    for(const b of beams){
      if(!b.life)continue
      const f=(time-b.startTime)/b.life
      if(f>=1){b.life=0;continue}
      if(b.side){
        if(seat>.5)b.start.set(b.side*.64,-.48,-1.04).applyQuaternion(camera.quaternion).add(camera.position)
        else b.start.set(.75,b.side*.34,.06).applyQuaternion(craft.quaternion).add(craft.position)
      }
      dir.subVectors(b.end,b.start)
      const light=1-f*f
      for(let i=0;i<4;i++){
        const p=i<2?b.start:b.end,j=count*4+i
        at.setXYZ(j,p.x,p.y,p.z)
        axis.setXYZ(j,dir.x,dir.y,dir.z)
        rgb.setXYZ(j,b.colour[0]*light,b.colour[1]*light,b.colour[2]*light)
        width.setX(j,b.width*(1-.52*f))
      }
      count++
    }
    rays.visible=count>0
    if(count){
      ribbons.setDrawRange(0,count*6)
      at.needsUpdate=axis.needsUpdate=width.needsUpdate=rgb.needsUpdate=true
    }
  }
  clear()
  return {update,clear}
}
