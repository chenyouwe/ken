import * as G from '../render/index.js'
// Shared daylight for the town and its vegetation, in townPos space.
export const light={lamp:{value:new G.V3(.4,.5,.75)},up:{value:new G.V3(0,0,1)},clock:{value:0}}
export const SUN=new G.V3(-.5,.46,.73).normalize()
// It is late morning everywhere on the planet, at any time.
export function setLight(at){
  const n=new G.V3(...at)
  light.up.value.copyFrom(n)
  light.lamp.value.copyFrom(SUN).addScaledVector(n,-SUN.dot(n)).normalize().addScaledVector(n,.95).normalize()
}
export const haze=`
vec3 distant(vec3 col,vec3 at){
  float d=distance(cameraPosition,at);
  return mix(col,vec3(.34,.44,.54),.72*smoothstep(.09,.62,d));
}`
const hash=`float hash(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*43.7);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}`
// tint.a marks the surface: 0 emits light, above 8 is glazed facade,
// anything else is a metal or concrete panel with that texture density.
export const cityMaterial=new G.Surface({
  side:G.Both,uniforms:light,
  extensions:{derivatives:true},
  vertexShader:`attribute vec4 tint;varying vec4 albedo;varying vec3 townPos,norm,local,face;
  #ifdef BEND
  uniform float bend;
#endif
  void main(){albedo=tint;local=position;face=normal;
   mat4 basis=world;
#ifdef INSTANCES
   basis=world*instanceMatrix;
#endif
   vec3 seat=position;
#ifdef BEND
   seat.z-=dot(seat.xy,seat.xy)*bend;
#endif
   vec4 w=basis*vec4(seat,1.);
   norm=normalize(mat3(basis)*normal);townPos=w.xyz;gl_Position=projection*view*w;}`,
  fragmentShader:`uniform vec3 lamp,up;uniform float clock;
#ifdef BEND
  uniform float lift;
#endif
  varying vec4 albedo;varying vec3 townPos,norm,local,face;
  ${haze}${hash}
  void main(){
   vec3 n=normalize(norm),v=normalize(cameraPosition-townPos);if(dot(n,v)<0.)n=-n;
   if(albedo.a==0.){
#ifdef BEND
     gl_FragColor=vec4(mix(distant(albedo.rgb,townPos),albedo.rgb*1.5,lift),1.);return;
#endif
     gl_FragColor=vec4(distant(albedo.rgb,townPos),1.);return;}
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
     float on=mix(step(.72,seed*.72+floorLit*.4),.34,far);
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
   vec3 ambient=mix(vec3(.18,.19,.235),vec3(.40,.53,.68),sky)*mix(.62,1.,ground);
   vec3 beam=vec3(1.26,1.08,.86);
   glow_*=.8;
   vec3 col=base*(ambient+beam*sun*.86);
   vec3 r=reflect(-v,n);float horizon=pow(1.-abs(dot(r,up)),5.);
   vec3 env=mix(vec3(.09,.1,.12),vec3(.45,.61,.79),smoothstep(-.1,.6,dot(r,up)))+vec3(.5,.34,.2)*horizon;
   col+=env*gloss*(.11+.65*fres)+beam*pow(max(dot(n,normalize(lamp+v)),0.),60.)*gloss*.7;
   // Light spilling up from the streets.
#ifndef OPEN
   col+=mix(vec3(.03,.17,.21),vec3(.25,.04,.14),soft(local.xy*.55+20.))*.7*(1.-smoothstep(0.,.9,local.z))*wall;
#endif
#ifdef BEND
   // From orbit a city has to read against forest, sand and sea alike, so
   // the air is thin here, roofs are pale and the windows burn warm.
   vec3 plain=distant(col+glow_,townPos);
   col=mix(col*1.5+vec3(.05,.055,.06),distant(col,townPos),.12)+(albedo.a>8.?vec3(1.,.6,.26)*(.14+.3*wall):vec3(0.));
   gl_FragColor=vec4(mix(plain,col+glow_*1.1,lift),1.);
#else
   gl_FragColor=vec4(distant(col+glow_,townPos),1.);
#endif
  }`})
