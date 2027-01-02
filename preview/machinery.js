// Local convention: X forward, Z dorsal. The generated hull is shared by the orbital and inspection views.
import * as G from './render/index.js'
export const V=G.V3, tau=Math.PI*2
export function seeded(seed){return ()=>((seed=seed*16807%2147483647)/2147483647)}
import {lighting,lightGLSL} from './game/illumination.js'
const panelMap=G.picture('alloyMap')
panelMap.wrapU=panelMap.wrapV=G.repeat
export const lamp={value:0}
export const engineHeat={value:.28}
const material=new G.Surface({
 name:'ceramic and titanium',
 side:G.Both,
 uniforms:{panels:{value:panelMap},lamp,engineHeat,...lighting},
 vertexShader:`
 attribute vec4 tint;
 varying vec4 albedo;
 varying vec3 wPos,norm,local,face;
 void main(){
   albedo=tint;local=position;face=normal;
   vec4 point=world*vec4(position,1.);
   norm=normalize(mat3(world)*normal);wPos=point.xyz;
   gl_Position=projection*view*point;
 }`,
 fragmentShader:lightGLSL+`
 uniform sampler2D panels;
 uniform float lamp,engineHeat;
 varying vec4 albedo;
 varying vec3 wPos,norm,local,face;
 void main(){
   if(albedo.a==0.){gl_FragColor=vec4(albedo.rgb,1.);return;}
   vec3 base=albedo.rgb;
   vec3 n=normalize(norm),v=normalize(cameraPosition-wPos);
   if(dot(n,v)<0.)n=-n;
   vec3 f=abs(face);
   vec2 st=f.x>max(f.y,f.z)?local.yz:f.y>f.z?local.xz:local.xy;
   bool canopy=albedo.a>14.;
   float plate=texture2D(panels,st*min(albedo.a,6.)*1.36+vec2(.13,.37)).r;
   float seam=1.-smoothstep(.38,.84,plate);
   vec3 dx=dFdx(wPos),dy=dFdy(wPos);
   vec3 relief=normalize(dx+vec3(.000001))*dFdx(plate)+normalize(dy+vec3(.000001))*dFdy(plate);
   if(!canopy)n=normalize(n-relief*.54);
   float nv=clamp(dot(n,v),.0,1.);
   float nl=max(.0,dot(n,keyDir)),up=.5+.5*n.z;
   vec3 r=reflect(-v,n);
   float fres=pow(1.-nv,4.);
   float luma=dot(base,vec3(.27,.62,.11));
   float metal=1.-smoothstep(.26,.73,luma);
   float polish=canopy?1.:.34+.37*metal;
   float gloss=mix(24.,137.,polish);
   float sun=pow(max(0.,dot(normalize(keyDir+v),n)),gloss);
   float skyline=smoothstep(-.1,.08,r.z);
   float horizon=exp(-abs(r.z-.035)*19.);
   float bounceLight=max(0.,dot(n,normalize(vec3(-.62,.1,-.6))));
   vec3 skylight=mix(bounce*.55,skyLight,up);
   vec3 ambient=vec3(.12)+skylight*(.5+.32*up)+bounce*.34*bounceLight;
   vec3 environment=mix(bounce*.27,skyLight*.40,skyline)+horizon*vec3(.54,.69,.77);
   environment+=keyLight*pow(max(0.,dot(r,keyDir)),7.)*.71;
   vec3 col=base*(ambient+keyLight*(nl*.88+.04))*(.75+plate*.35);
   col+=environment*(.04+.23*metal+fres*.57);
   col+=keyLight*sun*(.24+polish*.58);
   col*=1.-seam*.64;
   col+=(base*.62+vec3(.025,.041,.062))*lamp*(.36+nv*.43);
   // Blue spill falls off quickly along the ducts and stabilizers.
   vec3 offset=vec3(local.x+1.19,abs(local.y)-.376,local.z-.05);
   float spill=exp(-dot(offset,offset)*18.)*(.18+engineHeat*.51);
   col+=vec3(.06,.36,.98)*spill*(.28+max(0.,-face.x));
   if(canopy)col=base*.42+environment*(.5+fres*.8)+vec3(.27,.66,1.)*(.2+fres)+sun*keyLight;
   vec3 peak=max(col-.65,vec3(0.));
   gl_FragColor=vec4(min(col,vec3(.65))+peak/(1.+2.74*peak),1.);
 }`
})
export const armor=0xc3c8cc, ice=0xe6e8e9, gray=0x70777e, iron=0x363b41, dark=0x14171b, blue=0x2f4358, yellow=0xc07a32
export const cyan=0x180fbff,white=0x1eeffff,amber=0x1ff9239,azure=0x13f9fd0
const cube=G.block(), temp=new G.Pose()
const cyls=new Map()
export const polar=(radius,theta,z=0)=>[Math.cos(theta)*radius,Math.sin(theta)*radius,z]
// Batch arbitrary boxes, radial sections, armour profiles and trusses into one draw call.
export class Parts{
 constructor(detail=1){
   this.detail=detail
   this.positions=[];this.normals=[];this.tints=[]
 }
 v(p,n,c){
   this.positions.push(p.x,p.y,p.z);this.normals.push(n.x,n.y,n.z)
   this.tints.push(((c>>16)&255)/255,((c>>8)&255)/255,(c&255)/255,c>=0x3000000?15:c>=0x2000000?9:c>0xffffff?0:this.detail)
 }
 quad(a,b,c,d,color){
   const pts=[a,b,c,d].map(p=>new V(...p))
   const n=new V().subVectors(pts[1],pts[0]).cross(new V().subVectors(pts[2],pts[0])).normalize()
   for(let i of [0,1,2,0,2,3])this.v(pts[i],n,color)
 }
 geom(g,color){
   temp.compose()
   const p=new V(),n=new V(),attr=g.attributes
   for(let j=0;j<g.indices.length;j++){
     const k=g.indices[j]
     p.fromBufferAttribute(attr.position,k).transform(temp.matrix)
     n.fromBufferAttribute(attr.normal,k).applyQuaternion(temp.orientation)
     this.v(p,n,color)
   }
 }
 box(x,y,z,w,d,h,col,rz=0,ry=0,rx=0){
   temp.position.set(x,y,z);temp.scaling.set(w,d,h);temp.angles(rx,ry,rz)
   this.geom(cube,col)
 }
 strut(a,b,r,col,d=r){
   const start=new V(...a),v=new V(...b).subtractInPlace(start)
   temp.scaling.set(v.length(),r,d)
   temp.position.copyFrom(start).addScaledVector(v,.5)
   G.Quaternion.FromUnitVectorsToRef(new V(1,0,0),v.normalize(),temp.orientation)
   this.geom(cube,col)
 }
 tube(x,y,z,r,len,col,axis='x',sides=12){
   if(!cyls.has(sides))cyls.set(sides,G.cylinder(1,1,1,sides))
   temp.position.set(x,y,z);temp.scaling.set(r,len,r)
   temp.angles(axis==='z'?Math.PI/2:0,0,axis==='x'?Math.PI/2:0)
   this.geom(cyls.get(sides),col)
 }
 arc(radius,width,z,height,start,end,col,segments=12){
   const corners=t=>[polar(radius-width/2,t,z),polar(radius+width/2,t,z),polar(radius+width/2,t,z+height),polar(radius-width/2,t,z+height)]
   let prev=corners(start)
   this.quad(...prev,col)
   for(let i=1;i<=segments;i++){
     const pts=corners(start+(end-start)*i/segments)
     for(let j=0;j<4;j++)this.quad(prev[j],prev[(j+1)%4],pts[(j+1)%4],pts[j],col)
     prev=pts
   }
   this.quad(...prev,col)
 }
 // Joined octagonal cross sections, with independent widths and offsets.
 hull(stations,colors){
   const edge=([x,y,z,w,h])=>[[1,.45],[.72,1],[-.72,1],[-1,.45],[-1,-.6],[-.67,-1],[.67,-1],[1,-.6]].map(([u,v])=>[x,y+w*u,z+h*v])
   let last
   for(const st of stations){
     const row=edge(st)
     if(last)for(let i=0;i<8;i++)this.quad(last[i],last[(i+1)%8],row[(i+1)%8],row[i],colors[i%colors.length])
     if(!last||st===stations.at(-1))for(let i=0;i<3;i++)this.quad(row[0],row[1+i*2],row[2+i*2],row[3+i*2],colors[0])
     last=row
   }
 }
 // Frustum between two radii, for stacks, spires and tapered towers.
 cone(x,y,z0,z1,r0,r1,col,sides=16){
   for(let i=0;i<sides;i++){
     const a=tau*i/sides,b=tau*(i+1)/sides,p=(t,r,z)=>[x+Math.cos(t)*r,y+Math.sin(t)*r,z]
     this.quad(p(a,r0,z0),p(b,r0,z0),p(b,r1,z1),p(a,r1,z1),col)
   }
 }
 mesh(surface=material){
   const geo=new G.Shape()
   for(const [name,a,w] of [['position',this.positions,3],['normal',this.normals,3],['tint',this.tints,4]])geo.setAttribute(name,new G.Stream(a,w))
   return new G.Body(geo,surface)
 }
}
const gradient=document.createElement('canvas')
gradient.width=gradient.height=128
const ctx=gradient.getContext('2d'),fill=ctx.createRadialGradient(64,64,0,64,64,64)
for(const [i,a] of [[0,1],[.035,.96],[.09,.58],[.22,.26],[.47,.09],[.75,.025],[1,0]])fill.addColorStop(i,'rgba(255,255,255,'+a+')')
ctx.fillStyle=fill;ctx.fillRect(0,0,128,128)
const halo=G.canvasMap(gradient),haloQuad=G.sheet()
export function glow(parent,xyz,color,w,h=w,power=1,depthTest=true){
 const o=new G.Body(haloQuad,new G.Flat({map:halo,color,transparent:true,opacity:power,depthTest,depthWrite:false,blending:G.Add}))
 o.position.set(...xyz);o.scaling.set(w,h,1);o.alphaIndex=5
 parent.add(o);return o
}
export function line(parent,pts,color,opacity=1){
 const m=new G.Strip(new G.Shape().setFromPoints(pts.map(p=>new V(...p))),new G.Flat({color,transparent:true,opacity,depthWrite:false,blending:G.Add}))
 parent.add(m);return m
}
export function ring(parent,radius,z,color,opacity=1,start=0,end=tau,n=180){
 return line(parent,Array.from({length:n+1},(_,i)=>polar(radius,start+(end-start)*i/n,z)),color,opacity)
}
