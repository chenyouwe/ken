import * as T from 'three'
import {tau} from '../machinery.js'

// Actual engine bell centres in corvette local coordinates. The profile is
// built once; the vertex shader varies length without moving the nozzle.
const nozzles=[[-1.211,.378,.053,1],[-1.276,.708,.037,.5],[-1.139,.11,-.012,.54]]
const vertexShader=`
attribute vec3 axis;
attribute float weight;
varying float u,edge;
uniform float thrust,clock;
void main(){
 u=position.x;
 float wave=1.+.043*sin(clock*38.+axis.y*12.)+.018*cos(clock*53.+u*9.);
 float len=(.093+thrust*1.04)*wave*weight;
 float width=(.073+.018*thrust)*weight*(1.-.50*u+.12*sin(7.*u));
 vec3 p=axis+vec3(-u*len,position.yz*width);
 vec4 eye=modelViewMatrix*vec4(p,1.);
 vec3 normalAt=normalize(normalMatrix*vec3(-.09,position.yz));
 edge=abs(dot(normalAt,normalize(eye.xyz)));
 gl_Position=projectionMatrix*eye;
}`
const fragmentShader=`
varying float u,edge;
uniform float thrust,hot,clock;
void main(){
 // Dense near the bell. The hot core fades well before the outer gas,
 // keeping the edge translucent even at full burn.
 float core=1.-smoothstep(.0,.33,u);
 float pulse=.89+.11*sin(u*29.-clock*29.);
 vec3 plasma=mix(vec3(.19,.73,1.),vec3(.06,.34,1.),smoothstep(.06,.74,u));
 plasma=mix(plasma,vec3(1.,.40,.09),hot*.83);
 float alpha=(.18+min(1.,edge*2.7)*.82)*pow(1.-u,1.55)*pulse;
 gl_FragColor=vec4(plasma+vec3(.76,.56,.28)*core,alpha*(.44+.43*thrust));
}`
const steps=22
export function mountEngines(model){
  const pos=[],axes=[],scale=[],idx=[],bell=(x,y,z,f)=>{
    const start=pos.length/3
    for(let j=0;j<4;j++)for(let i=0;i<10;i++){
      const a=tau*i/10
      pos.push(j/3,Math.sin(a),Math.cos(a));axes.push(x,y,z);scale.push(f)
      if(j<3){const k=start+j*10+i,l=start+j*10+(i+1)%10;idx.push(k,l,l+10,k,l+10,k+10)}
    }
  }
  for(const [x,y,z,f] of nozzles)for(const side of [-1,1])bell(x,side*y,z,f)
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3)).setAttribute('axis',new T.Float32BufferAttribute(axes,3)).setAttribute('weight',new T.Float32BufferAttribute(scale,1)).setIndex(idx)
  const jets=new T.Vector4()
  const uniforms={thrust:{value:0},clock:{value:0},hot:{value:0},jets:{value:jets}}
  const plume=new T.Mesh(g,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide,depthWrite:false,transparent:true,blending:T.AdditiveBlending}))
  plume.material.forceSinglePass=true
  plume.frustumCulled=false
  model.add(plume)
  // The glare uses view-space quads so the afterburner is bright from behind.
  const quads=[],center=[],radii=[]
  // Fore and aft attitude jets, braking nozzles and vertical vents
  // share the same glare batch as the main engines.
  const ports=[...nozzles,[.22,.38,.055,-1],[-.9,.79,.035,-2],[.35,.30,.061,-3],[.28,.26,.14,-4],[-.68,.32,.25,-5]]
  for(const [x,y,z,f] of ports)for(const side of [-1,1]){
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
      quads.push(a,b,0);center.push(f>0?x-.03:x,side*y,z);radii.push(f)
    }
  }
  const flash=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(quads,3)).setAttribute('axis',new T.Float32BufferAttribute(center,3)).setAttribute('weight',new T.Float32BufferAttribute(radii,1)),
    new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`attribute vec3 axis;attribute float weight;
        uniform float thrust,clock;uniform vec4 jets;
        varying vec2 p;varying float k;
        void main(){
          p=position.xy;
          vec4 q=modelViewMatrix*vec4(axis,1.);
          if(weight>0.){
            q.xy+=p*weight*(.385+.15*thrust)*length(modelViewMatrix[0].xyz);
            k=-1.;
          }else{
            float s=sign(axis.y);
            if(weight==-1.)k=s*(jets.x+jets.y);
            else if(weight==-2.)k=s*(-jets.x+jets.y);
            else if(weight==-3.)k=jets.z;
            else k=weight==-4.?-jets.w:jets.w;
            k=clamp(k,0.,1.)*(.89+.11*cos(clock*43.+weight));
            vec3 dir=weight==-3.?vec3(.91,.41*s,.05):weight< -3.?vec3(.0,.0,1.):vec3(.0,s,.08);
            vec2 path=(modelViewMatrix*vec4(dir,0.)).xy;
            vec2 right=normalize(vec2(-path.y,path.x)+vec2(.0001));
            q.xy+=path*(p.x+1.)*(.09+.17*k)+right*(.061+.022*p.x)*p.y;
          }
          gl_Position=projectionMatrix*q;
        }`,
      fragmentShader:`uniform float hot,thrust;varying vec2 p;varying float k;
        void main(){
          if(k>=0.){
            float glow=(1.-abs(p.y))*(1.-p.x)*.5;
            gl_FragColor=vec4(vec3(.43,.83,1.)+.55*glow,glow*glow*k*1.85);return;
          }
          float a=max(0.,1.-length(p));vec3 c=mix(vec3(.07,.5,1.),vec3(1.,.48,.08),hot);
          float line=max(0.,1.-abs(p.y)*23.)*a;
          gl_FragColor=vec4(c+vec3(pow(a,12.)),(a*a*a+.23*line)*(.70+.47*thrust));}`
    }))
  flash.frustumCulled=false;model.add(flash)
  return uniforms
}

