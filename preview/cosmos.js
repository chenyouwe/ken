import * as T from 'three'
import {glow,line} from './machinery.js'
import {field,noise as random} from './game/terrain.js'
import {haze,light} from './game/materials.js'

const noiseMap=new T.DataTexture(field,256,256,T.RGBAFormat)
noiseMap.minFilter=noiseMap.magFilter=T.LinearFilter
noiseMap.wrapS=noiseMap.wrapT=T.RepeatWrapping;noiseMap.needsUpdate=true
const noise=`
uniform sampler2D dataTex;
uniform float t;
float tex(vec3 p){
 vec3 a=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 vec2 uv=a.xy+u.xy+vec2(37.,17.)*a.z;
 vec2 h=texture2D(dataTex,(uv+.5)/256.).xy;
 return mix(h.x,h.y,u.z);
}
const mat3 turn=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float fb(vec3 p){
 float x=.51*tex(p);
 p=turn*p*2.03+1.;x+=.25*tex(p);
 p=turn*p*2.11+2.;x+=.128*tex(p);
 p=turn*p*2.06+3.;x+=.066*tex(p);
 p=turn*p*2.04+4.;x+=.036*tex(p);
 p=turn*p*2.10+5.;x+=.018*tex(p);
 return x;
}
`
const uniforms={night:light.night,glow:light.glow,lampNear:light.lamp,sunward:{value:new T.Vector3(-.82,.69,-.13).normalize()},offset:{value:new T.Vector3(3,7,1)},levels:{value:new T.Vector4(.5,.52,.48,.5)},near:{value:0},growth:{value:1},spin:{value:0},dataTex:{value:noiseMap},t:{value:0}}
const vertex=`varying vec3 p,relief;varying vec4 land;varying float tall;
#ifdef GROUND
attribute vec4 biome;attribute float altitude;
#endif
 void main(){p=position;relief=normal;
#ifdef GROUND
 land=biome;tall=altitude;
#else
 land=vec4(0.);tall=0.;
#endif
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
// The same recipe as fields() in game/terrain.js. The ground mesh receives
// exact values per vertex, so this only colours the view from orbit.
const terrain=`
uniform float growth,spin,near;
uniform vec3 offset,sunward,lampNear;uniform vec4 levels;
varying vec3 p,relief;varying vec4 land;varying float tall;
${haze}
float fl(vec3 p){
 float x=.57*tex(p);p=turn*p*2.03+1.;x+=.285*tex(p);p=turn*p*2.11+2.;return x+.145*tex(p);
}
vec4 fields(vec3 n,out float h){
 float inland=(fb(n*1.9+offset)-levels.x)/.13,k=clamp(inland,0.,1.);
 float b=fl(n*3.1+offset+vec3(11.,3.,5.));
 float basin=smoothstep(levels.y+.035,levels.y+.075,b);
 float ridge=(1.-smoothstep(.004,.05,abs(b-levels.y)+.055*(tex(n*33.+offset+vec3(4.,8.,1.))-.5)))*smoothstep(.2,.6,k)*smoothstep(.36,.5,fl(n*5.3+offset+vec3(9.,2.,6.)));
 float water=fl(n*2.4+offset+vec3(5.,19.,2.))+.1*basin;
 float mesa=(1.-smoothstep(levels.z-.02,levels.z+.015,water))*smoothstep(.25,.5,k)*(1.-ridge);
 float canyon=(1.-smoothstep(.007,.02,abs(fl(n*3.6+offset+vec3(23.,7.,13.))-levels.w)))*mesa;
 vec3 fold=vec3(1.)-abs(2.*vec3(tex(n*19.+offset+vec3(2.,9.,4.)),tex(n*43.+offset+vec3(6.,2.,8.)),tex(n*97.+offset+vec3(1.,7.,5.)))-1.);fold*=fold;
 h=inland<=0.?0.:.0007+.0028*smoothstep(0.,.5,k)*(1.-.5*basin)+.0072*(mesa-canyon)+ridge*(.0012+.0115*fold.x+.0078*fold.y*(.35+fold.x)+.003*fold.z);
 return vec4(inland,water-levels.z,ridge,canyon);
}
void main(){
 vec3 n=normalize(p),v=normalize(cameraPosition-p),l=sunward;
 float sun=dot(n,l),day=smoothstep(-.2,.55,sun),rim=1.-clamp(dot(n,normalize(cameraPosition-n)),0.,1.);
 day=max(day,near*.86);
 vec3 g=n;g.xz=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*n.xz;
 float h=tall;vec4 f=land;
#ifdef GROUND
 float exact=smoothstep(.3,.6,near);
#else
 float exact=0.;
#endif
 if(exact<1.){float h2;vec4 f2=fields(g,h2);f=mix(f2,f,exact);h=mix(h2,h,exact);}
 float mid=fb(g*46.+offset),fine=near>0.?mix(.5,tex(g*1900.)*.6+tex(g*4700.)*.4,near):.5;
 vec3 slope=normalize(relief);
 float flatness=dot(slope,n),craggy=f.z*smoothstep(.0035,.009,h);
 vec3 chip=vec3(tex(g*330.),tex(g*330.+7.),tex(g*330.+15.))+.6*vec3(tex(g*910.),tex(g*910.+5.),tex(g*910.+11.))-.8;
 slope=normalize(slope+chip*(craggy*1.15+smoothstep(.05,.2,1.-flatness)*.35)*(.25+.75*near));
 float steep=1.-clamp(dot(slope,n)*.5+flatness*.5,0.,1.);
 // Vegetation, dry plateau, exposed rock and snow.
 float wood=smoothstep(.03,.12,f.y+(mid-.5)*.16);
 vec3 meadow=mix(vec3(.19,.27,.095),vec3(.42,.46,.19),mid*.7+fine*.45);
 vec3 trees=mix(vec3(.06,.13,.055),vec3(.17,.26,.09),mid*.5+fine*.6);
 vec3 green=mix(meadow,trees,wood);
 float band=fract(h*620.+mid*.35);
 vec3 clay=mix(vec3(.43,.235,.135),vec3(.67,.47,.30),smoothstep(.25,.75,band)*.55+fine*.45);
 vec3 sand=mix(vec3(.53,.38,.24),vec3(.70,.55,.38),mid*.6+fine*.5);
 vec3 dry=mix(sand,clay,smoothstep(.006,.04,steep)+f.w*.7);
 vec3 soil=mix(dry,green,smoothstep(-.025,.02,f.y+(mid-.5)*.05));
 vec3 rock=mix(vec3(.17,.155,.145),vec3(.50,.455,.41),fine*.7+mid*.5)*(.8+.4*tex(g*vec3(420.,420.,420.)+mid*3.));
 soil=mix(soil,rock,clamp(f.z*smoothstep(.006,.0105,h+(mid-.5)*.012+steep*.02)+smoothstep(.12,.28,steep)*(1.-f.w),0.,1.));
 float cap=smoothstep(.0135,.0175,h+(mid-.5)*.02+(fine-.5)*.003)*f.z+smoothstep(.86,.93,abs(n.y)+(mid-.5)*.12);
 soil=mix(soil,vec3(.74,.79,.85),clamp(cap*(1.-smoothstep(.13,.26,steep)),0.,1.));
 float beach=1.-smoothstep(.02,.07,f.x+(mid-.5)*.03);
 soil=mix(soil,vec3(.72,.63,.47)*(.8+.35*fine),beach);
 // Water: shelf, deep ocean, moving ripples and a line of surf.
 float depth=clamp(-f.x/1.5,0.,1.);
 vec3 water=mix(vec3(.10,.40,.42),vec3(.012,.085,.17),smoothstep(0.,.55,depth));
 vec3 ripple=vec3(tex(g*2600.+t*.6),tex(g*2600.+vec3(9.,t*.7,4.)),tex(g*3100.-t*.5))-.5;
 vec3 wn=normalize(n+ripple*.16*near);
 vec3 lamp=normalize(mix(l,lampNear,near));
 float fres=pow(1.-max(dot(wn,v),0.),4.);
 water=mix(water,vec3(.36,.48,.58),fres*.6*near)*mix(1.,mix(1.,.2,night),near)+mix(vec3(1.,.88,.7),mix(mix(vec3(1.,.88,.7),vec3(1.4,.7,.35),glow),vec3(.35,.42,.55),night),near)*pow(max(dot(reflect(-lamp,wn),v),0.),mix(38.,110.,near))*mix(.55,.9,near);
 float surf=smoothstep(-.045,-.008,f.x+.012*sin(t*1.1+mid*30.))*near;
 water=mix(water,vec3(.8,.88,.88)*mix(1.,.3,night*near),surf*.55);
 float shore=smoothstep(-.006,.006,f.x);
 float lit=max(dot(slope,lamp),0.);
 vec3 bright=mix(vec3(.10,.12,.16)+vec3(1.12,1.04,.95)*day*clamp(lit/max(dot(n,lamp),.25),.25,1.45),mix(vec3(.33,.40,.48),vec3(.15,.20,.34),night)+mix(mix(vec3(1.28,1.05,.82),vec3(1.42,.76,.42),glow),vec3(.25,.33,.54),night)*lit,near);
 vec3 col=mix(water*mix(.05+1.05*day,1.,near),soil*bright,shore);
 if(near<1.){
  // Wind-sheared clouds.
  vec3 q=turn*g*7.+vec3(t*.004,0.,0.);q+=vec3(1.6,-1.3,.99)*fb(q*.57);q.y+=sin(q.x*1.2+q.z)*.44;
  float cloud=smoothstep(.47,.76,fb(q*vec3(1.,2.4,1.)))*(1.-near);
  float cities=fb(g*19.+offset+vec3(19.,0.,2.)),cluster=smoothstep(.54,.72,cities);
  float window=smoothstep(.42,.82,texture2D(dataTex,g.xy*3.+g.z*.67).z)*2.+.09;
  float links=(1.-smoothstep(0.,.02,abs(tex(g*58.+offset)-.5)))*smoothstep(.47,.68,cities);
  col+=growth*vec3(1.6,.95,.48)*(cluster*window+links*.4)*shore*(1.-day)*(1.-near);
  col=mix(col,vec3(.93,.95,.97)*(.03+day*.98),cloud*.88);
 }
 col+=(vec3(.10,.27,.52)*pow(rim,2.6)*.8+vec3(.45,.68,.9)*pow(rim,7.)*.8)*(.12+day)*(1.-near);
 gl_FragColor=vec4(mix(col,distant(col,p),near),1.);
}`
const atmosphere=`uniform float near,night,glow;varying vec3 p;
void main(){
 vec3 n=normalize(p);float k=abs(dot(n,normalize(cameraPosition-1.14*p)));
 float power=pow(smoothstep(.0,.495,k),3.)*(.63+.45*dot(n,normalize(vec3(-.72,.7,.24))));
 gl_FragColor=vec4(mix(vec3(.13,.38,.72),mix(mix(vec3(.36,.47,.57),vec3(.66,.42,.31),glow),vec3(.04,.06,.11),night),near),mix(power*.8,min(1.,power*1.5),near));
}`
export function cosmos(scene){
 let globe=new T.Group()
 scene.add(globe)
 const ball=new T.SphereGeometry(1,104,76)
 const sphere=(fs,options={})=>new T.Mesh(ball,new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:noise+fs,extensions:{derivatives:true},...options}))
 const world=sphere(terrain)
 const soil=world.material.clone();soil.uniforms=uniforms;soil.defines={GROUND:1}
 const air=sphere(atmosphere,{side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 air.scale.setScalar(1.14)
 world.scale.setScalar(.9996)
 globe.add(world,air)
 const moon=sphere(`varying vec3 p;void main(){vec3 n=normalize(p);
 float sun=max(dot(n,normalize(vec3(-.93,.34,-.2))),0.);
 float rock=fb(n*8.)*.64+fb(n*34.)*.35;
 vec3 col=vec3(.53,.69,.91)*(sun+.044)*rock*1.5+vec3(.018,.052,.134);
 col+=vec3(.31,.56,.86)*sun*pow(1.-max(n.z,0.),3.);
 gl_FragColor=vec4(col,1.);}`)
 moon.position.set(.848,1.031,-.475);moon.scale.setScalar(.136);globe.add(moon)
 const starfield=new T.Group()
 scene.add(starfield)
 const stars=[],colors=[]
 for(let i=0;i<10500;i++){
   const x=new T.Vector3().randomDirection()
   x.multiplyScalar(30)
   stars.push(...x.toArray())
   let lum=random()**2
   colors.push(.12+lum*.65,.2+lum*.73,.4+lum*.57)
 }
 const stGeo=new T.BufferGeometry()
 stGeo.setAttribute('position',new T.Float32BufferAttribute(stars,3))
 stGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 starfield.add(new T.Points(stGeo,new T.PointsMaterial({vertexColors:true,size:1.25,sizeAttenuation:false,transparent:true,blending:T.AdditiveBlending,depthWrite:false})))
 const corona=new T.Group();globe.add(corona)
 const flare=[-.746,.694,.015]
 for(const [col,w,h,o] of [[0x9fb8d8,1.1,1.1,.55],[0xffe2bd,.46,.46,1.1],[0xffffff,.15,.15,1.9],[0xbcd2ee,1.5,.012,.5]])glow(corona,flare,col,w,h,o)
 const streaks=new T.Group();globe.add(streaks)
 for(let i=0;i<3;i++){
   const p=new T.Vector3(-.84,-.58,.3).normalize().multiplyScalar(1.12)
   p.x+=i*.043;p.y-=i*.074
   const q=p.clone().add(new T.Vector3(-.16,-.089,-.14))
   line(streaks,[p.toArray(),q.toArray()],0x50cfff,.77)
   glow(streaks,p.toArray(),0x63cfff,.081,.064,2.5)
 }
 return {globe,starfield,surface:soil,uniforms,streaks,corona,growth:uniforms.growth,spin:uniforms.spin,time:uniforms.t}
}

// Draw distant interstellar dust and point stars once behind the transparent WebGL canvas.
export function deepField(){
 const canvas=document.createElement('canvas')
 const n=768
 canvas.width=canvas.height=n
 const ctx=canvas.getContext('2d')
 const img=ctx.createImageData(n,n)
 const noise=(x,y)=>{
   const i=Math.floor(x),j=Math.floor(y)
   const r=(i,j)=>field[4*((i&255)+256*(j&255))]/255
   let a=x-i,b=y-j;a*=a*(3-2*a);b*=b*(3-2*b)
   return (r(i,j)*(1-a)+a*r(i+1,j))*(1-b)+(r(i,j+1)*(1-a)+a*r(i+1,j+1))*b
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   let x=i/n,y=j/n
   const q=noise(x*6,y*6),z=x*.68+y-1+.22*(q-.5)
   let val=0
   for(let m=0,k=6,w=.46;m<7;m++,k*=2.19,w*=.57)val+=w*noise(k*(x+.25*q),k*(y-.15*q))
   const v=(.05+Math.pow(val,3))*Math.exp(-z*z*15)
   const t=Math.max(0,val-.37)*Math.exp(-39*(z+.28)**2)
   const p=4*(j*n+i)
   img.data[p]=1+v*39+t*44;img.data[p+1]=5+v*52+t*115;img.data[p+2]=17+v*170+t*178;img.data[p+3]=255
 }
 ctx.putImageData(img,0,0)
 for(let i=0;i<2000;i++){
   let x=random()*n,y=random()*n,d=random()**5
   ctx.fillStyle='rgba(196,228,255,'+(.15+d*.82)+')'
   ctx.fillRect(x,y,d+.6,d+.6)
   if(d>.968){
     ctx.fillStyle='#287dea4a';ctx.fillRect(x-6,y,13,1);ctx.fillRect(x,y-4,1,9)
     ctx.drawImage(haloTexture(),x-9,y-9,19,19)
   }
 }
 document.body.style.backgroundImage='url('+canvas.toDataURL()+')'
 document.body.style.backgroundSize='cover'
}
let small
function haloTexture(){
 if(!small){
   small=document.createElement('canvas')
   small.width=small.height=24
   let cx=small.getContext('2d'),f=cx.createRadialGradient(12,12,0,12,12,12)
   f.addColorStop(0,'white');f.addColorStop(.15,'#57aaff86');f.addColorStop(1,'#014fff00')
   cx.fillStyle=f;cx.fillRect(0,0,24,24)
 }
 return small
}
