import * as T from 'three'
// Continuous camera from orbit to street level. The aim is a point on the
// ground, so zooming out never loses the place the player was looking at.
export const NEAR=.012
export function createRig(camera,canvas,{radius,active,changed,animated,tap}){
  const at=new T.Vector3(-.2,.08,.95).normalize(),back=new T.Vector3(0,-1,0)
  const right=new T.Vector3(),turn=new T.Quaternion(),v=new T.Vector3(),axis=new T.Vector3()
  let dist=2.4,home=2.4,far=3.4,touched=false,lean=.86,flight=null,height=1
  const level=()=>back.addScaledVector(at,-back.dot(at)).normalize()
  level()
  // Look straight down from orbit and lean towards the horizon on approach.
  const tilt=()=>lean*(1-T.MathUtils.smoothstep(dist,.09,1.3))
  function aim(next){
    turn.setFromUnitVectors(at,next)
    back.applyQuaternion(turn);at.copy(next);level()
  }
  function apply(){
    const a=tilt(),ground=radius(at)
    camera.position.copy(at).multiplyScalar(ground+dist*Math.cos(a)).addScaledVector(back,dist*Math.sin(a))
    v.copy(camera.position).normalize()
    const floor=radius(v)+.0035
    if(camera.position.length()<floor)camera.position.setLength(floor)
    camera.up.copy(at).multiplyScalar(Math.sin(a)).addScaledVector(back,-Math.cos(a))
    camera.lookAt(v.copy(at).multiplyScalar(ground))
    camera.near=T.MathUtils.clamp(dist*.08,.0007,.008)
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
  }
  const caster=new T.Raycaster(),ball=new T.Sphere(new T.Vector3()),hit=new T.Vector3()
  function ray(x,y){
    caster.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),camera)
    return caster
  }
  // March to the relief so a tap on a ridge does not select what lies behind.
  function pick(x,y){
    const {ray:line}=ray(x,y)
    ball.radius=1.045
    if(!line.intersectSphere(ball,hit))return null
    let near=ball.containsPoint(line.origin)?0:line.origin.distanceTo(hit),before=near
    const end=near+.5*Math.sqrt(ball.radius)+dist*3
    const steps=160,above=t=>{line.at(t,hit);return hit.length()-radius(v.copy(hit).normalize())}
    for(let i=0;i<=steps;i++){
      const t=near+(end-near)*(i/steps)**2
      if(above(t)<0){
        let a=before,b=t
        for(let j=0;j<12;j++){const m=(a+b)/2;above(m)<0?b=m:a=m}
        line.at(b,hit)
        return hit.clone().normalize()
      }
      before=t
    }
    return null
  }
  function zoom(factor,point){
    flight=null
    touched=true
    const next=T.MathUtils.clamp(dist*factor,NEAR,far),k=1-next/dist
    if(point&&k>0)aim(v.copy(at).lerp(point,Math.min(1,k)).normalize().clone())
    dist=next;changed()
  }
  function pan(dx,dy){
    const scale=dist*2*Math.tan(camera.fov*Math.PI/360)/height
    right.crossVectors(at,back)
    axis.copy(at).addScaledVector(right,-dx*scale).addScaledVector(back,-dy*scale/Math.max(.45,Math.cos(tilt()))).normalize()
    aim(axis.clone());changed()
  }
  function orbit(dx,dy){
    back.applyAxisAngle(at,-dx*.006);level()
    lean=T.MathUtils.clamp(lean-dy*.005,.05,1.3);changed()
  }
  const touches=new Map()
  let moved=0,spread=null
  const gesture=()=>{
    const [a,b]=[...touches.values()]
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y),a:Math.atan2(b.y-a.y,b.x-a.x)}
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!active())return
    if(!touches.size)moved=0
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY,button:e.button})
    canvas.setPointerCapture(e.pointerId)
    flight=null
    if(touches.size===2){spread=gesture();moved=99}
  })
  canvas.addEventListener('pointermove',e=>{
    const p=touches.get(e.pointerId)
    if(!p||!active())return
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    p.x=e.clientX;p.y=e.clientY
    if(touches.size===1){
      moved+=Math.hypot(dx,dy)
      if(moved<6)return
      if(p.button===2||e.shiftKey)orbit(dx,dy);else pan(dx,dy)
    }else if(touches.size===2){
      const next=gesture()
      const twist=Math.atan2(Math.sin(next.a-spread.a),Math.cos(next.a-spread.a))
      orbit(twist/.006,next.y-spread.y)
      if(spread.d>8&&next.d>8)zoom(spread.d/next.d,next.d>spread.d?pick(next.x,next.y):null)
      spread=next
    }
  })
  function release(e){
    const p=touches.get(e.pointerId)
    if(!touches.delete(e.pointerId))return
    if(active()&&e.type==='pointerup'&&!touches.size&&moved<6&&p.button!==2)tap(e.clientX,e.clientY)
  }
  canvas.addEventListener('pointerup',release)
  canvas.addEventListener('pointercancel',release)
  canvas.addEventListener('contextmenu',e=>{if(active())e.preventDefault()})
  canvas.addEventListener('wheel',e=>{
    if(!active())return
    e.preventDefault()
    const pixels=e.deltaY*(e.deltaMode?30:1)
    zoom(Math.exp(T.MathUtils.clamp(pixels,-240,240)*.0016),pixels<0?pick(e.clientX,e.clientY):null)
  },{passive:false})
  return {
    at,apply,ray,pick,zoom,
    get dist(){return dist},
    frame(viewHeight,orbitDistance){
      height=viewHeight;home=orbitDistance;far=home*1.35
      dist=touched?Math.min(dist,far):home
    },
    get home(){return home},
    fly(target,distance){
      touched=true
      const goal=new T.Vector3(...target).normalize()
      if(!animated()){aim(goal);dist=distance;changed();return}
      flight={from:at.clone(),goal,start:performance.now(),d:dist,distance}
      changed()
    },
    advance(now){
      if(!flight)return false
      const {from,goal,start,d,distance}=flight,k=Math.min(1,Math.max(0,(now-start)/1300)),u=k*k*(3-2*k)
      turn.setFromUnitVectors(from,goal)
      const part=new T.Quaternion().slerp(turn,u)
      aim(from.clone().applyQuaternion(part).normalize())
      dist=d*Math.pow(distance/d,u)
      if(k===1)flight=null
      return true
    }
  }
}
