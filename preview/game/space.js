import {illuminate} from './illumination.js'
import * as G from '../render/index.js'
import {Parts,glow,iron,gray,tau,lamp,engineHeat} from '../machinery.js'
import {createOrdnance} from './ordnance.js'
import {gravity} from './gravity.js'
import {createVents} from './vents.js'
import {FIELD,beasts} from './voyage.js'
import {createFauna} from './fauna.js'
import {createCockpit} from './cockpit.js'
import {cruiser,carrier,warpaint} from './vessels.js'
import {aceSize} from './aces.js'
import {createSky} from './skydome.js'
import {createDebris,createCrystals} from './debris.js'
import {createBeacons} from './beacons.js'
import {createExhaust} from './exhaust.js'
import {flightCamera} from './flightCamera.js'
const ember=0x1ff5a36
const makers={
  gun(f){
    const g=new G.Group(),base=new Parts(),head=new Parts(),s=f.main?1.5:1
    base.cone(0,0,-.5,.1,1,.8,iron,8);base.arc(1.05,.12,-.1,.1,0,tau,ember,24)
    head.box(0,0,.35,.9,.7,.4,gray);for(const y of f.main?[-.25,0,.25]:[0]){head.tube(.8,y,.35,.08,1.1,iron);head.box(1.35,y,.35,.03,.1,.1,ember)}
    const top=head.mesh();g.add(base.mesh(),top);g.scaling.setAll(s);glow(g,[0,0,.6],0xff5a2a,2.6,2.6,.5)
    return {g,play(){g.angles(0,0,0);top.rotation.z=f.turn}}
  }
}
export function createSpace(model,renderer,compact=model){
  const scene=new G.Stage(),camera=new G.Lens(42,1,.5,400),ship=model.duplicate(),craft=new G.Group(),live=new G.Group(),screen=new G.V3()
  scene.background=G.rgb(0x05080f)
  ship.scaling.setAll(.95);craft.add(ship);scene.add(craft,live)
  const stage=new G.Stage('habitat')
  scene.add(stage)
  const sky=createSky(stage),debris=createDebris(scene),crystals=createCrystals(scene)
  const cockpit=createCockpit(scene),beacons=createBeacons(scene),exhaust=createExhaust(scene,ship),lens=flightCamera(camera)
  const place=new G.Group();scene.add(place)
  // The flight borrows the inspection hull and Parts material. Dispose only
  // flight-owned resources, including lines and sprites on killed ships.
  const shared=model.children[0],distant=compact.children[0]
  const clip=new G.Visibility(),bounds=new G.Bounds()
  const vents=createVents(scene),fauna=createFauna(stage)
  let wells=[]
  function settle(v){
    place.clear();vents.settle(v.vents);wells=[]
    illuminate(v.sector)
    sky.settle(v.sector)
    debris.settle(v.sector)
    lens.reset(v)
    for(const w of v.wells){
      const hole=gravity(w,wells.length)
      place.add(hole.g);wells.push(hole)
    }
  }
  const edge=[];for(let i=0;i<=160;i++)edge.push(new G.V3(FIELD*Math.cos(tau*i/160),FIELD*Math.sin(tau*i/160),0))
  const border=new G.Loop(new G.Shape().setFromPoints(edge),new G.Flat({color:0x86cfdc,transparent:true,opacity:.4}));scene.add(border)
  const ordnance=createOrdnance(scene)
  const lock=new G.Body(G.annulus(1.35,1.45,40),new G.Flat({color:0xffc25a,transparent:true,opacity:.9,depthTest:false}));scene.add(lock)
  // Captains fly the same hulls as the player, in other colours.
  const fleet=new Map([['scout',compact]])
  function vessel(hull,hostile){
    if(!fleet.has(hull))fleet.set(hull,hull==='cruiser'?cruiser():carrier())
    const g=new G.Group(),m=fleet.get(hull).duplicate();m.scaling.setAll(hull==='scout'?.95:hull==='cruiser'?1.1:1.35)
    const bank=new G.Group();bank.add(m);g.add(bank)
    if(hostile){const p=warpaint(hull);p.scaling.copyFrom(m.scaling);bank.add(p)}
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
      const pitch=Math.atan2(f.vz??0,Math.max(4,Math.hypot(f.vx??0,f.vy??0)))
      bank.rotation.y+=(-pitch-bank.rotation.y)*(1-Math.exp(-dt*6))
      aura.surface.opacity=Math.max(0,aura.surface.opacity-dt*3)
    }}
  }
  const types={...makers,ace:f=>vessel(f.hull,true)}
  const mates=new Map(),foes=new Map()
  let halo=null,hub=null,flash=0,hull=100,last=0,shake=0
  const calmMotion=matchMedia('(prefers-reduced-motion: reduce)')
  const drop=(map,id)=>{const o=map.get(id);o.g.dispose();map.delete(id)}
  function clear(){
    live.clear();place.clear();fauna.clear()
    engineHeat.value=.28
    illuminate()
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
    craft.angles(s.bank+(calm?0:s.roll),-s.pitch,s.turn)
    craft.visible=seat<.75
    ship.children[0].shape=eco||k<.43?distant.shape:shared.shape
    ship.rotation.y=-s.nod*.055
    lamp.value=.16+.26*k;engineHeat.value=v.dash>0?1.5:Math.max(0,s.throttle)
    border.visible=k<.45
    clip.setCamera(camera)
    sky.update(camera,k,t,flash,eco)
    debris.update(v,camera,k,t,eco,clip)
    crystals(v,camera,t,renderer.canvas.height,clip)
    beacons(v,k,t)
    exhaust(v,t,craft.visible,calm||eco)
    cockpit.update(k,camera,s,t,dt,seat,eco)
    vents.update(t,k)
    for(const hole of wells)hole.update(camera,t,k)
    if(events.some(e=>e.type==='burst'))for(const id of foes.keys())if(!v.foes.some(f=>f.id===id))drop(foes,id)
    fauna.update(v,camera,k,dt,eco,calm,clip)
    for(const f of v.foes){
      if(beasts[f.kind])continue
      bounds.center.set(f.x,f.y,f.z)
      bounds.radius=6
      if(!clip.intersectsSphere(bounds)){
        const hidden=foes.get(f.id)
        if(hidden)hidden.g.visible=false
        continue
      }
      if(!foes.has(f.id)){
        const o=types[f.kind](f)
        foes.set(f.id,o);live.add(o.g)
      }
      const o=foes.get(f.id);o.g.visible=true;o.g.position.set(f.x,f.y,f.z);o.g.angles(0,f.awake&&k?-k*Math.atan2(s.z-f.z,Math.max(1,Math.hypot(s.x-f.x,s.y-f.y))):0,f.turn)
      o.play(t,f,dt)
      if(f.kind==='ace'&&f.rest<.05&&f.guard>0)o.aura.surface.opacity=.5
    }
    for(const m of v.mates){
      if(!mates.has(m.id)){const o=vessel(m.hull,false);mates.set(m.id,o);live.add(o.g)}
      const o=mates.get(m.id);o.g.visible=m.hp>0;o.g.position.set(m.x,m.y,m.z);o.g.rotation.z=m.turn;o.play(t,m,dt)
    }
    // The ship's own shield flares when it takes a blow, and glows in overload.
    halo??=glow(live,[0,0,0],0x7fd6ff,5,5,0);halo.visible=craft.visible;halo.position.set(s.x,s.y,s.z)
    halo.surface.opacity=Math.max(v.over_>0?.35+.15*Math.sin(t*9):v.dash>0?.5:0,s.rest<.18&&s.guard>0?.55:0)
    halo.visible=craft.visible&&halo.surface.opacity>.001
    if(v.station&&!hub){
      const p=new Parts();p.cone(0,0,-1.4,.6,1.5,1.1,iron,10);p.cone(0,0,.6,1.2,1.1,.4,gray,10);p.arc(3.4,.3,-.4,.24,0,tau,iron,48);p.arc(3.4,.06,-.15,.04,0,tau,ember,48)
      for(let i=0;i<4;i++){const a=tau*i/4;p.strut([Math.cos(a),Math.sin(a),-.3],[3.3*Math.cos(a),3.3*Math.sin(a),-.3],.24,gray)}
      hub=p.mesh();hub.position.set(v.station.x,v.station.y,-.6);live.add(hub);hub.metadata.glow=glow(hub,[0,0,1],0xff5a2a,5)
    }
    if(hub){hub.position.z=v.station.z-.6;hub.rotation.z=v.cleared?hub.rotation.z:t*.1;hub.metadata.glow.visible=!v.cleared}
    const prey=v.foes.find(f=>f.id===v.target)
    lock.visible=!!prey&&k<.5
    if(prey){lock.position.set(prey.x,prey.y,.5);lock.scaling.setAll(beasts[prey.kind]?.size??(prey.kind==='ace'?aceSize(prey):1.2));lock.shape.setDrawRange(0,Math.ceil(40*Math.max(0,prey.hp/prey.max))*6)}
    ordnance.update(v,events,camera,craft,seat,renderer.canvas.height,eco,calm,fade)
    events.length=0
  }
  return {scene,camera,habitat:{stage,sky,fauna},reset,clear,update,sight:lens.sight,resize:lens.resize,
    where(){screen.copyFrom(craft.position).ndc(camera);return {x:(screen.x+1)*innerWidth/2,y:(1-screen.y)*innerHeight/2}}}
}
