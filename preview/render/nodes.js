import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js'
import {Mesh} from '@babylonjs/core/Meshes/mesh.js'
import {Geometry} from '@babylonjs/core/Meshes/geometry.js'
import {Material} from '@babylonjs/core/Materials/material.js'
import {Constants} from '@babylonjs/core/Engines/constants.js'
import '@babylonjs/core/Meshes/thinInstanceMesh.js'
import {V3,Quaternion,attitude,axisX,axisZ} from './math.js'
import {Stream} from './shapes.js'

const spin=Quaternion.Identity(),empty=Object.freeze([])
const node=Base=>class extends Base {
  constructor(name){
    super(name)
    this.position=new V3()
    this.metadata={}
  }
  get children(){return this._children??empty}
  get visible(){return this.isEnabled(false)}
  set visible(value){this.setEnabled(!!value)}
  get orientation(){
    if(!this.rotationQuaternion)this.rotationQuaternion=Quaternion.FromEulerVector(this.rotation)
    return this.rotationQuaternion
  }
  angles(x,y,z){attitude(this.orientation,x,y,z)}
  rotateX(a){this.orientation.multiplyInPlace(Quaternion.RotationAxisToRef(axisX,a,spin))}
  rotateZ(a){this.orientation.multiplyInPlace(Quaternion.RotationAxisToRef(axisZ,a,spin))}
  localToWorld(p){return p.transform(this.computeWorldMatrix(true))}
  add(...objects){for(const obj of objects)obj.parent=this}
  clear(){for(const child of this.getChildren())child.dispose()}
  visit(fn){
    fn(this)
    for(const child of this.children)child.visit(fn)
  }
  duplicate(target){
    target.position.copyFrom(this.position)
    target.scaling.copyFrom(this.scaling)
    if(this.rotationQuaternion)target.rotationQuaternion=this.rotationQuaternion.clone()
    else target.rotation.copyFrom(this.rotation)
    target.visible=this.visible
    for(const child of this.children)target.add(child.duplicate())
    return target
  }
}
export class Group extends node(TransformNode) {
  constructor(name='group'){super(name)}
  duplicate(){return super.duplicate(new Group(this.name))}
}
export class Stage extends Group {
  constructor(name){super(name??'stage')}
  // Skip whole branches before Babylon evaluates bounds. Inactive scenes,
  // detached hull templates and hidden districts never enter the draw list.
  collect(list){
    list.length=0
    gather(this,list)
  }
}
function gather(node,list){
  if(!node.visible)return
  if(node instanceof Body&&node.prepare())list.push(node)
  for(const child of node.children)gather(child,list)
}
export class Body extends node(Mesh) {
  constructor(shape,surface,primitive=Constants.MATERIAL_TriangleFillMode){
    super(surface.name||'geometry')
    this.alphaIndex=0
    this.shape=shape
    this.surface=surface
    this.primitive=primitive
    this.sideOrientation=Material.CounterClockWiseSideOrientation
    this.hasVertexAlpha=false
    this.streams=[]
    this.onAfterRenderObservable.add(()=>{
      const stats=this.getScene().metadata.stats
      stats.calls++
      if(!this.primitive&&!this.surface.wireframe)stats.triangles+=this.subMeshes[0].indexCount*(this.count??1)/3
    })
  }
  set surface(value){
    if(value===this._surface)return
    this.releaseSurface()
    this._surface=value
    value.refs=(value.refs??0)+1
    this.material=null
  }
  get surface(){return this._surface}
  releaseSurface(){
    const surface=this._surface
    if(surface&&--surface.refs===0)surface.dispose?.()
    this._surface=null
  }
  duplicate(){
    const copy=this.instanceMatrix?new Batch(this.shape,this.surface,this.instanceMatrix.count):new Body(this.shape,this.surface,this.primitive)
    if(this.instanceMatrix){
      copy.count=this.count
      copy.instanceMatrix.array.set(this.instanceMatrix.array)
    }
    copy.alphaIndex=this.alphaIndex
    copy.alwaysSelectAsActiveMesh=this.alwaysSelectAsActiveMesh
    copy.isPickable=this.isPickable
    return super.duplicate(copy)
  }
  dispose(...args){
    if(this.isDisposed())return
    this.releaseSurface()
    super.dispose(...args)
  }
  upload(){
    const shape=this.shape
    this.uploaded=shape
    this.streams.length=0
    // Thin instance buffers are geometry attributes, unique to each batch.
    // Other copies share Babylon geometry, including buildings and shadows.
    const reuse=!this.instanceMatrix&&shape.gpu&&!shape.gpu.isDisposed()
    const geo=reuse?shape.gpu:new Geometry(Geometry.RandomId(),this.getScene())
    if(!this.instanceMatrix)shape.gpu=geo
    this.isUnIndexed=!shape.indices
    for(const [name,stream] of Object.entries(shape.attributes)){
      if(stream.instanced)continue
      if(!reuse)geo.setVerticesData(name,stream.array,!!stream.updatable,stream.itemSize)
      if(stream.updatable)this.streams.push({name,stream,version:stream.version})
    }
    if(!reuse&&shape.indices)geo.setIndices(shape.indices)
    geo.applyToMesh(this)
    if(this.instanceMatrix){
      for(const [name,stream] of [['matrix',this.instanceMatrix],...Object.entries(shape.attributes)]){
        if(!stream.instanced)continue
        this.thinInstanceSetBuffer(name,stream.array,stream.itemSize,false)
        this.streams.push({name,stream,version:stream.version})
      }
    }
  }
  prepare(){
    const g=this.shape,n=Math.min(g.count,g.limit)
    if(!n||this.count===0||this.surface.opacity<=0)return false
    if(g!==this.uploaded)this.upload()
    let moved=false
    if(this.instanceMatrix)this.thinInstanceCount=this.count
    for(const item of this.streams){
      const {name,stream}=item
      if(stream.version===item.version)continue
      item.version=stream.version
      if(stream.instanced){
        this.thinInstanceBufferUpdated(name)
        moved=true
      }else{
        this.updateVerticesData(name,stream.array,name==='position'&&!this.alwaysSelectAsActiveMesh)
      }
    }
    if(moved&&this.thinInstanceEnablePicking)this.thinInstanceRefreshBoundingInfo(true)
    const sub=this.subMeshes[0]
    sub.indexStart=g.start??0
    sub.indexCount=n
    if(this.isUnIndexed){sub.verticesStart=sub.indexStart;sub.verticesCount=n}
    if(!this.material)this.material=this.surface.compile(this.getScene(),this)
    return true
  }
}

export class Batch extends Body {
  constructor(shape,surface,capacity){
    super(shape,surface)
    this.instanceMatrix=new Stream(new Float32Array(capacity*16),16,true)
    this.count=capacity
    this.alwaysSelectAsActiveMesh=true
  }
  setMatrixAt(i,m){m.copyToArray(this.instanceMatrix.array,i*16)}
}
export class Points extends Body {
  constructor(g,s){super(g,s,Constants.MATERIAL_PointListDrawMode)}
}
export class Segments extends Body {
  constructor(g,s){super(g,s,Constants.MATERIAL_LineListDrawMode)}
}
export class Loop extends Body {
  constructor(g,s){super(g,s,Constants.MATERIAL_LineLoopDrawMode)}
}
export class Strip extends Body {
  constructor(g,s){super(g,s,Constants.MATERIAL_LineStripDrawMode)}
}
