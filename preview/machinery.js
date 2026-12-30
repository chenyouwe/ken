// Local convention: X forward, Z dorsal. The generated hull is shared by the orbital and inspection views.
import * as T from 'three'
export const V=T.Vector3, tau=Math.PI*2
export function seeded(seed){return ()=>((seed=seed*16807%2147483647)/2147483647)}
const rand=seeded(1836)
const paint=document.createElement('canvas')
paint.width=paint.height=1024
const pen=paint.getContext('2d')
pen.fillStyle='#818181';pen.fillRect(0,0,1024,1024)
for(let y=0;y<1024;y+=64){
  for(let x=0,w;x<1024;x+=w){
    w=32*(1+Math.floor(rand()*6))
    const v=201+rand()*53
    pen.fillStyle='rgb('+[v,v,v]+')';pen.fillRect(x+1,y+1,w-2,62)
    pen.fillStyle='#fff';pen.fillRect(x+2,y+2,w-4,2)
    pen.fillStyle='#959595'
    for(let j of [6,w-8])for(let k of [6,55])pen.fillRect(x+j,y+k,2,2)
    if(rand()<.32) for(let j=0;j<5;j++)pen.fillRect(x+11,y+19+j*5,Math.min(37,w/3),3)
    else if(rand()<.36)pen.strokeRect(x+11,y+11,w-22,42)
  }
}
const panelMap=new T.CanvasTexture(paint)
panelMap.wrapS=panelMap.wrapT=T.RepeatWrapping
// A lamp at the camera, used only while flying in first person.
export const lamp={value:0}
const material=new T.ShaderMaterial({
 side:T.DoubleSide,
 uniforms:{panels:{value:panelMap},lamp},
 vertexShader:`
 attribute vec4 tint;
 varying vec4 albedo;
 varying vec3 wPos,norm,local;
 void main(){
   albedo=tint;local=position;
   vec4 world=modelMatrix*vec4(position,1.);
   norm=normalize(mat3(modelMatrix)*normal);wPos=world.xyz;
   gl_Position=projectionMatrix*viewMatrix*world;
 }`,
 fragmentShader:`
 uniform sampler2D panels;uniform float lamp;
 varying vec4 albedo;
 varying vec3 wPos,norm,local;
 void main(){
   vec3 n=normalize(norm),v=normalize(cameraPosition-wPos);
   if(dot(n,v)<0.)n=-n;
   vec3 l=normalize(vec3(-.52,.78,.55));
   vec3 h=normalize(l+v);
   vec3 r=reflect(-v,n);
   float rim=pow(1.-max(0.,dot(n,v)),3.);
   float panel=texture2D(panels,(local.xy+local.z*vec2(.57,.89))*albedo.a).r;
   float sun=max(dot(n,l),0.);
   float glint=pow(max(dot(n,h),0.),42.);
   float edge=pow(max(dot(n,normalize(vec3(.3,.6,-.55))),0.),3.);
   vec3 sky=vec3(.17,.205,.25)+vec3(.19,.19,.21)*(.5+.5*n.y);
   vec3 col=albedo.rgb*(sky+sun*.61+edge*.28)*mix(.44,1.05,panel);
   col+=vec3(.86,.9,.96)*(glint*.41+edge*.09+rim*.155);
   col+=vec3(.15,.18,.22)*pow(max(0.,1.-abs(r.y-.22)),12.)*panel;
   float beam=max(0.,dot(n,v));
   col+=(albedo.rgb*(.3+beam)*1.15+vec3(.07,.09,.12)*pow(1.-beam,3.))*lamp*mix(.55,1.05,panel)*smoothstep(1.4,3.5,distance(cameraPosition,wPos))/(1.+dot(albedo.rgb,vec3(.7))*2.2);
   if(albedo.a==0.)col=albedo.rgb;
   gl_FragColor=vec4(col,1.);
 }`
})
export const armor=0xc3c8cc, ice=0xe6e8e9, gray=0x70777e, iron=0x363b41, dark=0x14171b, blue=0x2f4358, yellow=0xc07a32
export const cyan=0x180fbff,white=0x1eeffff,amber=0x1ff9239,azure=0x13f9fd0
const cube=new T.BoxGeometry(), temp=new T.Object3D()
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
   this.tints.push(((c>>16)&255)/255,((c>>8)&255)/255,(c&255)/255,c>=0x2000000?9:c>0xffffff?0:this.detail)
 }
 quad(a,b,c,d,color){
   const pts=[a,b,c,d].map(p=>new V(...p))
   const n=new V().subVectors(pts[1],pts[0]).cross(new V().subVectors(pts[2],pts[0])).normalize()
   for(let i of [0,1,2,0,2,3])this.v(pts[i],n,color)
 }
 geom(g,color){
   temp.updateMatrix()
   const p=new V(),n=new V(),attr=g.attributes
   for(let j=0;j<g.index.count;j++){
     const k=g.index.getX(j)
     p.fromBufferAttribute(attr.position,k).applyMatrix4(temp.matrix)
     n.fromBufferAttribute(attr.normal,k).applyQuaternion(temp.quaternion)
     this.v(p,n,color)
   }
 }
 box(x,y,z,w,d,h,col,rz=0,ry=0,rx=0){
   temp.position.set(x,y,z);temp.scale.set(w,d,h);temp.rotation.set(rx,ry,rz,'ZYX')
   this.geom(cube,col)
 }
 strut(a,b,r,col,d=r){
   const start=new V(...a),v=new V(...b).sub(start)
   temp.scale.set(v.length(),r,d)
   temp.position.copy(start).addScaledVector(v,.5)
   temp.quaternion.setFromUnitVectors(new V(1,0,0),v.normalize())
   this.geom(cube,col)
 }
 tube(x,y,z,r,len,col,axis='x',sides=12){
   if(!cyls.has(sides))cyls.set(sides,new T.CylinderGeometry(1,1,1,sides))
   temp.position.set(x,y,z);temp.scale.set(r,len,r)
   temp.rotation.set(axis==='z'?Math.PI/2:0,0,axis==='x'?Math.PI/2:0)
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
   const geo=new T.BufferGeometry()
   for(const [name,a,w] of [['position',this.positions,3],['normal',this.normals,3],['tint',this.tints,4]])geo.setAttribute(name,new T.Float32BufferAttribute(a,w))
   geo.computeBoundingSphere()
   return new T.Mesh(geo,surface)
 }
}
const gradient=document.createElement('canvas')
gradient.width=gradient.height=128
const ctx=gradient.getContext('2d'),fill=ctx.createRadialGradient(64,64,0,64,64,64)
for(const [i,a] of [[0,1],[.035,.96],[.09,.58],[.22,.26],[.47,.09],[.75,.025],[1,0]])fill.addColorStop(i,'rgba(255,255,255,'+a+')')
ctx.fillStyle=fill;ctx.fillRect(0,0,128,128)
const halo=new T.CanvasTexture(gradient)
export function glow(parent,xyz,color,w,h=w,power=1,depthTest=true){
 const o=new T.Sprite(new T.SpriteMaterial({map:halo,color,transparent:true,opacity:power,depthTest,depthWrite:false,blending:T.AdditiveBlending}))
 o.position.set(...xyz);o.scale.set(w,h,1);o.renderOrder=5
 parent.add(o);return o
}
export function line(parent,pts,color,opacity=1){
 const m=new T.Line(new T.BufferGeometry().setFromPoints(pts.map(p=>new V(...p))),new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}))
 parent.add(m);return m
}
export function ring(parent,radius,z,color,opacity=1,start=0,end=tau,n=180){
 return line(parent,Array.from({length:n+1},(_,i)=>polar(radius,start+(end-start)*i/n,z)),color,opacity)
}
