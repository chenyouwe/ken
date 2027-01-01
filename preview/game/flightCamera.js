import * as T from 'three'
import {inSpace} from './pilot.js'

const path=()=>({p:new T.Vector3(),q:new T.Quaternion()})
const smooth=n=>n*n*(3-2*n)
const clamp=n=>Math.max(0,Math.min(1,n))
// All three poses use the same projection for drawing, aiming and pointer
// input. The chase offset rotates in the ship's local pitch/yaw frame.
export function flightCamera(camera){
  const above=path(),behind=path(),pilot=path(),face=new T.Matrix4()
  const eye=new T.Vector3(),aim=new T.Vector3(),dir=new T.Vector3(),up=new T.Vector3(0,0,1)
  const flat=new T.Vector3(0,1,0),roll=new T.Quaternion(),axis=new T.Vector3(0,0,1)
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const spot=new T.Vector3()
  let w=1,h=1,high=0,seat=0,far=30,lean=0,lag=0,zoom=0,boost=0
  const center=()=>({x:w*.5,y:h*(.5-high)})
  function project(){
    if(high)camera.setViewOffset(w,h,0,h*high,w,h)
    else camera.clearViewOffset()
    camera.updateProjectionMatrix()
  }
  function orientation(target,p,at,vertical,bank=0){
    target.p.copy(p)
    target.q.setFromRotationMatrix(face.lookAt(p,at,vertical))
    if(bank)target.q.multiply(roll.setFromAxisAngle(axis,bank))
  }
  return {
    get seat(){return smooth(seat)},
    reset(v){
      seat=Number(v.view==='cockpit')
      lean=lag=zoom=boost=0
    },
    resize(width,height){
      w=width;h=height;camera.aspect=w/h
      far=Math.max(26,8.3/(Math.tan(21*Math.PI/180)*camera.aspect))
      project()
    },
    update(v,dt,t,shake){
      const s=v.ship,k=smooth(v.depth),calm=motion.matches,tall=w<h
      const speed=Math.hypot(s.vx,s.vy,s.vz)
      const ease=1-Math.exp(-6*dt)
      seat=clamp(seat+(v.view==='cockpit'?dt:-dt)/.5)
      const inside=smooth(seat)
      zoom+=((calm?0:Math.min(1,speed/11))-zoom)*ease
      boost+=((!calm&&v.dash>0?1:0)-boost)*(1-Math.exp(-10*dt))
      lean+=((calm?0:-s.bank)-lean)*ease
      lag+=((calm?0:s.spin*.078)-lag)*(1-Math.exp(-12*dt))
      // Let the horizon stay legible while the airframe rolls around it.
      const jolt=calm?0:shake*Math.sin(t*58)*.024-Math.sin(s.roll)*.044
      const n=far*(1+.055*zoom)
      aim.set(s.x+s.vx*.19,s.y+s.vy*.19,0)
      eye.copy(aim);eye.y-=n*.46;eye.z=n*.89
      orientation(above,eye,aim,flat,jolt)
      if(k>0||inSpace(v.view)){
        const a=s.turn,c=Math.cos(s.pitch),z=Math.sin(s.pitch)
        dir.set(c*Math.cos(a),c*Math.sin(a),z)
        eye.set(s.x,s.y,s.z)
        aim.copy(eye).addScaledVector(dir,14)
        orientation(pilot,eye,aim,up,lean*.36+jolt)
        const yaw=a+lag,pitch=s.pitch-(calm?0:s.rise*.055)
        const ahead=Math.cos(pitch),lift=Math.sin(pitch)
        const back=(tall?6.25:5.35)+zoom*.46+boost*.57,height=back*(tall?.30:.31)
        const horizontal=back*ahead+height*lift
        eye.x-=Math.cos(yaw)*horizontal;eye.y-=Math.sin(yaw)*horizontal
        eye.z+=height*ahead-back*lift+back*jolt*.35
        orientation(behind,eye,aim,up,lean*.19+jolt)
        behind.p.lerp(pilot.p,inside)
        behind.q.slerp(pilot.q,inside)
        camera.position.lerpVectors(above.p,behind.p,k)
        camera.quaternion.slerpQuaternions(above.q,behind.q,k)
      }else{
        camera.position.copy(above.p);camera.quaternion.copy(above.q)
      }
      const fov=42+k*((tall?67:59)+zoom*4.2+boost*8+inside*4-42)
      const bias=k*(tall?.067:.059)
      if(Math.abs(fov-camera.fov)>.025||bias!==high){
        camera.fov=fov;camera.near=.48-.39*k;high=bias;project()
      }
      camera.updateMatrixWorld()
    },
    sight:{
      center,
      cone(a){return Math.tan(a)*camera.projectionMatrix.elements[5]*h/2},
      at(o){
        spot.set(o.x,o.y,o.z??0).applyMatrix4(camera.matrixWorldInverse)
        const unit=h/2*camera.projectionMatrix.elements[5],front=spot.z<-.08,d=Math.max(.08,-spot.z)
        return {front,x:w*.5+spot.x/d*unit,y:h*(.5-high)-spot.y/d*unit,dx:spot.x,dy:-spot.y,unit:unit/d}
      }
    }
  }
}
