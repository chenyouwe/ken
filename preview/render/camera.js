import {Camera} from '@babylonjs/core/Cameras/camera.js'
import {Ray} from '@babylonjs/core/Culling/ray.js'
import {Vector3} from '@babylonjs/core/Maths/math.vector.js'
import {V3,Matrix,Quaternion,sightRotation,clamp} from './math.js'

const one=new V3(1,1,1)
// A single projection is also used by the touch picker and the flight HUD.
// An off-axis frustum leaves room for the controls without tilting the ship.
export class Lens extends Camera {
  constructor(degrees,aspect,near,far){
    super('lens',new V3())
    this.upVector=new V3(0,1,0)
    this.orientation=Quaternion.Identity()
    this.pose=Matrix.Identity()
    this.lens=Matrix.Identity()
    this.degrees=degrees
    this.aspect=aspect
    this.minZ=near
    this.maxZ=far
    this.dx=this.dy=0
    this.zoom=1
    this.projectLens()
  }
  set degrees(n){this.fov=n*Math.PI/180}
  get degrees(){return this.fov*180/Math.PI}
  offset(w,h,x,y){
    this.aspect=w/h
    this.dx=2*x/w
    this.dy=-2*y/h
    this.projectLens()
  }
  projectLens(){
    Matrix.PerspectiveFovRHToRef(2*Math.atan(Math.tan(this.fov*.5)/this.zoom),this.aspect,this.minZ,this.maxZ,this.lens)
    this.lens.setRowFromFloats(2,this.dx,this.dy,this.lens.m[10],-1)
    this.freezeProjectionMatrix(this.lens)
  }
  aim(at){
    sightRotation(this.orientation,this.position,at,this.upVector)
    this.getViewMatrix(true)
  }
  _getViewMatrix(){
    return Matrix.ComposeToRef(one,this.orientation,this.position,this.pose).invert()
  }
  ray(x,y,w=innerWidth,h=innerHeight){
    const m=this.lens.m
    const dir=new V3((2*x/w-1+m[8])/m[0],(1-2*y/h+m[9])/m[5],-1)
    dir.normalize().applyQuaternion(this.orientation)
    return new Ray(this.position.clone(),dir)
  }
}

export function hitTest(ray,nodes){
  if(!nodes.length)return null
  const roots=new Set(nodes)
  const hit=nodes[0].getScene().pickWithRay(ray,m=>{
    if(!m.isEnabled()||!m.geometry||!m.isPickable||!m.isVisible)return false
    for(let n=m;n;n=n.parent)if(roots.has(n))return true
    return false
  })
  return hit?.hit?hit:null
}

// Local orbital controls. The ground view owns its own two-finger terrain
// gesture, so this listener is disabled whenever the player is on the map.
export function orbitControls(camera,canvas){
  const pointers=new Map(),delta=new V3(),shift=new V3()
  const target=new V3(),api={target,enabled:true,minDistance:0,maxDistance:Infinity,update}
  function update(){
    delta.copyFrom(camera.position).subtractInPlace(target)
    delta.setLength(clamp(delta.length(),api.minDistance,api.maxDistance))
    camera.position.copyFrom(target).addInPlace(delta)
    camera.aim(target)
  }
  function orbit(dx,dy){
    delta.copyFrom(camera.position).subtractInPlace(target)
    const d=delta.length()
    const pitch=clamp(Math.asin(clamp(delta.y/d,-1,1))+dy*.007,-1.566,1.566)
    const yaw=Math.atan2(delta.x,delta.z)-dx*.007,c=Math.cos(pitch)
    delta.set(c*Math.sin(yaw),Math.sin(pitch),c*Math.cos(yaw)).scaleInPlace(d)
    camera.position.copyFrom(target).addInPlace(delta)
  }
  function pan(dx,dy){
    const scale=2*Math.tan(camera.fov*.5)*Vector3.Distance(camera.position,target)/innerHeight
    shift.set(-dx*scale,dy*scale,0).applyQuaternion(camera.orientation)
    target.addInPlace(shift)
    camera.position.addInPlace(shift)
  }
  function zoom(factor){
    camera.position.subtractInPlace(target).scaleInPlace(factor).addInPlace(target)
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!api.enabled||pointers.size>1)return
    canvas.setPointerCapture(e.pointerId)
    if(!pointers.size)api.start?.()
    pointers.set(e.pointerId,e)
  })
  canvas.addEventListener('pointermove',e=>{
    const prev=pointers.get(e.pointerId)
    if(!api.enabled||!prev)return
    const dx=e.clientX-prev.clientX,dy=e.clientY-prev.clientY
    if(pointers.size===2){
      const other=[...pointers.values()].find(p=>p!==prev)
      const distance=p=>Math.max(6,Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY))
      zoom(distance(prev)/distance(e));pan(dx*.5,dy*.5)
    }else if(e.buttons&6||e.shiftKey)pan(dx,dy)
    else orbit(dx,dy)
    pointers.set(e.pointerId,e)
    update();api.change?.()
  })
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
    if(pointers.delete(e.pointerId)&&!pointers.size)api.end?.()
  })
  canvas.addEventListener('wheel',e=>{
    if(!api.enabled)return
    e.preventDefault()
    api.start?.()
    zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?26:1),-180,180)*.00165))
    update();api.change?.();api.end?.()
  },{passive:false})
  canvas.addEventListener('contextmenu',e=>{if(api.enabled)e.preventDefault()})
  return api
}