// Long structures have no local ground plane to be shaded against.
// A swollen silhouette follows the curve of the planet beneath it.
export function orbitMaterial(){
  const m=cityMaterial.clone();m.uniforms={...light,bend:{value:0},lift:{value:0}};m.defines={BEND:1}
  return m
}
export const railMaterial=cityMaterial.clone()
railMaterial.uniforms=light;railMaterial.defines={OPEN:1}
// A single flat projection. The stencil stops overlaps from darkening twice.
const shadow=new G.Surface({
  uniforms:{lean:{value:new G.Vector2(.6,.3)}},transparent:true,depthWrite:false,
  stencilWrite:true,
  vertexShader:`uniform vec2 lean;void main(){float z=max(position.z-.09,0.);vec4 p=vec4(position.xy+lean*z,.09,1.);
#ifdef INSTANCES
    p=instanceMatrix*p;
#endif
    gl_Position=projection*worldView*p;}`,
  fragmentShader:`void main(){gl_FragColor=vec4(.012,.018,.035,.5);}`})
export function castShadow(mesh){
  const m=new G.Body(mesh.shape,shadow);m.alwaysSelectAsActiveMesh=true;m.alphaIndex=1
  mesh.add(m);return m
}
// The same flat projection for many copies of one building.
export function shadeBatch(batch){
  const m=new G.Batch(batch.shape,shadow,batch.instanceMatrix.count)
  m.instanceMatrix=batch.instanceMatrix;m.alphaIndex=1;m.isPickable=false;m.count=0
  batch.add(m);return m
}
export function aimShadow(quaternion){
  const l=light.lamp.value.clone().applyQuaternion(quaternion.clone().invert())
  shadow.uniforms.lean.value.set(-l.x/Math.max(.35,l.z),-l.y/Math.max(.35,l.z))
}
// Advertising boards draw abstract glyph columns, so they carry no real brand.
export function hologram(w,h,color,seed){
  const m=new G.Body(G.sheet(w,h),new G.Surface({
    side:G.Both,transparent:true,depthWrite:false,blending:G.Add,
    uniforms:{clock:light.clock,color:{value:G.rgb(color)},seed:{value:seed},ratio:{value:h/w}},
    vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=projection*worldView*vec4(position,1.);}`,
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
export const glass=new G.Surface({
  uniforms:light,transparent:true,depthWrite:false,
  vertexShader:`varying vec3 n,w;void main(){n=normalize(mat3(world)*normal);vec4 p=world*vec4(position,1.);w=p.xyz;gl_Position=projection*view*p;}`,
  fragmentShader:`uniform vec3 lamp;varying vec3 n,w;void main(){vec3 v=normalize(cameraPosition-w);float f=pow(1.-abs(dot(normalize(n),v)),2.4);
   float s=pow(max(dot(normalize(n),normalize(lamp+v)),0.),90.);gl_FragColor=vec4(vec3(.42,.68,.74)*(.35+f)+s,.12+.55*f+s);}`})
// Share a handful of asymmetric leaf clumps across an entire woodland.
// Outlying trees get a single rounded crown, parks use two extra branches.
function treeGeometry(far){
  const pos=[],nor=[],kind=[]
  const point=(x,y,z)=>new G.V3(x,y,z)
  function tri(a,b,c,k){
    const normal=b.clone().subtractInPlace(a).cross(c.clone().subtractInPlace(a)).normalize()
    for(const v of [a,b,c]){pos.push(v.x,v.y,v.z);nor.push(normal.x,normal.y,normal.z);kind.push(k)}
  }
  const base=i=>point(.061*Math.cos(i*Math.PI*.5),.061*Math.sin(i*Math.PI*.5),-.11)
  const root=point(.035,.016,.74)
  for(let i=0;i<4;i++)tri(base(i),base(i+1),root,0)
  function crown(x,y,z,r,h,n,turn,low){
    const ring=(i,k)=>{
      const a=i*2*Math.PI/n+turn+k*.41
      const v=r*(1+.095*Math.sin(i*4.3+turn))*(k?.67:1)
      return point(x+Math.cos(a)*v,y+Math.sin(a)*v,z+h*((k?.56:-.27)+.12*Math.sin(i*3.7+turn)))
    }
    const foot=point(x,y,z-h*.82),top=point(x+r*.13,y-r*.08,z+h)
    for(let i=0;i<n;i++){
      const j=(i+1)%n,a=ring(i,0),b=ring(j,0)
      tri(foot,b,a,.81)
      if(low){tri(a,b,top,.98);continue}
      const c=ring(i,1),d=ring(j,1)
      tri(a,b,c,.92);tri(b,d,c,.94);tri(c,d,top,1)
    }
  }
  crown(.016,0,.645,far?.381:.316,.413,far?5:7,.13,false)
  if(!far){
    crown(-.21,.046,.57,.231,.281,5,2.82,true)
    crown(.164,-.16,.54,.229,.278,5,.53,true)
    crown(.14,.18,.637,.198,.247,5,1.3,true)
  }
  return new G.Shape().channel('position',pos,3).channel('normal',nor,3).channel('kind',kind,1)
}
const foliage=new G.Surface({uniforms:light,
  vertexShader:`attribute float kind;
  varying vec3 tint,w;
  varying vec2 leaf;
  uniform vec3 lamp;
  void main(){
    mat4 basis=world*instanceMatrix;
    float hue=fract(sin(dot(instanceMatrix[3].xyz,vec3(1289.,783.,3719.)))*437.);
    float pine=smoothstep(.49,.85,fract(5.2*hue));
    vec3 local=position;
    local.xy*=1.+pine*(.44-1.13*local.z);
    local.z*=.87+.25*hue+.34*pine;
    vec4 p=basis*vec4(local,1.);
    vec3 normalAt=normalize(mat3(basis)*normal);
    float sun=max(0.,dot(normalAt,lamp)*.88+.12);
    vec3 bark=vec3(.265,.174,.108);
    vec3 green=mix(vec3(.058,.313,.221),vec3(.404,.567,.182),hue);
    green=mix(green,vec3(.78,.45,.13),smoothstep(.9,.993,hue));
    green*=.45+.69*position.z;
    leaf=vec2(position.x+position.y*.73,position.z-.38*position.y)+hue;
    tint=mix(bark,green,kind)*(vec3(.51,.64,.72)+vec3(.95,.91,.66)*sun);
    w=p.xyz;gl_Position=projection*view*p;
  }`,
  fragmentShader:`varying vec3 tint,w;varying vec2 leaf;
  ${haze}${hash}
  void main(){
    float grain=.9+.28*soft(leaf*15.);
    gl_FragColor=vec4(distant(tint*grain,w),1.);
  }`})

export function forest(count,far=false){
  const m=new G.Batch(treeGeometry(far),foliage,count)
  m.alwaysSelectAsActiveMesh=true;m.count=0
  return m
}
// One soft contact shadow per tree. The shadow moves along the local
// tangent toward the shade, including when viewed close to the poles.
export function groveShade(woods){
  const mat=new G.Surface({uniforms:light,transparent:true,depthWrite:false,
    vertexShader:`uniform vec3 lamp; varying vec2 q;
    void main(){
      q=position.xy;
      mat4 m=world*instanceMatrix;
      vec4 w=m*vec4(position.xy,.126,1.);
      vec3 up=normalize(m[2].xyz);
      w.xyz-=(lamp-dot(lamp,up)*up)*length(m[2].xyz)*.46;
      gl_Position=projection*view*w;
    }`,
    fragmentShader:`varying vec2 q;
    void main(){gl_FragColor=vec4(.009,.044,.038,.59*(1.-smoothstep(.016,.39,dot(q,q))));}`})
  const m=new G.Batch(G.sheet(1.29,1.29),mat,woods.instanceMatrix.count)
  m.instanceMatrix=woods.instanceMatrix
  m.count=0;m.isPickable=false
  return m
}

// One soft, projected contact patch per tree. Reuse the directional light
// already computed for the city, including when the planet is rotated.
const canopyShade=new G.Surface({
  uniforms:shadow.uniforms,transparent:true,depthWrite:false,
  vertexShader:`uniform vec2 lean;varying vec2 q;
  void main(){
    q=position.xy;
    float h=length(instanceMatrix[2].xyz);
    vec3 base=instanceMatrix[3].xyz;
    base.xy+=h*(q+lean*(.32+dot(q,lean)*.34));base.z+=.016;
    gl_Position=projection*worldView*vec4(base,1.);
  }`,
  fragmentShader:`varying vec2 q;void main(){
    gl_FragColor=vec4(.012,.05,.045,.52*(1.-smoothstep(.035,.32,dot(q,q))));
  }`
})
export function treeShadows(trees){
  const m=new G.Batch(G.sheet(1.18,1.18),canopyShade,trees.count)
  m.instanceMatrix.array.set(trees.instanceMatrix.array.subarray(0,trees.count*16))
  m.alwaysSelectAsActiveMesh=true;m.alphaIndex=1
  return m
}
