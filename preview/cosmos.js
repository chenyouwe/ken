import * as G from './render/index.js'
import {glow} from './machinery.js'
import {field,noise as random} from './game/terrain.js'
import {meadowTexture} from './game/textures.js'
import {haze,light} from './game/materials.js'

const noiseMap=G.noiseMapFrom(field,256,256)
noiseMap.wrapU=noiseMap.wrapV=G.repeat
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
const uniforms={lampNear:light.lamp,sunward:{value:new G.V3(-.82,.69,-.13).normalize()},offset:{value:new G.V3(3,7,1)},levels:{value:new G.Vector4(.5,.52,.48,.5)},near:{value:0},spin:{value:0},dataTex:{value:noiseMap},t:{value:0}}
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
 gl_Position=projection*worldView*vec4(position,1.);}`
// The same recipe as fields() in game/terrain.js. The ground mesh receives
// exact values per vertex, so this only colours the view from orbit.
const terrain=`
uniform float spin,near;
#ifdef MEADOW
uniform sampler2D meadowMap;
#endif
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
 float sun=dot(n,l),day=.16+.84*smoothstep(-.34,.52,sun),rim=1.-clamp(dot(n,normalize(cameraPosition-n)),0.,1.);
 day=max(day,near*.86);
 vec3 g=n;g.xz=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*n.xz;
 float h=tall;vec4 f=land;
#ifdef GROUND
 float exact=smoothstep(.3,.6,near);
#else
 float exact=0.;
#endif
 if(exact<1.){float h2;vec4 f2=fields(g,h2);f=mix(f2,f,exact);h=mix(h2,h,exact);}
 float mid=near>0.?fb(g*46.+offset):fl(g*40.+offset),fine=near>0.?mix(.5,tex(g*1900.)*.6+tex(g*4700.)*.4,near):.5;
 vec3 slope=normalize(relief);
 float flatness=dot(slope,n),craggy=f.z*smoothstep(.0035,.009,h);
 float rough=craggy*1.15+smoothstep(.05,.2,1.-flatness)*.35;
 if(rough>.001&&near>.05){
 vec3 chip=vec3(tex(g*330.),tex(g*330.+7.),tex(g*330.+15.))+.6*vec3(tex(g*910.),tex(g*910.+5.),tex(g*910.+11.))-.8;
 slope=normalize(slope+chip*rough*(.25+.75*near));
 }
 float steep=1.-clamp(dot(slope,n)*.5+flatness*.5,0.,1.);
 // Vegetation, dry plateau, exposed rock and snow.
 float wood=smoothstep(.03,.12,f.y+(mid-.5)*.16);
 vec3 meadow=mix(vec3(.19,.27,.095),vec3(.42,.46,.19),mid*.7+fine*.45);
 vec3 trees=mix(vec3(.06,.13,.055),vec3(.17,.26,.09),mid*.5+fine*.6);
 vec3 green=mix(meadow,trees,wood);
 green*=mix(vec3(.78,.96,1.17),vec3(1.),near);
 float band=fract(h*620.+mid*.35);
 vec3 clay=mix(vec3(.43,.235,.135),vec3(.67,.47,.30),smoothstep(.25,.75,band)*.55+fine*.45);
 vec3 sand=mix(vec3(.53,.38,.24),vec3(.70,.55,.38),mid*.6+fine*.5);
 vec3 dry=mix(sand,clay,smoothstep(.006,.04,steep)+f.w*.7);
 float moisture=smoothstep(-.025,.02,f.y+(mid-.5)*.05);
 vec3 soil=mix(dry,green,moisture);
#ifdef MEADOW
 // Planet-space triplanar sampling keeps the turf anchored across camera moves,
 // including settlements near the poles and the longitude seam.
 if(near>.35){
   vec3 uvw=g*19.4,weights=g*g;
   weights=weights*weights*weights;weights/=dot(weights,vec3(1.));
   vec3 turf=texture2D(meadowMap,uvw.yz).rgb*weights.x+texture2D(meadowMap,uvw.xz).rgb*weights.y+texture2D(meadowMap,uvw.xy).rgb*weights.z;
   float mineral=dot(turf,vec3(.45,.45,.1))-.428;
   vec3 field=vec3(.015,.093,.10)+turf*vec3(.64,.71,.75);
   field*=.94+mid*.24-wood*.25;
   soil=mix(soil,mix(dry+mineral*.72,field,moisture),.86*smoothstep(.35,.93,near));
 }
