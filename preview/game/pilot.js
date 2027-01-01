// Flight axes: X/Y in the chart, lift above it. The local X axis of a model
// points along its nose. Positive stick X yaws right (clockwise on the chart).
import {FEEL} from './feel.js'
import {DASH} from './aces.js'
import {objective} from './contracts.js'
import {sector} from './sectors.js'

export const views={chase:'追逐',cockpit:'驾驶舱',above:'俯视'}
export const nextView=view=>({above:'chase',chase:'cockpit',cockpit:'above'})[view]??'chase'
export const inSpace=view=>view==='chase'||view==='cockpit'
export const COCKPIT={strafe:.8,yaw:1.7,pitch:1.25,steep:1.15,range:18,cone:.36,pace:.78,bite:.62,power:1.65,cloak:1.8,bolt:.63}
export const shift=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))
export const nose=s=>[Math.cos(s.pitch)*Math.cos(s.turn),Math.cos(s.pitch)*Math.sin(s.turn),Math.sin(s.pitch)]
const approach=(a,b,rate,dt)=>a+(b-a)*(-Math.expm1(-rate*dt))
const clamp=(v,limit)=>Math.min(limit,Math.max(-limit,v))
export function helm(){
  return {spin:0,rise:0,lift:0,pitch:0,turn:Math.PI/2,x:0,y:0,z:0,vx:0,vy:0,vz:0,
    bank:0,throttle:0,strafe:0,brake:0,sway:0,nod:0,roll:0,rollTime:0,dodge:0}
}

// Optional steering aid, only while the pilot is giving forward thrust.
// Lead stationary beacons by the lateral stopping distance. Unlike an
// autopilot this never picks a speed, fires a skill or reveals hidden targets.
function guidance(v,input,slip){
  const s=v.ship
  if(v.dash>0||!input.guide||input.x||input.y||input.brake||s.brake>0||!(input.throttle>.09))return
  const goal=objective(v)
  if(!goal||v.contract.id==='hunt')return
  const x=goal.x-s.x,y=goal.y-s.y,z=(goal.z??0)-s.z
  if(goal.kind&&Math.hypot(x,y)>(sector(v.sector).sight??Infinity))return
  const d=Math.hypot(x,y,z)
  if(d<1.5)return
  const lead=Math.min(slip?.53:.29,d/21)
  const a=x-s.vx*lead,b=y-s.vy*lead,c=z-s.vz*lead
  const yaw=-shift(s.turn,Math.atan2(b,a))
  const climb=Math.atan2(c,Math.hypot(a,b))-s.pitch
  return {yaw,climb}
}
function pointNose(v,input,dt,guide){
  const s=v.ship
  let yaw=input.x*COCKPIT.yaw*FEEL.turn*v.kit.turn
  let climb=input.y*COCKPIT.pitch*FEEL.climb*v.kit.turn
  const mark=input.assist&&v.target&&v.foes.find(f=>f.id===v.target)
  if(guide){
    yaw=clamp(guide.yaw*3.7,COCKPIT.yaw*FEEL.turn*v.kit.turn)
    climb=clamp(guide.climb*3.7,COCKPIT.pitch*FEEL.climb*v.kit.turn)
  }else if(mark&&(input.x||input.y||input.throttle||input.strafe)){
    const long=Math.hypot(mark.x-s.x,mark.y-s.y)
    const side=-shift(s.turn,Math.atan2(mark.y-s.y,mark.x-s.x))
    const high=Math.atan2(mark.z-s.z,Math.max(.1,long))-s.pitch
    const near=Math.max(0,1-Math.hypot(side,high)/COCKPIT.cone)*FEEL.assist
    yaw=yaw*(1-near*.5)+side*near*2.5
    climb=climb*(1-near*.5)+high*near*2.5
  }
  s.spin=approach(s.spin,yaw,FEEL.ease,dt)
  s.rise=approach(s.rise,climb,FEEL.ease,dt)
  s.pitch=clamp(s.pitch+s.rise*dt,COCKPIT.steep)
  s.turn-=s.spin*dt
}

