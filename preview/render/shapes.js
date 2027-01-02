import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js'
import {CreateIcoSphereVertexData} from '@babylonjs/core/Meshes/Builders/icoSphereBuilder.pure.js'
import {Matrix,V3} from './math.js'

// Keep typed arrays for rebuilding a lost context, generating tangents and
// editing dynamic geometry. Only dirty streams are sent to Babylon.
export class Stream {
  constructor(data,itemSize,instanced=false){
    this.array=data instanceof Float32Array?data:new Float32Array(data)
    this.itemSize=itemSize
    this.instanced=instanced
    this.count=this.array.length/itemSize
    this.version=0
  }
  dynamic(){this.updatable=true;return this}
  set needsUpdate(yes){if(yes)++this.version}
  getX(i){return this.array[i*this.itemSize]}
  getY(i){return this.array[i*this.itemSize+1]}
  getZ(i){return this.array[i*this.itemSize+2]}
  setX(i,x){this.array[i*this.itemSize]=x}
  setXY(i,x,y){const a=this.array,j=i*this.itemSize;a[j]=x;a[j+1]=y}
  setXYZ(i,x,y,z){const a=this.array,j=i*this.itemSize;a[j]=x;a[j+1]=y;a[j+2]=z}
  setXYZW(i,x,y,z,w){this.setXYZ(i,x,y,z);this.array[i*this.itemSize+3]=w}
}
export class Shape {
  attributes={}
  limit=Infinity
  setAttribute(name,stream){this.attributes[name]=stream;return this}
  channel(name,data,size){return this.setAttribute(name,new Stream(data,size))}
  setIndex(indices){
    const data=indices instanceof Uint16Array||indices instanceof Uint32Array?indices:
      indices.some(v=>v>=65536)?new Uint32Array(indices):new Uint16Array(indices)
    this.indices=data
    return this
  }
  setFromPoints(points){return this.channel('position',points.flatMap(p=>p.asArray()),3)}
  get count(){return this.indices?.length??this.attributes.position.count}
  setDrawRange(start,count){this.start=start;this.limit=count}
  computeVertexNormals(){
    const p=this.attributes.position
    const n=this.attributes.normal??=new Stream(new Float32Array(p.array.length),3)
    const indices=this.indices??Array.from({length:p.count},(_,i)=>i)
    VertexData.ComputeNormals(p.array,indices,n.array,{useRightHandedSystem:true})
    n.needsUpdate=true
    return this
  }
  rotateX(angle){
    const m=Matrix.RotationX(angle),point=new V3()
    for(const a of [this.attributes.position,this.attributes.normal]){
      if(!a)continue
      for(let i=0;i<a.count;i++){
        point.fromBufferAttribute(a,i).transform(m)
        a.setXYZ(i,point.x,point.y,point.z)
      }
    }
    return this
  }
}
const tau=Math.PI*2
// Surfaces below have counterclockwise winding in the right-handed scene.
export function grid(cols,rows,at){
  const p=[],n=[],uv=[],idx=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows,[x,y,z,nx,ny,nz]=at(u,v)
    p.push(x,y,z);n.push(nx,ny,nz);uv.push(u,v)
    if(i&&j){const k=j*(cols+1)+i;idx.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)}
  }
  return solid(p,n,uv,idx)
}
function solid(p,n,uv,idx){
  return new Shape().channel('position',p,3).channel('normal',n,3).channel('uv',uv,2).setIndex(idx)
}
export function sheet(w=1,h=1){
  return grid(1,1,(u,v)=>[(u-.5)*w,(v-.5)*h,0,0,0,1])
}
export function annulus(r,R=1,segments=64,rows=1,start=0,arc=tau,sides=0){
  return grid(segments,rows,(u,v)=>{
    const a=start+u*arc
    const d=(R+(r-R)*v)/(sides?Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a))):1)
    return [d*Math.cos(a),d*Math.sin(a),0,0,0,1]
  })
}
export function disc(r,n){return annulus(0,r,n)}
export function ball(radius=1,cols=32,rows=16,phi=0,arc=tau,theta=0,span=Math.PI){
  return grid(cols,rows,(u,v)=>{
    const a=phi+u*arc,b=theta+(1-v)*span
    const x=-Math.cos(a)*Math.sin(b),y=Math.cos(b),z=Math.sin(a)*Math.sin(b)
    return [radius*x,radius*y,radius*z,x,y,z]
  })
}
export function ico(radius,level){
  const {positions,normals,uvs,indices}=CreateIcoSphereVertexData({radius,subdivisions:level+1,flat:false})
  for(let i=0;i<indices.length;i+=3){const a=indices[i];indices[i]=indices[i+1];indices[i+1]=a}
  return solid(positions,normals,uvs,indices)
}
export function block(w=1,h=1,d=1,nx=1,ny=1,nz=1){
  const p=[],n=[],uv=[],idx=[],dim=[w,h,d],steps=[nx,ny,nz]
  for(let k=0;k<3;k++)for(const s of [-1,1]){
    const a=(k+1)%3,b=(k+2)%3,cols=steps[a],rows=steps[b]
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const xyz=[0,0,0],normal=[0,0,0],u=i/cols,v=j/rows
      xyz[a]=(u-.5)*dim[a]*s;xyz[b]=(v-.5)*dim[b];xyz[k]=dim[k]*.5*s;normal[k]=s
      const t=p.length/3
      p.push(...xyz);n.push(...normal);uv.push(u,v)
      if(i&&j)idx.push(t-cols-2,t-cols-1,t,t-cols-2,t,t-1)
    }
  }
  return solid(p,n,uv,idx)
}
export function cylinder(top,bottom,h,cols=16,rows=1,open=false){
  const p=[],n=[],uv=[],idx=[],slope=(bottom-top)/h,f=1/Math.hypot(1,slope)
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows,r=bottom+(top-bottom)*v,x=Math.sin(u*tau),z=Math.cos(u*tau)
    const t=p.length/3
    p.push(x*r,(v-.5)*h,z*r);n.push(x*f,slope*f,z*f);uv.push(u,v)
    if(i&&j)idx.push(t-cols-2,t-cols-1,t,t-cols-2,t,t-1)
  }
  if(!open)for(const side of [1,-1]){
    const t=p.length/3,r=side>0?top:bottom
    p.push(0,side*h*.5,0);n.push(0,side,0);uv.push(.5,.5)
    for(let i=0;i<=cols;i++){
      const a=i*tau/cols,x=Math.sin(a)*side,z=Math.cos(a)
      p.push(r*x,side*h*.5,r*z);n.push(0,side,0);uv.push(.5+x*.5,.5+z*.5)
      if(i)idx.push(t,t+i,t+i+1)
    }
  }
  return solid(p,n,uv,idx)
}
export function edges(shape){
  const positions=shape.attributes.position
  const idx=[]
  for(let i=0;i<shape.count;i+=3){
    const a=shape.indices?.[i]??i,b=shape.indices?.[i+1]??i+1,c=shape.indices?.[i+2]??i+2
    idx.push(a,b,b,c,c,a)
  }
  return new Shape().setAttribute('position',positions).setIndex(idx)
}
