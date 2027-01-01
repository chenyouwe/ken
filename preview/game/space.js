import * as T from 'three'
import {Parts,glow,iron,gray,amber,tau,lamp} from '../machinery.js'
import {createOrdnance} from './ordnance.js'
import {gravity} from './gravity.js'
import {createVents} from './vents.js'
import {FIELD,beasts} from './voyage.js'
import {fauna,listen} from './fauna.js'
import {createCockpit} from './cockpit.js'
import {cruiser,carrier,warpaint} from './vessels.js'
import {aceSize} from './aces.js'
import {createSky} from './skydome.js'
import {createDebris,createCrystals} from './debris.js'
import {createBeacons} from './beacons.js'
import {createExhaust} from './exhaust.js'
import {flightCamera} from './flightCamera.js'
const skies={
  belt:{stone:[0x635748,0x5a5148,0x3e3c3a]},
  frost:{stone:[0x8fb0c0,0x6c93a8,0xa8c4d0]},
  ember:{stone:[0x3a2722,0x683929,0x2a1d1b]},
  void:{stone:[0x2a2636,0x463657,0x343044]}
}
const crystal=0x1ff5fb0,frost=0x18fe9ff,ember=0x1ff5a36
// Bodies made of links that trail behind the head and bend as they swim.
function serpent(count,build){
  const g=new T.Group(),links=[]
  for(let i=0;i<count;i++){const m=build(i,count);g.add(m);links.push(m)}
  return {g,swim(t,speed,sway,step){
    let x=0,y=0
    links.forEach((m,i)=>{const a=Math.sin(t*speed-i*.75)*sway*(i+1)/count;m.position.set(x,y,0);m.rotation.z=a;x-=Math.cos(a)*step*(1-i*.06);y-=Math.sin(a)*step*(1-i*.06)})
  }}
}
const makers={...fauna,
  mite(){
    const g=new T.Group(),p=new Parts(.8)
    p.hull([[-.55,0,0,.1,.1],[0,0,0,.26,.2],[.7,0,0,.02,.02]],[0x5a2a52,0x35203c,0x5a2a52,0x35203c])
    for(let i=0;i<3;i++)for(const k of [-1,1])p.strut([.2-i*.3,k*.16,0],[-.1-i*.32,k*(.7-i*.08),.1],.07,crystal,.03)
    p.box(.32,0,.13,.12,.16,.05,amber);g.add(p.mesh());glow(g,[-.3,0,.1],0xff4fae,1.5,1.5,.6)
    return {g,play(t,f){g.rotation.x=.3*Math.sin(t*13+f.phase)}}
  },
  jelly(){
    const g=new T.Group(),skin=new T.MeshBasicMaterial({color:0x5fd0ff,transparent:true,opacity:.3,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide})
    const bell=new T.Mesh(new T.SphereGeometry(1.1,20,9,0,tau,0,Math.PI*.52),skin);skin.forceSinglePass=true;bell.rotation.x=Math.PI/2;g.add(bell)
    const core=new T.Mesh(new T.SphereGeometry(.45,12,8),new T.MeshBasicMaterial({color:0xc9f4ff,transparent:true,opacity:.65}));core.position.z=.3;g.add(core)
    glow(g,[0,0,.3],0x46b8ff,4.4,4.4,.55)
    const p=new T.BufferAttribute(new Float32Array(9*9*6),3).setUsage(T.DynamicDrawUsage)
    const arms=new T.LineSegments(new T.BufferGeometry().setAttribute('position',p),new T.LineBasicMaterial({color:0x8fe4ff,transparent:true,opacity:.75}))
    arms.frustumCulled=false;g.add(arms)
    return {g,play(t,f){
      const k=1+.12*Math.sin(t*2.2+f.phase);bell.scale.set(k,1/k,k)
      let b=0
      for(let i=0;i<9;i++)for(let j=0;j<10;j++){
        const d=.75+j*.2,w=tau*i/9+.22*Math.sin(t*2-j*.6+i),x=Math.cos(w)*d,y=Math.sin(w)*d,z=-j*.13
        if(j>0)p.setXYZ(b++,x,y,z)
        if(j<9)p.setXYZ(b++,x,y,z)
      }
      p.needsUpdate=true
    }}
  },
  whale(){
    const w=[.75,1.15,1.25,1.05,.75,.42,.2]
    const body=serpent(7,i=>{
      const p=new Parts(.35),a=w[i],b=w[Math.min(6,i+1)]
      p.hull([[-1.15,0,0,b,b*.72],[0,0,0,a,a*.75],...(i?[]:[[1.1,0,-.05,.45,.32]])],[0x3d5f86,0x2c4668,0x3d5f86,0x223650])
      for(let k=0;k<3;k++)for(const s of [-1,1])p.box(-.2-k*.3,s*a*.62,a*.74,.12,.07,.05,frost)
      if(i===1)for(const s of [-1,1]){p.strut([.2,s*1,0],[-1,s*3,.1],.9,0x34547a,.12);p.strut([.1,s*1.1,.08],[-.9,s*2.8,.17],.08,frost,.03)}
      if(i===6)for(const s of [-1,1])p.strut([-.7,0,0],[-1.7,s*1.35,.05],.6,0x3d5f86,.1)
      return p.mesh()
    })
    glow(body.g,[-1.5,0,0],0x3f8fe0,9,7,.3)
    const ring=new T.Mesh(new T.RingGeometry(7.85,8,72),new T.MeshBasicMaterial({color:0x8fe9ff,transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide}));body.g.add(ring)
    return {g:body.g,play(t,f){body.swim(t+f.phase,1.3,.28,1.15);listen(ring,f)}}
  },
  leviathan:()=>dragon([0x4d2620,0x2a1a1c,0x6b3527],ember,0xff4a22),
  wyrm:()=>dragon([0x9cc0d2,0x5b8098,0xd4ecf6],frost,0x5fc8ff),  gun(f){
    const g=new T.Group(),base=new Parts(),head=new Parts(),s=f.main?1.5:1
    base.cone(0,0,-.5,.1,1,.8,iron,8);base.arc(1.05,.12,-.1,.1,0,tau,ember,24)
    head.box(0,0,.35,.9,.7,.4,gray);for(const y of f.main?[-.25,0,.25]:[0]){head.tube(.8,y,.35,.08,1.1,iron);head.box(1.35,y,.35,.03,.1,.1,ember)}
    const top=head.mesh();g.add(base.mesh(),top);g.scale.setScalar(s);glow(g,[0,0,.6],0xff5a2a,2.6,2.6,.5)
    return {g,play(){g.rotation.z=0;top.rotation.z=f.turn}}
  }
}
// Both long hunters share one skeleton.
function dragon([light,dark,fin],spark,shine){
  const body=serpent(9,(i,n)=>{
    const p=new Parts(.5),a=1.35*(1-i/n*.8)
    p.hull([[-.95,0,0,a*.8,a*.55],[0,0,0,a,a*.7],...(i?[[.6,0,0,a*.7,a*.5]]:[[1.5,0,0,.5,.3]])],[light,dark,light,dark])
    for(const s of [-1,1]){p.strut([0,s*a*.8,.1],[-.8,s*a*1.75,.3],.24,fin,.08);p.box(-.2,s*a*.45,a*.66,.5,.09,.06,spark)}
    if(!i)for(const s of [-1,1]){
      p.strut([1.1,s*.5,0],[2.3,s*.35,0],.22,0xb09a80,.14);p.box(.9,s*.5,.45,.2,.16,.1,spark)
      // A face for pilots: slanted eyes and a row of teeth.
      p.box(1.02,s*.64,.34,.26,.34,.17,spark,s*-.5,0,s*.4);if(s>0)p.box(1.5,0,-.13,.03,.72,.13,spark);for(let j=0;j<4;j++)p.strut([1.5,s*(.08+.11*j),-.12],[1.62,s*(.08+.11*j),-.34],.05,0xd8ccb4)
    }else for(const s of [-1,1])p.box(-.2,s*a*.99,.05,.5,.05,.07,spark)
    return p.mesh()
  })
  glow(body.g,[0,0,0],shine,6,6,.4)
  return {g:body.g,play(t,f){body.swim(t,f.awake?5:.8,f.awake?.45:.7,1.25)}}
}
export function createSpace(model,renderer,compact=model){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.5,400),ship=model.clone(),craft=new T.Group(),live=new T.Group(),screen=new T.Vector3()
  scene.background=new T.Color(0x05080f)
  ship.scale.setScalar(.95);craft.add(ship);scene.add(craft,live)
  const sky=createSky(scene),debris=createDebris(scene),crystals=createCrystals(scene)
  const cockpit=createCockpit(scene),beacons=createBeacons(scene),exhaust=createExhaust(scene,ship),lens=flightCamera(camera)
  const place=new T.Group();scene.add(place)
  // The flight borrows the inspection hull and Parts material. Dispose only
  // flight-owned resources, including lines and sprites on killed ships.
  const shared=model.children[0],distant=compact.children[0]
  function release(root){
    root.traverse(o=>{
      if(!o.isSprite&&o.geometry&&o.geometry!==shared.geometry&&o.geometry!==distant.geometry)o.geometry.dispose()
      if(o.material&&o.material!==shared.material)o.material.dispose()
    })
  }
  const clip=new T.Frustum(),eyeMatrix=new T.Matrix4(),bounds=new T.Sphere()
  const vents=createVents(scene)
  let wells=[]
  function settle(v){
    release(place);place.clear();vents.settle(v.vents);wells=[]
    sky.settle(v.sector)
    debris.settle(skies[v.sector])
    lens.reset(v)
    for(const w of v.wells){
      const hole=gravity(w,wells.length)
      place.add(hole.g);wells.push(hole)
    }
  }
  const edge=[];for(let i=0;i<=160;i++)edge.push(new T.Vector3(FIELD*Math.cos(tau*i/160),FIELD*Math.sin(tau*i/160),0))
  const border=new T.LineLoop(new T.BufferGeometry().setFromPoints(edge),new T.LineBasicMaterial({color:0x86cfdc,transparent:true,opacity:.4}));scene.add(border)
  const ordnance=createOrdnance(scene)
  const lock=new T.Mesh(new T.RingGeometry(1.35,1.45,40),new T.MeshBasicMaterial({color:0xffc25a,transparent:true,opacity:.9,depthTest:false}));scene.add(lock)
  // Captains fly the same hulls as the player, in other colours.
  function vessel(hull,hostile){
    const g=new T.Group(),m=hull==='cruiser'?cruiser():hull==='flagship'?carrier():compact.clone();g.add(m);m.scale.setScalar(hull==='scout'?.95:hull==='cruiser'?1.1:1.35)
    const bank=new T.Group();bank.add(m);g.add(bank)
    if(hostile){const p=warpaint(hull);p.scale.copy(m.scale);bank.add(p)}
    glow(g,[hull==='flagship'?-3.3:hull==='cruiser'?-2.1:-1.7,0,0],hostile?0xff5a3a:0x7fd6ff,hull==='flagship'?4:2.2)
    const aura=glow(g,[0,0,0],hostile?0xff8a6a:0x7fd6ff,hull==='flagship'?8.5:5,hull==='flagship'?8.5:5,0)
    let heading
    return {g,aura,play(t,f,dt){
      const diff=(heading??f.turn)-f.turn
      heading=f.turn
      const rate=Math.atan2(Math.sin(diff),Math.cos(diff))/Math.max(dt,.008)
      const slip=(f.vx??0)*Math.sin(f.turn)-(f.vy??0)*Math.cos(f.turn)
      const target=Math.max(-.58,Math.min(.58,rate*.14+slip*.043))
      bank.rotation.x+=(target-bank.rotation.x)*(1-Math.exp(-dt*7))
      aura.material.opacity=Math.max(0,aura.material.opacity-dt*3)
    }}
  }
  const types={...makers,ace:f=>vessel(f.hull,true)}
  const mates=new Map(),foes=new Map()
  let halo=null,hub=null,flash=0,hull=100,last=0,shake=0
  const calmMotion=matchMedia('(prefers-reduced-motion: reduce)')
  const drop=(map,id)=>{const o=map.get(id);live.remove(o.g);release(o.g);map.delete(id)}
  function clear(){
    release(live);live.clear();release(place);place.clear()
    ordnance.clear()
    mates.clear();foes.clear();halo=null;hub=null;hull=100;flash=0;last=0;shake=0
  }
  function reset({voyage}){
    clear();settle(voyage)
  }
  function update({voyage:v,events,fade=0},t,eco=false){
    t=v.time
    const dt=last?Math.min(.1,t-last):.016;last=t
    const {ship:s}=v
    const k=v.depth*v.depth*(3-2*v.depth)
    const calm=calmMotion.matches
    if(s.hull<hull-.5){flash=1;shake=calm?0:Math.min(1,(hull-s.hull)/9)}
    hull=s.hull;flash=Math.max(0,flash-dt*3);shake*=Math.exp(-6*dt)
    lens.update(v,dt,t,shake)
    const seat=lens.seat
    craft.position.set(s.x,s.y,s.z)
    craft.rotation.set(s.bank+(calm?0:s.roll),-s.pitch,s.turn,'ZYX')
    craft.visible=seat<.75
    ship.children[0].geometry=eco||k<.43?distant.geometry:shared.geometry
    ship.rotation.y=-s.nod*.055
    lamp.value=.22+.53*k
    border.visible=k<.45
    clip.setFromProjectionMatrix(eyeMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    sky.update(camera,k,t,flash,eco)
    debris.update(v,camera,k,t,eco,clip)
    crystals(v,camera,t,renderer.domElement.height,clip)
    beacons(v,k,t)
    exhaust(v,t,craft.visible,calm||eco)
    cockpit.update(k,camera,s,t,dt,seat,eco)
    vents.update(t,k)
    for(const hole of wells)hole.update(camera,t,k)
    if(events.some(e=>e.type==='burst'))for(const id of foes.keys())if(!v.foes.some(f=>f.id===id))drop(foes,id)
    for(const f of v.foes){
      const beast=beasts[f.kind]
      bounds.center.set(f.x,f.y,f.z)
      bounds.radius=beast?.calm?10:beast?.boss?13:beast?4:6
      if(!clip.intersectsSphere(bounds)){
        const hidden=foes.get(f.id)
        if(hidden)hidden.g.visible=false
        continue
      }
      if(!foes.has(f.id)){
        const o=types[f.kind](f)
        o.g.traverse(child=>{
          if(child.material?.side===T.DoubleSide&&child.material.transparent)child.material.forceSinglePass=true
        })
        foes.set(f.id,o);live.add(o.g)
      }
      const o=foes.get(f.id);o.g.visible=true;o.g.position.set(f.x,f.y,f.z-(f.kind==='whale'||f.kind==='manta'?1.6*(1-k):0));o.g.rotation.set(0,f.awake&&k?-k*Math.atan2(s.z-f.z,Math.max(1,Math.hypot(s.x-f.x,s.y-f.y))):0,f.turn,'ZYX')
      // Drawn looking up at the map view, the eye turns to stare at a pilot.
      if(f.kind==='eye')o.g.rotation.y+=k*Math.PI/2
      o.play(t,f,dt)
      if(f.kind==='ace'&&f.rest<.05&&f.guard>0)o.aura.material.opacity=.5
    }
    for(const m of v.mates){
      if(!mates.has(m.id)){const o=vessel(m.hull,false);mates.set(m.id,o);live.add(o.g)}
      const o=mates.get(m.id);o.g.visible=m.hp>0;o.g.position.set(m.x,m.y,m.z);o.g.rotation.z=m.turn;o.play(t,m,dt)
    }
    // The ship's own shield flares when it takes a blow, and glows in overload.
    halo??=glow(live,[0,0,0],0x7fd6ff,5,5,0);halo.visible=craft.visible;halo.position.set(s.x,s.y,s.z)
    halo.material.opacity=Math.max(v.over_>0?.35+.15*Math.sin(t*9):v.dash>0?.5:0,s.rest<.18&&s.guard>0?.55:0)
    halo.visible=craft.visible&&halo.material.opacity>.001
    if(v.station&&!hub){
      const p=new Parts();p.cone(0,0,-1.4,.6,1.5,1.1,iron,10);p.cone(0,0,.6,1.2,1.1,.4,gray,10);p.arc(3.4,.3,-.4,.24,0,tau,iron,48);p.arc(3.4,.06,-.15,.04,0,tau,ember,48)
      for(let i=0;i<4;i++){const a=tau*i/4;p.strut([Math.cos(a),Math.sin(a),-.3],[3.3*Math.cos(a),3.3*Math.sin(a),-.3],.24,gray)}
      hub=p.mesh();hub.position.set(v.station.x,v.station.y,-.6);live.add(hub);hub.userData.glow=glow(hub,[0,0,1],0xff5a2a,5)
    }
    if(hub){hub.position.z=v.station.z-.6;hub.rotation.z=v.cleared?hub.rotation.z:t*.1;hub.userData.glow.visible=!v.cleared}
    const prey=v.foes.find(f=>f.id===v.target)
    lock.visible=!!prey&&k<.5
    if(prey){lock.position.set(prey.x,prey.y,.5);lock.scale.setScalar(beasts[prey.kind]?.size??(prey.kind==='ace'?aceSize(prey):1.2));lock.geometry.setDrawRange(0,Math.ceil(40*Math.max(0,prey.hp/prey.max))*6)}
    ordnance.update(v,events,camera,craft,seat,renderer.domElement.height,eco,calm,fade)
    events.length=0
  }
  return {scene,camera,reset,clear,update,sight:lens.sight,resize:lens.resize,
    where(){screen.copy(craft.position).project(camera);return {x:(screen.x+1)*innerWidth/2,y:(1-screen.y)*innerHeight/2}}}
}