export function steer(v,input,slip,dt){
  const s=v.ship,free=inSpace(v.view)
  let push=input.throttle??0,side=input.strafe??0
  if(free){
    const guide=guidance(v,input,slip)
    pointNose(v,input,dt,guide)
    if(guide)push*=Math.max(.1,Math.cos(Math.hypot(guide.yaw,guide.climb)))
  }
  else{
    s.pitch=approach(s.pitch,0,6,dt);s.vz=s.rise=0
    const strength=Math.min(1,Math.hypot(input.x,input.y))
    const turning=strength>.08,heading=Math.atan2(input.y,input.x)
    const delta=turning?shift(s.turn,heading):0
    const yaw=clamp(-delta*7,4.4*FEEL.turn*v.kit.turn)
    s.spin=approach(s.spin,yaw,turning?14:22,dt)
    s.turn-=s.spin*dt
    // Turn first. Manoeuvring jets provide lateral corrections but can never
    // deliver the main engine's thrust in reverse during a 180 degree turn.
    const error=turning?shift(s.turn,heading):0
    push=turning?strength*Math.max(0,Math.cos(error))**2:0
    side=turning?-Math.sin(error)*strength*.38:0
  }
  s.brake=input.brake?.48:Math.max(0,s.brake-dt)
  if(s.brake>0)push=side=0
  const c=Math.cos(s.turn),sn=Math.sin(s.turn),lift=Math.sin(s.pitch),level=Math.cos(s.pitch)
  const dash=v.dash>0
  // Separate spool-up and spool-down. Bank responds to angular velocity
  // and manoeuvring jets, not a periodic animation on a stationary hull.
  s.throttle=approach(s.throttle,dash?1.45:push,push>s.throttle?8:15,dt)
  s.strafe=approach(s.strafe,side,13,dt)
  s.bank=approach(s.bank,clamp(s.spin*(free?.29:.16)+s.strafe*.29,.83),6,dt)
  s.nod=approach(s.nod,clamp(s.rise*.65+(push-s.throttle)*.6,.9),9,dt)
  s.sway=clamp(s.spin*.7+s.strafe,1.7)
  // A lateral burn locks its thrust direction for the short impulse.
  // Releasing the stick must not turn that burst into a sudden forward jump.
  if(s.dodge){
    const progress=Math.min(1,(s.rollTime+=dt)/.68)
    s.roll=Math.sign(s.dodge)*2*Math.PI*progress*progress*(3-2*progress)
    if(progress===1){s.roll=s.dodge=s.rollTime=0}
  }
  if(dash){
    const lateral=free?clamp((s.dodge||side)*1.4,1):0
    const forward=Math.sqrt(1-lateral*lateral)
    s.vx=(c*level*forward+sn*lateral)*DASH.speed
    s.vy=(sn*level*forward-c*lateral)*DASH.speed
    s.vz=free?lift*forward*DASH.speed:0
  }else{
    const drag=slip?1:2.25,speed=10*FEEL.speed*v.kit.speed
    const gas=free?s.throttle:push,jet=free?s.strafe*COCKPIT.strafe:side
    const drive=speed/Math.max(1,Math.hypot(gas,jet)/1.16)
    const gain=1-Math.exp(-(s.brake>0?10:drag)*dt)
    const forward=s.brake?0:gas*drive,other=s.brake?0:jet*drive
    s.vx+=((c*level*forward+sn*other)-s.vx)*gain
    s.vy+=((sn*level*forward-c*other)-s.vy)*gain
    s.vz+=((free?lift*forward:0)-s.vz)*gain
  }
  s.x+=s.vx*dt;s.y+=s.vy*dt;s.lift+=s.vz*dt
}

// Cancel only the outward component. Tangential momentum is preserved.
// A soft warning in the HUD gives a pilot time to turn before this stop.
export function confine(s,field,ceiling,depth){
  if(Math.abs(s.lift)>ceiling){
    s.lift=ceiling*Math.sign(s.lift)
    if(s.lift*s.vz>0)s.vz=0
  }
  s.z=s.lift*depth
  const radius=Math.hypot(s.x,s.y)
  if(radius>field){
    const x=s.x/radius,y=s.y/radius,out=Math.max(0,x*s.vx+y*s.vy)
    s.x=x*field;s.y=y*field;s.vx-=x*out;s.vy-=y*out
  }
}
