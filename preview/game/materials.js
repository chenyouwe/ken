import * as T from 'three'
import {sky} from './calendar.js'
// Shared daylight for the town and its vegetation, in world space.
export const light={night:{value:0},glow:{value:0},lamp:{value:new T.Vector3(.4,.5,.75)},up:{value:new T.Vector3(0,0,1)},clock:{value:0}}
export const SUN=new T.Vector3(-.5,.46,.73).normalize()
// time is the part of the day that has passed. The sun crosses the sky and
// leaves a low, cool moon behind.
export function setLight(at,time=.4){
  const n=new T.Vector3(...at),{night,glow}=sky(time),arc=Math.max(-1,Math.min(1,(time-.4)/.4))
  light.up.value.copy(n);light.night.value=night;light.glow.value=glow
  light.lamp.value.copy(SUN).addScaledVector(n,-SUN.dot(n)).normalize().applyAxisAngle(n,-arc*.9)
    .addScaledVector(n,.95-.5*arc*arc*(1-night)).normalize()
}
export const haze=`
uniform float night,glow;
vec3 distant(vec3 col,vec3 at){
  float d=distance(cameraPosition,at);
  vec3 air=mix(mix(vec3(.34,.44,.54),vec3(.62,.43,.34),glow*.75),vec3(.05,.075,.135),night);
  return mix(col,air,.72*smoothstep(.09,.62,d));
}`
const hash=`float hash(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*43.7);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}`
// tint.a marks the surface: 0 emits light, above 8 is glazed facade,
// anything else is a metal or concrete panel with that texture density.
export const cityMaterial=new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:light,
  extensions:{derivatives:true},
  vertexShader:`attribute vec4 tint;varying vec4 albedo;varying vec3 world,norm,local,face;
  void main(){albedo=tint;local=position;face=normal;vec4 w=modelMatrix*vec4(position,1.);
   norm=normalize(mat3(modelMatrix)*normal);world=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform vec3 lamp,up;uniform float clock;varying vec4 albedo;varying vec3 world,norm,local,face;
  ${haze}${hash}
  void main(){
   vec3 n=normalize(norm),v=normalize(cameraPosition-world);if(dot(n,v)<0.)n=-n;
   if(albedo.a==0.){gl_FragColor=vec4(distant(albedo.rgb*mix(1.,1.32,night),world),1.);return;}
   float side=abs(face.x)>abs(face.y)?local.y:local.x,wall=1.-smoothstep(.4,.7,abs(face.z));
   vec3 base=albedo.rgb;float gloss=.25,sparkle=0.;vec3 glow_=vec3(0.);
   // Weathering: broad stains, vertical streaks and panel seams.
   vec2 skin=mix(local.xy,vec2(side,local.z),wall)+40.;
   float stain=soft(skin*2.3)*.6+soft(skin*7.)*.4,grain=soft(skin*46.);
   float streak=soft(vec2(side*21.+40.,local.z*1.3+9.));
   vec2 seam=abs(fract(vec2(side*2.6,local.z*2.2))-.5);
   vec2 thin=fwidth(vec2(side*2.6,local.z*2.2));
   float joint=max(smoothstep(.5-.03-thin.x,.5,seam.x),smoothstep(.5-.03-thin.y,.5,seam.y))*(1.-smoothstep(.1,.5,max(thin.x,thin.y)));
   base*=.84+.52*stain+.16*grain-.26*streak*wall-.3*joint;
   if(albedo.a>8.&&wall>.5){
     vec2 grid=vec2(side*13.,local.z*10.5),w=fwidth(grid),cell=floor(grid),f=fract(grid);
     float seed=hash(cell+floor(local.yx*.6)*17.+face.xy*5.),floorLit=hash(vec2(cell.y,floor(local.x*.7)+floor(local.y*.7)*9.));
     float frame=smoothstep(.06,.12+w.x,f.x)*(1.-smoothstep(.88-w.x,.94,f.x))*smoothstep(.2,.26+w.y,f.y)*(1.-smoothstep(.82-w.y,.88,f.y));
     float far=smoothstep(.35,1.1,max(w.x,w.y));frame=mix(frame,.55,far);
     float on=mix(step(mix(.72,.56,night),seed*.72+floorLit*.4),.34,far);
     vec3 warm=mix(vec3(1.,.66,.34),vec3(1.,.86,.66),hash(cell+3.));
     vec3 tone=floorLit>.93?vec3(.25,.9,1.):floorLit<.05?vec3(1.,.22,.55):warm;
     base=mix(base,vec3(.06,.085,.11),frame);
     glow_=tone*on*frame*(.55+.75*hash(cell+9.))*(.82+.18*smoothstep(.2,.8,f.y));
     gloss=mix(gloss,.95,frame);
   }
   float sun=max(dot(n,lamp),0.),sky=.5+.5*dot(n,up),fres=pow(1.-max(dot(n,v),0.),4.);
#ifdef OPEN
   float ground=1.;
#else
   float ground=smoothstep(0.,.75,local.z);
#endif
   vec3 ambient=mix(vec3(.10,.09,.125),vec3(.25,.31,.42),sky)*mix(.5,1.,ground);
   vec3 beam=mix(mix(vec3(1.2,.95,.72),vec3(1.35,.68,.34),glow),vec3(.16,.21,.36),night);
   ambient=mix(ambient,ambient*vec3(.34,.40,.62),night);glow_=glow_*mix(.8,1.5,night);
   vec3 col=base*(ambient+beam*sun*.78);
   vec3 r=reflect(-v,n);float horizon=pow(1.-abs(dot(r,up)),5.);
   vec3 env=mix(vec3(.09,.1,.12),vec3(.36,.47,.6),smoothstep(-.1,.6,dot(r,up)))+vec3(.5,.34,.2)*horizon*(1.-night);env*=mix(1.,.3,night);
   col+=env*gloss*(.06+.6*fres)+beam*pow(max(dot(n,normalize(lamp+v)),0.),60.)*gloss*.7;
   // Light spilling up from the streets.
#ifndef OPEN
   col+=mix(vec3(.03,.17,.21),vec3(.25,.04,.14),soft(local.xy*.55+20.))*mix(.7,2.1,night)*(1.-smoothstep(0.,.9,local.z))*wall;
#endif
   gl_FragColor=vec4(distant(col+glow_,world),1.);
  }`})