#endif
 vec3 rock=mix(vec3(.17,.155,.145),vec3(.50,.455,.41),fine*.7+mid*.5)*(.8+.4*tex(g*vec3(420.,420.,420.)+mid*3.));
 soil=mix(soil,rock,clamp(f.z*smoothstep(.006,.0105,h+(mid-.5)*.012+steep*.02)+smoothstep(.12,.28,steep)*(1.-f.w),0.,1.));
 float cap=smoothstep(.0135,.0175,h+(mid-.5)*.02+(fine-.5)*.003)*f.z+smoothstep(.86,.93,abs(n.y)+(mid-.5)*.12);
 soil=mix(soil,vec3(.74,.79,.85),clamp(cap*(1.-smoothstep(.13,.26,steep)),0.,1.));
 float pixel=min(.32,max(.006,fwidth(f.x)*.54));
 float beach=(1.-smoothstep(.02,.07,f.x+(mid-.5)*.03))*mix(.28,1.,near);
 soil=mix(soil,vec3(.72,.63,.47)*(.8+.35*fine),beach);
 // Water: shelf, deep ocean, moving ripples and a line of surf.
 float depth=clamp(-f.x/1.5,0.,1.);
 vec3 water=mix(vec3(.065,.41,.47),vec3(.012,.094,.19),smoothstep(0.,.54,depth));
 vec3 aim=normalize(mix(l+n*1.5,lampNear,near));
 if(f.x<pixel){
 vec3 ripple=vec3(0.);
 if(near>.01){
   // Swells stay fixed to the planet. The two components travel in
   // different directions and the same noise also breaks up the surf.
   float chop=tex(g*vec3(380.,860.,450.)+vec3(t*.43,0.,-t*.29));
   vec3 swell=vec3(tex(g*2600.+t*.6),tex(g*2600.+vec3(9.,t*.7,4.)),tex(g*3100.-t*.5))-.5;
   ripple=swell+vec3(.52,-.85,.36)*(chop-.5);
   float sunGlint=smoothstep(.74,.99,chop*.31+.45*swell.y+.56*fine+.17);
   float shoal=1.-smoothstep(.045,.51,depth);
   water+=near*(vec3(.018,.098,.125)*(mid+.29*chop+.34*shoal)
     +vec3(.62,.91,1.)*(sunGlint*.47+.055*(chop-.5)+.048*swell.z));
 }
 vec3 wn=normalize(n+ripple*.235*near);
 vec3 lamp=normalize(mix(l,lampNear,near));
 float fres=pow(1.-max(dot(wn,v),0.),4.);
 water=mix(water,vec3(.36,.48,.58),fres*.6*near)+vec3(1.,.88,.7)*pow(max(dot(reflect(-lamp,wn),v),0.),mix(52.,110.,near))*mix(.39,.9,near);
 float roll=f.x+.012*sin(t*1.1+mid*30.)+.017*ripple.x;
 float surf=smoothstep(-.047,-.008,roll)*near;
 float breaker=1.-smoothstep(.002,.01+pixel,abs(roll+.036+.009*sin(t*.72)));
 water=mix(water,vec3(.8,.93,.92),surf*(.55+.33*ripple.y)+breaker*.24*near);
 }
 float shore=smoothstep(-pixel,pixel,f.x);
 float lit=max(dot(slope,aim),0.);
 vec3 bright=mix(vec3(.10,.12,.16)+vec3(1.12,1.04,.95)*day*clamp(lit/max(dot(n,aim),.25),.25,1.45),vec3(.33,.40,.48)+vec3(1.28,1.05,.82)*lit,near);
 vec3 col=mix(water*mix(.05+1.05*day,1.,near),soil*bright,shore);
 if(near<1.){
  // Sheared weather bands cast a soft shadow on the surface below.
  vec3 q=turn*g*7.+vec3(t*.004,0.,0.);q+=vec3(1.6,-1.3,.99)*fl(q*.57);q.y+=sin(q.x*1.2+q.z)*.44;
  vec3 wind=q*vec3(1.,2.4,1.);
  float vapour=fb(wind);
  float cloud=smoothstep(.464,.77,vapour);
  float shade=smoothstep(.48,.75,fl(wind+(turn*l)*.17));
  float warm=1.-smoothstep(.014,.35,abs(sun+.085));
  vec3 haze=mix(vec3(.022,.041,.085),vec3(.068,.19,.31),day);
  vec3 sea=col*(1.-.29*shade)+haze*(.47+.21*rim);
  vec3 mist=mix(vec3(.12,.16,.26),vec3(.93,.964,.99),day);
  mist+=vec3(.25,.102,.02)*warm;
  mist*=.82+.53*(vapour-.41)+.14*(cloud-shade);
  vec3 orbit=mix(sea,mist,.88*cloud);
  vec3 edge=mix(vec3(.058,.27,.58),vec3(.11,.56,1.),day);
  orbit+=edge*(pow(rim,2.64)*.56+pow(rim,7.)*.71)*(.28+.73*day);
  orbit+=vec3(.84,.32,.08)*warm*pow(rim,3.)*.59;
  col=mix(orbit,col,near);
 }
 gl_FragColor=vec4(mix(col,distant(col,p),near),1.);
}`
const atmosphere=`uniform float near;varying vec3 p;
void main(){
 vec3 n=normalize(p);float k=abs(dot(n,normalize(cameraPosition-1.14*p)));
 float power=pow(smoothstep(.0,.495,k),3.)*(.63+.45*dot(n,normalize(vec3(-.72,.7,.24))));
 gl_FragColor=vec4(mix(vec3(.13,.38,.72),vec3(.36,.47,.57),near),mix(power*.8,min(1.,power*1.5),near));
}`
// A small convoy follows two inclined circular orbits. The tail samples
// earlier positions on the same orbit and is occluded by the planet.
function orbitalTraffic(){
 const root=new G.Group(),segments=9
 const paths=[[-.89,-.47,.32],[.96,.28,.4],[-.8,-.63,.45],[-.78,-.69,.42],[.9,.33,-.52],[.26,.86,.62]].map(([x,y,z],i)=>{
   const a=new G.V3(x,y,z).normalize()
   const b=new G.V3(.36,i===1||i>3?-.44:.41,.95);b.addScaledVector(a,-b.dot(a)).normalize()
   const radius=1.105+.026*i
   return {a:a.scaleInPlace(radius),b:b.scaleInPlace(radius),rate:.121/Math.pow(radius,1.5)}
 })
 const buffer=n=>new G.Stream(new Float32Array(n*3),3).dynamic()
 const trail=buffer(2*segments*paths.length),stars=buffer(paths.length),color=[]
 for(const _ of paths)for(let i=0;i<segments;i++)for(const d of [0,1]){
   const alpha=(1-(i+d)/segments)**2
   color.push(alpha*.19,alpha*.7,alpha)
 }
 const tail=new G.Shape().setAttribute('position',trail).setAttribute('ink',new G.Stream(color,3))
 const lines=new G.Segments(tail,new G.Flat({vertexColors:true,transparent:true,depthWrite:false,blending:G.Add}))
 const pixel={value:1}
 const points=new G.Points(new G.Shape().setAttribute('position',stars),new G.Surface({
   uniforms:{pixel},transparent:true,depthWrite:false,blending:G.Add,
   vertexShader:`uniform float pixel;
   void main(){
     vec4 p=worldView*vec4(position,1.);
     gl_PointSize=clamp(pixel*.078/max(-p.z,.1),4.,36.);
     gl_Position=projection*p;
   }`,
   fragmentShader:`void main(){
     float d=distance(gl_PointCoord,vec2(.5))*2.;
     gl_FragColor=vec4(vec3(.24,.72,1.)+vec3(1.-smoothstep(.0,.26,d)),pow(max(0.,1.-d),2.));
   }`
 }))
 lines.alwaysSelectAsActiveMesh=points.alwaysSelectAsActiveMesh=true
 root.add(lines,points)
 const p=new G.V3()
 root.move=(time,count,height)=>{
   const size=Math.min(paths.length,count)
   pixel.value=height
   points.shape.setDrawRange(0,size);tail.setDrawRange(0,size*segments*2)
   for(let i=0;i<size;i++){
     const {a,b,rate}=paths[i],first=i*segments*2
     for(let j=0;j<=segments;j++){
       const t=(time-j*.14)*rate
       p.copyFrom(a).scaleInPlace(Math.cos(t)).addScaledVector(b,Math.sin(t))
       if(!j)stars.setXYZ(i,p.x,p.y,p.z)
       if(j)trail.setXYZ(first+j*2-1,p.x,p.y,p.z)
       if(j<segments)trail.setXYZ(first+j*2,p.x,p.y,p.z)
     }
   }
   trail.needsUpdate=stars.needsUpdate=true
 }
 return root
}

export function cosmos(scene){
 let globe=new G.Group()
 scene.add(globe)
 const ball=G.ball(1,88,60)
 const sphere=(fs,options={})=>new G.Body(ball,new G.Surface({uniforms,vertexShader:vertex,fragmentShader:noise+fs,extensions:{derivatives:true},...options}))
 const world=sphere(terrain)
 const soil=world.surface.clone();soil.uniforms=uniforms;soil.defines={GROUND:1}
 if(document.getElementById('meadowMap')){
   soil.uniforms={...uniforms,meadowMap:{value:meadowTexture()}}
   soil.defines.MEADOW=1
 }
 const air=sphere(atmosphere,{side:G.Inside,transparent:true,depthWrite:false,blending:G.Add})
 air.shape=G.ball(1,52,32)
 air.scaling.setAll(1.14)
 world.scaling.setAll(.9996)
 globe.add(world,air)
 const moon=sphere(`varying vec3 p;void main(){vec3 n=normalize(p);
 float sun=max(dot(n,normalize(vec3(-.93,.34,-.2))),0.);
 float rock=fb(n*8.)*.64+fb(n*34.)*.35;
 vec3 col=vec3(.53,.69,.91)*(sun+.044)*rock*1.5+vec3(.018,.052,.134);
 col+=vec3(.31,.56,.86)*sun*pow(1.-max(n.z,0.),3.);
 gl_FragColor=vec4(col,1.);}`)
 moon.shape=G.ball(1,32,20)
 moon.position.set(.848,1.031,-.475);moon.scaling.setAll(.136);globe.add(moon)
 const starfield=new G.Group()
 scene.add(starfield)
 const stars=[],colors=[]
 for(let i=0;i<10500;i++){
   const x=new G.V3(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize()
   x.scaleInPlace(30)
   stars.push(...x.asArray())
   let lum=random()**2
   colors.push(.12+lum*.65,.2+lum*.73,.4+lum*.57)
 }
 const stGeo=new G.Shape()
 stGeo.setAttribute('position',new G.Stream(stars,3))
 stGeo.setAttribute('ink',new G.Stream(colors,3))
 starfield.add(new G.Points(stGeo,new G.Flat({vertexColors:true,size:1.25,sizeAttenuation:false,transparent:true,blending:G.Add,depthWrite:false})))
 const corona=new G.Group();globe.add(corona)
 const flare=[-.746,.694,.015]
 for(const [col,w,h,o] of [[0x9fb8d8,1.1,1.1,.55],[0xffe2bd,.46,.46,1.1],[0xffffff,.15,.15,1.9],[0xbcd2ee,1.5,.012,.5]])glow(corona,flare,col,w,h,o)
 const streaks=orbitalTraffic();globe.add(streaks)
 return {planetMesh:world,globe,starfield,surface:soil,uniforms,streaks,corona,spin:uniforms.spin,time:uniforms.t}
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
