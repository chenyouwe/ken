import * as T from 'three'
import {glow,line,seeded} from './machinery.js'

const random=seeded(609)
const field=new Uint8Array(256*256*4)
for(let i=0;i<field.length;i++)field[i]=random()*256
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
// Adjacent slices of the volume share the same lattice values.
for(let i=0;i<65536;i++)field[i*4+1]=field[4*((i+37)%256+256*((Math.floor(i/256)+17)%256))]
const uniforms={growth:{value:1},spin:{value:0},dataTex:{value:noiseMap},t:{value:0}}
const vertex=`varying vec3 p;
 void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const terrain=`
uniform float growth,spin;
 varying vec3 p;
 void main(){
 vec3 n=normalize(p),v=normalize(cameraPosition-n),l=normalize(vec3(-.82,.69,-.13));
 float sun=dot(n,l), day=smoothstep(-.24,.58,sun), rim=1.-clamp(dot(n,v),0.,1.);
 vec3 ground=n;ground.xz=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*n.xz;
 vec3 sc=ground*3.87+vec3(3.,7.,1.);
 float high=fb(sc*26.),rock=fb(sc+high*.41);
 float e=rock+high*.059;
 float land=smoothstep(.508,.516,e);
 vec3 sea=mix(vec3(.014,.105,.262),vec3(.024,.535,.683),smoothstep(.399,.534,e));
 vec3 soil=mix(vec3(.03,.17,.218),vec3(.69,.72,.76),smoothstep(.385,.829,high*.69+rock*.46));
 float light=pow(max(dot(reflect(-l,n),v),.0),29.);
 vec3 col=mix(sea+vec3(.69,.81,.98)*light,soil,land);
 vec3 desert=mix(vec3(.16,.085,.08),vec3(.96,.61,.32),smoothstep(.29,.8,rock*.64+high*.48));
 col=mix(desert,col,growth);
 col=col*(.08+.9*day)+vec3(.004,.018,.058);
 // Stratified mountains and wind-sheared clouds.
 vec3 q=turn*ground*8.+vec3(t*.004,0.,0.);
 q+=vec3(1.6,-1.3,.99)*fb(q*.57);
 q.y+=sin(q.x*1.2+q.z)*.44;
 float mist=fb(q*vec3(1.,2.68,1.));
 float cloud=smoothstep(.445,.778,mist+.162*(high-.5));
 col=mix(col,vec3(.92,.975,1.)*(.059+day*.97),cloud*(.15+.81*growth));
 // Warm conurbations, streets and cooler high-altitude settlements.
 float cities=fb(sc*5.1+vec3(19.,0.,2.))+.58*(high-.5);
 float inc=1.-smoothstep(-.01,.075,abs(e-.535));
 float cluster=smoothstep(.59,.789,cities+.085*inc);
 float streets=texture2D(dataTex,n.xy*3.+n.z*.67).z;
 float window=smoothstep(.42,.82,streets)*2.+.09;
 float links=(1.-smoothstep(0.,.02,abs(tex(sc*15.)-.5)))*smoothstep(.49,.745,cities);
 col+=growth*vec3(1.7,.915,.41)*(cluster*window+links*.46)*smoothstep(.46,.53,e)*(1.-day)*(1.-cloud*.63);
 float aur=1.-smoothstep(.0,.18,abs(n.y-.734-.05*sin(n.x*11.+t*.17)+.08*high));
 col+=vec3(.026,.8,.82)*aur*(.07+smoothstep(.5,.74,high)*.5)*(1.-day);
 col+=vec3(.035,.358,.95)*pow(rim,1.92)*(.55+day)+vec3(.26,.82,1.)*pow(rim,5.)*(.46+day);
 col+=pow(rim,12.)*vec3(.53,.89,1.)*(.42+day);
 gl_FragColor=vec4(col,1.);
 }`
const atmosphere=`varying vec3 p;
void main(){
 vec3 n=normalize(p);float k=abs(dot(n,normalize(cameraPosition-1.14*p)));
 float power=pow(smoothstep(.0,.495,k),3.)*(.63+.45*dot(n,normalize(vec3(-.72,.7,.24))));
 gl_FragColor=vec4(.075,.461,1.,power);
}`
export function cosmos(scene){
 let globe=new T.Group()
 scene.add(globe)
 const ball=new T.SphereGeometry(1,104,76)
 const sphere=(fs,options={})=>new T.Mesh(ball,new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:noise+fs,...options}))
 const world=sphere(terrain)
 const haze=sphere(atmosphere,{side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 haze.scale.setScalar(1.14)
 globe.add(world,haze)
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
 const flare=[-.746,.694,.015]
 for(const [col,w,h,o] of [[0x216aff,1.54,1.54,1.25],[0x44d2ff,.65,.65,1.63],[0x9afaff,2.2,.018,1.44],[0x4ba6ff,3.1,.047,1.21],[0xffffff,.19,.19,1.95],[0x98efff,.025,.66,1.13]])glow(globe,flare,col,w,h,o)
 for(let i=0;i<4;i++)glow(globe,[flare[0]+.076*i,flare[1]-.083*i,.58],0x003afe,.076*i,.076*i,.13)
 for(let i=0;i<3;i++){
   const p=new T.Vector3(-.84,-.58,.3).normalize().multiplyScalar(1.12)
   p.x+=i*.043;p.y-=i*.074
   const q=p.clone().add(new T.Vector3(-.16,-.089,-.14))
   line(globe,[p.toArray(),q.toArray()],0x50cfff,.77)
   glow(globe,p.toArray(),0x63cfff,.081,.064,2.5)
 }
 return {globe,starfield,growth:uniforms.growth,spin:uniforms.spin,time:uniforms.t}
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
