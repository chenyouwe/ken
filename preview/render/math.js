import {Vector2,Vector3,Vector4,Matrix,Quaternion} from '@babylonjs/core/Maths/math.vector.js'
import {Frustum} from '@babylonjs/core/Maths/math.frustum.js'
import {Color3} from '@babylonjs/core/Maths/math.color.js'
export {Vector2,Vector4,Matrix,Quaternion,Color3}

export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
export function smoothstep(n,a,b){
  const t=clamp((n-a)/(b-a),0,1)
  return t*t*(3-2*t)
}
export const rgb=hex=>Color3.FromInts(hex>>16&255,hex>>8&255,hex&255)
export const axisX=new Vector3(1,0,0),axisZ=new Vector3(0,0,1)
const spin=Quaternion.Identity(),basis=Matrix.Identity()

// Mutable scratch vectors for the flight computer and terrain sampler.
// Babylon's default arithmetic returns a new vector at each step.
export class V3 extends Vector3 {
  clone(){return new V3(this.x,this.y,this.z)}
  addScaledVector(v,s){return this.addInPlaceFromFloats(v.x*s,v.y*s,v.z*s)}
  setLength(n){return this.normalize().scaleInPlace(n)}
  subVectors(a,b){return a.subtractToRef(b,this)}
  crossVectors(a,b){return Vector3.CrossToRef(a,b,this)}
  distanceTo(v){return Vector3.Distance(this,v)}
  distanceToSquared(v){return Vector3.DistanceSquared(this,v)}
  angleTo(v){return Math.acos(clamp(this.dot(v)/(this.length()*v.length()),-1,1))}
  lerp(v,k){return Vector3.LerpToRef(this,v,k,this)}
  lerpVectors(a,b,k){return Vector3.LerpToRef(a,b,k,this)}
  transform(m){return Vector3.TransformCoordinatesToRef(this,m,this)}
  transformDirection(m){return Vector3.TransformNormalToRef(this,m,this).normalize()}
  applyQuaternion(q){return this.rotateByQuaternionToRef(q,this)}
  applyAxisAngle(axis,a){return this.applyQuaternion(Quaternion.RotationAxisToRef(axis,a,spin))}
  fromBufferAttribute(attr,i){return Vector3.FromArrayToRef(attr.array,i*attr.itemSize,this)}
  ndc(lens){return this.transform(lens.getViewMatrix()).transform(lens.getProjectionMatrix())}
}

// The hull and all flight assets use +X forward, +Z dorsal and a right-handed
// frame. Apply roll, then pitch and finally heading about the sector normal.
export function attitude(q,x,y,z){
  const a=Math.cos(x*.5),b=Math.sin(x*.5),c=Math.cos(y*.5),d=Math.sin(y*.5),e=Math.cos(z*.5),f=Math.sin(z*.5)
  return q.set(b*c*e-a*d*f,a*d*e+b*c*f,a*c*f-b*d*e,a*c*e+b*d*f)
}
export function sightRotation(q,eye,at,up){
  Matrix.LookAtRHToRef(eye,at,up,basis)
  return Quaternion.FromRotationMatrixToRef(basis,q).conjugateInPlace()
}
export class Pose {
  position=new V3()
  scaling=new V3(1,1,1)
  orientation=Quaternion.Identity()
  matrix=Matrix.Identity()
  angles(x,y,z){attitude(this.orientation,x,y,z)}
  rotateZ(z){this.orientation.multiplyInPlace(Quaternion.RotationAxisToRef(axisZ,z,spin))}
  compose(){return Matrix.ComposeToRef(this.scaling,this.orientation,this.position,this.matrix)}
}

export class Bounds {
  constructor(center=new V3(),radius=0){this.center=center;this.radius=radius}
}
export class Visibility {
  matrix=Matrix.Identity()
  planes=Frustum.GetPlanes(this.matrix)
  setCamera(camera){
    camera.getViewMatrix().multiplyToRef(camera.getProjectionMatrix(),this.matrix)
    Frustum.GetPlanesToRef(this.matrix,this.planes)
  }
  intersectsSphere({center,radius}){
    for(const plane of this.planes)if(plane.dotCoordinate(center)<-radius)return false
    return true
  }
}
