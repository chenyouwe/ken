import * as G from '../render/index.js'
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
 gl_Position=projection*worldView*instanceMatrix*vec4(position,1.);
}`
const stoneFS=`
uniform sampler2D stone;
varying vec3 local,normalW;
varying float warning,eruption;
void main(){
 vec3 n=normalize(normalW);
 vec3 w=n;w*=w;w*=w;w/=max(.01,w.x+w.y+w.z);
 vec3 p=local*.26;
 float h=texture2D(stone,p.xy).r*w.z+texture2D(stone,p.yz).r*w.x+texture2D(stone,p.xz).r*w.y;
 float d=length(local.xy);
 float cone=(1.-smoothstep(.24,.85,d))*smoothstep(-1.8,-.73,local.z);
 float fissure=(1.-smoothstep(.012,.046,abs(h-.43)))*(1.-smoothstep(.057,.28,fwidth(h)))*smoothstep(-2.4,-.55,local.z);
 vec3 glow=mix(vec3(1.,.17,.023),vec3(1.,.71,.18),warning);
 float top=.44+.56*max(0.,dot(n,normalize(vec3(.56,.34,.75))));
 vec3 rock=vec3(.41,.21,.19)*top*(.31+1.8*h);
 rock+=glow*(cone*(.96+eruption)+.54*fissure+.19*warning);
 gl_FragColor=vec4(rock,1.);
}`
const rimVS=common+`
varying vec2 q;
void main(){
 state();q=position.xy;
 gl_Position=projection*worldView*instanceMatrix*vec4(position,1.);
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
 float h=abs(p.z)*.05;
 float width=.36+warning*.57+eruption*3.51;
 float drift=cycle+p.z*.72-time*2.96;
 float curl=sin(drift+q.x*18.8496)*.15+.09*cos(2.1*drift+q.x*37.699112);
 p.xy*=width*(.46+.53*smoothstep(.02,.51,h)+curl);
 p.xy+=min(1.,width*.31)*h*vec2(2.1*cos(drift*.53),1.54*sin(drift*.4));
 gl_Position=projection*worldView*instanceMatrix*vec4(p,1.);
}`
const plumeFS=`
varying vec2 q;
varying float warning,eruption;
uniform float time,depth;
uniform sampler2D stone;
void main(){
 float h=abs(q.y*2.-1.),rise=h*9.-time*5.;
 float a=q.x*6.283185;
 vec2 flow=vec2(q.x*2.+.1*sin(rise*1.3),h*2.-time*.82);
 float wisps=texture2D(stone,flow).r;
 float strand=clamp(.31+.21*sin(a*8.+rise)+.11*cos(a*19.-rise)+.91*(wisps-.31),0.,1.);
 float fade=1.-smoothstep(.025,1.,h+.26*(wisps-.43));
 vec3 heat=mix(vec3(1.,.079,.022),vec3(1.,.82,.33),strand*strand);
 gl_FragColor=vec4(heat,(.21+.28*warning+.34*eruption)*fade*strand*depth);
}`

function ventStone(){
  const geometry=G.ico(1,2),p=geometry.attributes.position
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
  const phases=new G.Stream(new Float32Array(count),1,true)
  const add=(g,vertexShader,fragmentShader,alpha=false)=>{
    const material=new G.Surface({uniforms,vertexShader,fragmentShader,side:alpha?G.Both:G.Outside,
      transparent:alpha,depthWrite:!alpha,blending:alpha?G.Add:G.Over})
    const batch=new G.Batch(g.setAttribute('cycle',phases),material,count)
    batch.visible=false;batch.alwaysSelectAsActiveMesh=true;scene.add(batch)
    return batch
  }
  const stone=add(ventStone(),stoneVS,stoneFS)
  const halo=add(G.disc(VENT.radius+.15,56),rimVS,rimFS,true)
  const jet=add(G.cylinder(1,1,40,20,14,true).rotateX(Math.PI/2),plumeVS,plumeFS,true)
  const fields=[stone,halo,jet],pose=new G.Matrix()
  return {
    settle(vents){
      for(const [i,o] of vents.entries()){
        G.Matrix.RotationZToRef(o.phase,pose);pose.setTranslationFromFloats(o.x,o.y,0)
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