// Long structures have no local ground plane to be shaded against.
export const railMaterial=cityMaterial.clone()
railMaterial.uniforms=light;railMaterial.defines={OPEN:1}
// A single flat projection. The stencil stops overlaps from darkening twice.
const shadow=new T.ShaderMaterial({
  uniforms:{lean:{value:new T.Vector2(.6,.3)},night:light.night},transparent:true,depthWrite:false,
  stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc,stencilZPass:T.ReplaceStencilOp,
  vertexShader:`uniform vec2 lean;void main(){float z=max(position.z-.09,0.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy+lean*z,.09,1.);}`,
  fragmentShader:`uniform float night;void main(){gl_FragColor=vec4(.012,.018,.035,.5-.3*night);}`})
export function castShadow(mesh){
  const m=new T.Mesh(mesh.geometry,shadow);m.frustumCulled=false;m.renderOrder=1
  mesh.add(m);return m
}
export function aimShadow(quaternion){
  const l=light.lamp.value.clone().applyQuaternion(quaternion.clone().invert())
  shadow.uniforms.lean.value.set(-l.x/Math.max(.35,l.z),-l.y/Math.max(.35,l.z))
}
// Advertising boards draw abstract glyph columns, so they carry no real brand.
export function hologram(w,h,color,seed){
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock:light.clock,color:{value:new T.Color(color)},seed:{value:seed},ratio:{value:h/w}},
    vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 color;uniform float clock,seed,ratio;varying vec2 q;${hash}
    void main(){vec2 p=q*vec2(4.,4.*ratio);vec2 c=floor(p),f=fract(p);
     float page=floor(clock*.22+seed);
     vec2 b=floor(f*5.);float glyph=step(.5,hash(c*7.+b+page))*step(.5,b.x+b.y)*step(b.x,3.5)*step(b.y,3.5);
     float ring=smoothstep(.05,.0,abs(length((q-vec2(.5,.72))*vec2(1.,ratio))-.3))+smoothstep(.17,.13,length((q-vec2(.5,.72))*vec2(1.,ratio)));
     float art=q.y>.52?ring:glyph*step(.08,q.x)*step(q.x,.92);
     float edge=step(min(min(q.x,1.-q.x),min(q.y,1.-q.y)*ratio),.025);
     float scan=.78+.22*sin(q.y*150.-clock*5.);
     gl_FragColor=vec4(color*(art*.95+edge+.13)*scan,1.);}`}))
  m.rotation.x=Math.PI/2
  return m
}
export const glass=new T.ShaderMaterial({
  uniforms:light,transparent:true,depthWrite:false,
  vertexShader:`varying vec3 n,w;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:`uniform vec3 lamp;varying vec3 n,w;void main(){vec3 v=normalize(cameraPosition-w);float f=pow(1.-abs(dot(normalize(n),v)),2.4);
   float s=pow(max(dot(normalize(n),normalize(lamp+v)),0.),90.);gl_FragColor=vec4(vec3(.42,.68,.74)*(.35+f)+s,.12+.55*f+s);}`})
