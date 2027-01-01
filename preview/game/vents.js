import * as T from 'three'
import {VENT} from './voyage.js'
import {sectors} from './sectors.js'
import {imageTexture} from './textures.js'

// Three shared batches for the entire field. All pulses use simulation time
// and the same thresholds as the hit tests, including after a pause.
const count=Math.max(...sectors.map(s=>s.vents??0))
const common=`
attribute float cycle;
uniform float time,radius,depth;
varying float warning,eruption;
void state(){
 float h=mod(time+cycle,${VENT.period.toFixed(3)});
 warning=smoothstep(${VENT.warn.toFixed(3)},${VENT.burst.toFixed(3)},h);
 eruption=step(${VENT.burst.toFixed(3)},h);
}`
const stoneVS=common+`
varying vec3 local,normalW;
void main(){
 state();local=position;
 normalW=mat3(instanceMatrix)*normal;
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
}`
const stoneFS=`
uniform sampler2D stone;
varying vec3 local,normalW;
varying float warning,eruption;
void main(){
 vec3 n=normalize(normalW);
 vec3 w=normalize(local+vec3(0.,0.,1.45));w*=w;w*=w;w/=max(.01,w.x+w.y+w.z);
 vec3 p=local*.26;
 float h=texture2D(stone,p.xy).r*w.z+texture2D(stone,p.yz).r*w.x+texture2D(stone,p.xz).r*w.y;
 float d=length(local.xy);
 float cone=(1.-smoothstep(.24,.85,d))*smoothstep(-1.8,-.73,local.z);
 float fissure=(1.-smoothstep(.01,.044,abs(h-.43)))*smoothstep(-2.4,-.55,local.z);
 vec3 glow=mix(vec3(1.,.17,.023),vec3(1.,.71,.18),warning);
 float top=.44+.56*max(0.,dot(n,normalize(vec3(.56,.34,.75))));
 vec3 rock=vec3(.46,.21,.15)*top*(.31+1.8*h);
 rock+=glow*(cone*(.96+eruption)+.62*fissure+.34*warning);
 gl_FragColor=vec4(rock,1.);
}`
const rimVS=common+`
varying vec2 q;
void main(){
 state();q=position.xy;
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
}`
const rimFS=`
uniform float time,radius;
varying float warning,eruption;
varying vec2 q;
void main(){
 float r=length(q),a=atan(q.y,q.x);
 float edge=1.-smoothstep(.045,.14,abs(r-radius));
 float wave=1.-smoothstep(.06,.28,abs(r-radius*warning));
 float blink=step(.01,warning)*(.5+.5*sin(time*14.));
 float ring=edge*(.36+.5*blink+.62*warning)+wave*warning*.65;
 float light=pow(max(0.,1.-r/radius),2.)+(.032+warning*.09+eruption*.18);
 vec3 color=vec3(1.,.19+.36*warning,.04);
 gl_FragColor=vec4(color,light+ring*(.67+.33*step(.22,fract(a*3.82))));
}`
const plumeVS=common+`
varying vec2 q;
void main(){
 state();q=uv;
 vec3 p=position;
 float width=.43+warning*.58+eruption*3.56;
 p.xy*=width*(.92+.12*sin(p.z*.4+time*4.+cycle));
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
}`
const plumeFS=`
varying vec2 q;
varying float warning,eruption;
uniform float time,depth;
void main(){
 float h=abs(q.y*2.-1.),rise=h*9.-time*5.;
 float a=q.x*6.283185;
 float strand=.55+.25*sin(a*12.+sin(rise)*2.)+.20*cos(a*23.+rise);
 float fade=(1.-smoothstep(.14,1.,h))*(1.-.8*h);
 vec3 heat=mix(vec3(1.,.09,.01),vec3(1.,.74,.26),strand*strand);
 gl_FragColor=vec4(heat,(.21+.25*warning+.36*eruption)*fade*strand*depth);
}`

function ventStone(){
  const geometry=new T.IcosahedronGeometry(1,2),p=geometry.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const r=1+.15*Math.sin(x*7+y*8)+.12*Math.cos(z*7+x*17)
    p.setXYZ(i,1.98*x*r,1.72*y*r,-1.58+z*r*1.14)
  }
  geometry.computeVertexNormals()
  return geometry
}

export function createVents(scene){
  const uniforms={time:{value:0},radius:{value:VENT.radius},depth:{value:0},stone:{value:imageTexture('rockMap')}}
  const phases=new T.InstancedBufferAttribute(new Float32Array(count),1)
  const add=(g,vertexShader,fragmentShader,alpha=false)=>{
    const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:alpha?T.DoubleSide:T.FrontSide,
      transparent:alpha,depthWrite:!alpha,blending:alpha?T.AdditiveBlending:T.NormalBlending})
    material.forceSinglePass=true
    const batch=new T.InstancedMesh(g.setAttribute('cycle',phases),material,count)
    batch.visible=false;batch.frustumCulled=false;scene.add(batch)
    return batch
  }
  const stone=add(ventStone(),stoneVS,stoneFS)
  const halo=add(new T.CircleGeometry(VENT.radius+.15,56),rimVS,rimFS,true)
  const jet=add(new T.CylinderGeometry(1,1,40,24,4,true).rotateX(Math.PI/2),plumeVS,plumeFS,true)
  const fields=[stone,halo,jet],pose=new T.Matrix4()
  return {
    settle(vents){
      for(const [i,o] of vents.entries()){
        pose.makeRotationZ(o.phase);pose.setPosition(o.x,o.y,0)
        for(const m of fields)m.setMatrixAt(i,pose)
        phases.setX(i,o.phase)
      }
      phases.needsUpdate=true
      for(const m of fields){m.count=vents.length;m.visible=!!vents.length;m.instanceMatrix.needsUpdate=true}
    },
    update(t,k){
      uniforms.time.value=t;uniforms.depth.value=k
      jet.visible=jet.count>0&&k>.3
    }
  }
}
