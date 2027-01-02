import * as G from '../render/index.js'
import {Parts} from '../machinery.js'
import {railMaterial} from './materials.js'
import {TOWN} from './terrain.js'
const GATE=.0452,GROW=.0045,STEP=.0028
const sleeper=0x5a5550,steel=0x8d949a,deck=0x6d7074,pier=0x7d8083,strip=0x14fd8f0
// Shortest route from one base rim to another. Valleys and water are bridged,
// and where the smoothed grade runs below a ridge the ground hides it: a tunnel.
// Each end stops at the rim of its base, however far that has grown.
export function route(a,b,ground,ends=[9.9,9.9]){
  const [GA,GB]=ends.map(edge=>GATE+(edge-9.9)*GROW)
  const from=new G.V3(...a),to=new G.V3(...b),angle=from.angleTo(to)
  const axis=new G.V3().crossVectors(from,to).normalize(),n=Math.max(8,Math.ceil((angle-GA-GB)/STEP))
  const points=Array.from({length:n+1},(_,i)=>from.clone().applyAxisAngle(axis,GA+(angle-GA-GB)*i/n))
  const land=points.map(p=>ground(p)),last=n
  let grade=land.map((h,i)=>Math.max(h,1.0016))
  for(let k=0;k<3;k++)grade=grade.map((_,i)=>{
    const w=Math.min(7,i,last-i);let s=0
    for(let j=-w;j<=w;j++)s+=grade[i+j]
    return s/(2*w+1)
  })
  return points.map((p,i)=>({at:p.scaleInPlace(grade[i]+.0007),up:p.clone().normalize(),gap:grade[i]-land[i]}))
}
export function createRail(path){
  const root=new G.Group(),p=new Parts(1),middle=path[path.length>>1].at.clone()
  root.position.copyFrom(middle);root.scaling.setAll(TOWN)
  const local=path.map(({at})=>at.clone().subtractInPlace(middle).scaleInPlace(1/TOWN))
  for(let i=1;i<path.length;i++){
    const a=local[i-1],b=local[i],up=path[i].up,dir=b.clone().subtractInPlace(a),len=dir.length()
    dir.normalize();const side=new G.V3().crossVectors(dir,up).normalize()
    const beam=(offset,lift,w,h,color)=>{
      const q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>side.clone().scaleInPlace(offset+x*w/2).addScaledVector(up,lift+y*h/2))
      const f=q.map(v=>v.clone().addInPlace(a).asArray()),g=q.map(v=>v.clone().addInPlace(b).asArray())
      for(let j=0;j<4;j++)p.quad(f[j],f[(j+1)%4],g[(j+1)%4],g[j],color)
    }
    const bridge=path[i].gap>.0009||path[i-1].gap>.0009
    beam(0,bridge?-.03:-.05,bridge?.52:.62,bridge?.12:.16,bridge?deck:sleeper)
    for(const s of [-1,1])beam(s*.13,.05,.035,.05,steel)
    if(bridge){for(const s of [-1,1])beam(s*.27,.05,.02,.02,strip)}
    if(bridge&&i%3===0){
      const depth=Math.min(9,path[i].gap/TOWN+.4),foot=b.clone().addScaledVector(up,-depth)
      p.strut(b.clone().addScaledVector(up,-.08).asArray(),foot.asArray(),.16,pier,.22)
    }
  }
  const track=p.mesh(railMaterial);track.alwaysSelectAsActiveMesh=true;root.add(track)
  const car=new Parts(1)
  car.box(0,0,.16,.62,.2,.2,0xf0f2f3);car.box(0,0,.18,.56,.206,.06,0x2232a30);car.box(0,0,.075,.6,.21,.02,0x1ffa24a);for(const k of [-1,1])car.box(0,k*.07,.265,.56,.022,.012,0x1ffe2b8)
  const body=car.mesh(railMaterial),nose=new Parts(1)
  nose.hull([[-.31,0,.16,.1,.1],[.1,0,.16,.1,.1],[.42,0,.1,.04,.03]],[0xf0f2f3,0x8f969b])
  nose.box(.36,0,.13,.03,.09,.02,0x1fff0d8);nose.box(-.1,0,.075,.4,.21,.02,0x1ffa24a);nose.box(-.08,0,.262,.4,.05,.012,0x1ffe2b8)
  const head=nose.mesh(railMaterial)
  // Rolling stock is drawn larger than scale, so it reads from above.
  const SIZE=1.7,train=[head.duplicate(),...Array.from({length:5},()=>body.duplicate()),head.duplicate()],half=(train.length-1)/2
  train.forEach(m=>{m.alwaysSelectAsActiveMesh=true;m.scaling.setAll(SIZE);root.add(m)})
  const x=new G.V3(),z=new G.V3(),y=new G.V3()
  const vertices=track.shape.attributes.position.count,length=local.length-1
  return {root,update(done,progress,t){
    track.shape.setDrawRange(0,done?Infinity:Math.floor(vertices*progress/6)*6)
    train.forEach(m=>m.visible=done)
    if(!done)return
    // Run to the far platform, wait, and come back.
    const travel=Math.max(4,length*.17),wait=2.5,phase=t%(2*(travel+wait))
    const out=phase<travel+wait,k=Math.min(1,(out?phase:phase-travel-wait)/travel),e=k*k*(3-2*k)
    const gap=.67*SIZE/(STEP/TOWN),ends=(half+.4)*gap,centre=ends+(length-2*ends)*(out?e:1-e)
    train.forEach((m,i)=>{
      const s=Math.max(0,Math.min(length-.001,centre+(half-i)*gap)),j=Math.floor(s),f=s-j
      m.position.lerpVectors(local[j],local[j+1],f)
      z.copyFrom(path[j].up);x.subVectors(local[j+1],local[j]).normalize();if(i===train.length-1)x.negateInPlace()
      y.crossVectors(z,x).normalize();x.crossVectors(y,z)
      G.Quaternion.RotationQuaternionFromAxisToRef(x,y,z,m.orientation)
    })
  },dispose(){root.dispose()}}
}