export function createExhaust(scene,model){
  const uniforms=mountEngines(model),jets=uniforms.jets.value
  // A time-sampled trail is left behind in world space, so it bends through
  // a manoeuvre instead of spinning around the ship with the engines.
  const trace=new T.BufferAttribute(new Float32Array(steps*4*3),3).setUsage(T.DynamicDrawUsage)
  const tint=[],indices=[]
  for(let side=0;side<2;side++)for(let i=0;i<steps;i++){
    const k=(1-i/(steps-1))**1.45,j=2*(side*steps+i)
    for(let v=0;v<2;v++)tint.push(.1*k,.58*k,k)
    if(i)indices.push(j-2,j-1,j,j,j-1,j+1)
  }
  const trail=new T.Mesh(new T.BufferGeometry().setAttribute('position',trace).setAttribute('color',new T.Float32BufferAttribute(tint,3)).setIndex(indices),
    new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}))
  trail.material.forceSinglePass=true;trail.frustumCulled=false
  scene.add(trail)
  const history=Array.from({length:steps},()=>[new T.Vector3(),new T.Vector3(),new T.Vector3()])
  let last=-1,count=0
  return (v,t,visible,calm)=>{
    const s=v.ship,drive=v.dash>0?2.15:Math.max(0,s.throttle)
    uniforms.thrust.value=drive;uniforms.clock.value=calm?0:t;uniforms.hot.value=Number(v.over_>0)
    if(!visible||calm||last>t||last<t-.18){count=0;last=-1}
    const speed=Math.hypot(s.vx,s.vy,s.vz)
    jets.set(s.spin*.58,s.strafe,Math.max(-s.throttle,Math.min(1,s.brake*3)*Math.min(1,speed*.5)),s.rise*.77)
    trail.visible=visible&&!calm&&speed>1.4
    if(!trail.visible){count=0;return}
    model.updateWorldMatrix(true,false)
    if(count===0||t-last>=1/46){
      history.unshift(history.pop());count=Math.min(steps,count+1);last=t
    }
    for(let side=0;side<2;side++)history[0][side].set(-1.215,side?.378:-.378,.053).applyMatrix4(model.matrixWorld)
    history[0][2].set(0,1,0).transformDirection(model.matrixWorld)
    const w=v.dash>0?.081:.032
    for(let i=0;i<steps;i++)for(let side=0;side<2;side++){
      const line=history[Math.min(count-1,i)],p=line[side],wing=line[2],j=2*(side*steps+i),a=w*(1-i/steps)
      trace.setXYZ(j,p.x-wing.x*a,p.y-wing.y*a,p.z-wing.z*a)
      trace.setXYZ(j+1,p.x+wing.x*a,p.y+wing.y*a,p.z+wing.z*a)
    }
    trace.needsUpdate=true
    trail.material.opacity=Math.min(.68,(speed-1.4)*.041)
  }
}