// Trees: a tapered trunk and stacked, irregular crowns.
function treeGeometry(){
  const pos=[],nor=[],kind=[]
  const cone=(z0,z1,r0,r1,k,twist)=>{for(let i=0;i<7;i++){
    const a=(i+twist)*Math.PI*2/7,b=(i+1+twist)*Math.PI*2/7,p=(t,r,z)=>[Math.cos(t)*r,Math.sin(t)*r,z]
    const q=[p(a,r0,z0),p(b,r0,z0),p(b,r1,z1),p(a,r1,z1)],m=(a+b)/2,slope=(r0-r1)/(z1-z0),l=Math.hypot(1,slope)
    for(const j of [0,1,2,0,2,3]){pos.push(...q[j]);nor.push(Math.cos(m)/l,Math.sin(m)/l,slope/l);kind.push(k)}
  }}
  cone(0,.34,.045,.03,0,0)
  cone(.2,.46,.12,.27,1,.1);cone(.46,.74,.27,.19,1,.1);cone(.74,1,.19,.02,1,.4)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('kind',new T.Float32BufferAttribute(kind,1))
  return g
}
const foliage=new T.ShaderMaterial({uniforms:light,
  vertexShader:`attribute float kind;varying float k,shade;varying vec3 n,w;
  void main(){k=kind;vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
   shade=.6*fract(sin(dot(instanceMatrix[3].xyz,vec3(1289.,783.,3719.)))*437.)+position.z*.7;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:`uniform vec3 lamp,up;varying float k,shade;varying vec3 n,w;${haze}${hash}
  void main(){vec3 leaf=mix(vec3(.07,.15,.06),vec3(.26,.36,.11),shade*.6);vec3 c=mix(vec3(.12,.09,.065),leaf*(.62+.76*soft(w.xy*2600.+w.z*1900.)),k);
   vec3 m=normalize(n);c*=mix(vec3(.42,.5,.56),vec3(.17,.23,.38),night)+mix(mix(vec3(1.5,1.28,.95),vec3(1.6,.86,.45),glow),vec3(.30,.39,.62),night)*max(dot(m,lamp)*.7+.25,0.);gl_FragColor=vec4(distant(c,w),1.);}`})
export function forest(count){
  const m=new T.InstancedMesh(treeGeometry(),foliage,count)
  m.frustumCulled=false;m.count=0
  return m
}
