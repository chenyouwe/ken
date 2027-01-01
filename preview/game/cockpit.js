import * as T from 'three'
import {Parts,seeded,tau,amber,cyan} from '../machinery.js'
// Solid canopy struts and instruments in camera space, and a local volume
// of drifting ice particles. Dust positions stay in world space through turns.
const DUST=230,BOX=26
const wrap=d=>d-BOX*Math.floor(d/BOX+.5)
export function createCockpit(scene){
  const root=new T.Group(),r=seeded(4021)
  scene.add(root)
  // Dust is the only thing close enough to show speed in empty space.
  const seeds=Float32Array.from({length:DUST*3},()=>r()*BOX),lines=new Float32Array(DUST*6),shade=new Float32Array(DUST*6)
  const dust=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(lines,3)).setAttribute('color',new T.BufferAttribute(shade,3)),new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending}))
  dust.frustumCulled=false;root.add(dust)
  for(const attr of Object.values(dust.geometry.attributes))attr.setUsage(T.DynamicDrawUsage)
  // Cockpit, in units of the visible half-width and half-height one unit away.
  const frame=new T.Group(),p=new Parts(.8),bright=new Parts()
  const iron=0x2a3038,dark=0x14181d,edge=0x47515c
  for(const s of [-1,1]){
    p.strut([s*1.12,-.8,-1.02],[s*.8,1.1,-1.02],.1,iron,.08);p.strut([s*1.04,-.8,-.99],[s*.735,1.1,-.99],.018,edge,.018)
    p.strut([s*1.02,-.62,-1],[s*.5,-.8,-.95],.07,iron,.09)
    for(let i=0;i<4;i++)p.box(s*(1.035-.05*i),-.42+i*.34,-.975,.035,.022,.01,edge,0)
    bright.box(s*.985,-.36,-.96,.012,.16,.006,s<0?cyan:amber)
  }
  p.strut([-.84,.985,-1.02],[.84,.985,-1.02],.07,iron,.1);p.strut([-.76,.94,-.99],[.76,.94,-.99],.012,edge,.012)
  // The dash is a shallow wedge with two screens and a row of keys.
  p.quad([-1.3,-.76,-1],[1.3,-.76,-1],[.95,-.58,-1.12],[-.95,-.58,-1.12],dark);p.quad([-1.3,-1.4,-.8],[1.3,-1.4,-.8],[1.3,-.76,-1],[-1.3,-.76,-1],iron)
  p.strut([-1.3,-.755,-.995],[1.3,-.755,-.995],.014,edge,.02)
  p.strut([-.95,-.578,-1.118],[.95,-.578,-1.118],.012,edge,.012)
  for(let i=0;i<13;i++)bright.box(-.36+i*.06,-.725,-1.012,.034,.012,.006,i%4===1?amber:0x12d6b7a)
  for(const s of [-1,1])for(let i=0;i<5;i++)bright.box(s*(.5+.085*i),-.7,-1.03,.05,.05-.007*i,.004,i===2?amber:0x1245a68)
  // Put responsive gauges into the existing panel light batch. Only update
  // a segment's colour when the needle passes it, with no texture uploads.
  const dials=[[],[]],steps=18
  for(const s of [-1,1]){
    // Flat illuminated arcs are flush with the instrument panel. A ribbon
    // gives a continuous curve, without overlapping 28 boxes per dial.
    const ring=(r,w,z,color,from=0,to=tau)=>{
      const strip=color>0xffffff?bright:p
      const point=(a,d)=>[s*.27+d*Math.cos(a),-.655+d*.5*Math.sin(a),z-d*.3*Math.sin(a)]
      const segments=Math.ceil((to-from)*4.8)
      for(let i=0;i<segments;i++){
        const a=from+(to-from)*i/segments,b=from+(to-from)*(i+1)/segments
        strip.quad(point(a,r-w*.55),point(a,r+w*.55),point(b,r+w*.55),point(b,r-w*.55),color)
      }
    }
    ring(.13,.014,-1.045,edge);ring(.113,.005,-1.04,0x12f7f8c)
    const dial=dials[s<0?0:1]
    for(let i=0;i<steps;i++){
      const a=3.99-(i+1)*4.84/steps
      dial.push(bright.positions.length/3)
      ring(.085,.035,-1.039,s<0?cyan:amber,a,a+4.84/steps-.074)
    }
    dial.push(bright.positions.length/3)
    bright.box(s*.27,-.656,-1.028,.019,.011,.004,s<0?cyan:amber)
    for(let i=0;i<5;i++)p.box(s*(.62+.13*i),-.6,-1.105,.016,.01,.006,edge)
  }
  p.box(0,-.655,-1.04,.22,.118,.01,iron)
  bright.quad([-.103,-.7,-1.026],[.103,-.7,-1.026],[.103,-.603,-1.026],[-.103,-.603,-1.026],0x105171e)
  bright.box(0,-.655,-1.019,.016,.014,.003,amber)
  const index=bright.positions.length/3
  for(const s of [-1,1])bright.quad([s*.024,-.651,-1.02],[s*.082,-.651,-1.02],[s*.082,-.659,-1.02],[s*.024,-.659,-1.02],cyan)
  const metal=p.mesh(),lamps=bright.mesh();for(const m of [metal,lamps]){m.frustumCulled=false;m.renderOrder=20;frame.add(m)}
  scene.add(frame)
  const {position,tint}=lamps.geometry.attributes
  position.setUsage(T.DynamicDrawUsage);tint.setUsage(T.DynamicDrawUsage)
  const v=new T.Vector3(),readings=[-1,-1]
  function gauge(side,quantity){
    const dial=dials[side],level=Math.round(steps*Math.min(1,quantity))
    if(readings[side]===level)return
    readings[side]=level
    const hot=side&&level<6
    for(let i=0;i<steps;i++){
      const lit=i<level,d=lit?1:.135
      const from=dial[i],to=dial[i+1]
      for(let j=from;j<to;j++){
        if(side)tint.setXYZ(j,d,d*(hot?.2:.66),d*.23)
        else tint.setXYZ(j,d*.31,d*.92,d)
      }
    }
    tint.addUpdateRange(dial[0]*4,(dial[steps]-dial[0])*4);tint.needsUpdate=true
  }
  function attitude(ship){
    const a=ship.bank+ship.roll,x=Math.cos(a),y=Math.sin(a)
    for(let i=index;i<index+12;i++){
      const j=i*3,p=bright.positions[j],h=bright.positions[j+1]+.655
      position.setXY(i,p*x-h*y,-.655+(p*y+h*x)*.59-ship.pitch*.025)
    }
    position.addUpdateRange(index*3,36);position.needsUpdate=true
  }
  return {
    update(k,camera,ship,t,dt,seat,eco){
      root.visible=k>.04
      frame.visible=seat>.97
      if(!root.visible)return
      const c=camera.position,quiet=Math.min(1,Math.hypot(ship.vx,ship.vy,ship.vz)/9)
      const streak=.03+.025*quiet,count=eco?92:DUST
      dust.geometry.setDrawRange(0,count*2)
      for(let i=0;i<count;i++){
        const j=i*3,b=i*6,x=wrap(seeds[j]-c.x),y=wrap(seeds[j+1]-c.y),z=wrap(seeds[j+2]-c.z)
        const d2=(x*x+y*y+z*z)*4/(BOX*BOX)
        const l=(.09+.29*quiet)*Math.max(0,1-d2)*k
        lines[b]=c.x+x;lines[b+1]=c.y+y;lines[b+2]=c.z+z
        lines[b+3]=lines[b]+ship.vx*streak;lines[b+4]=lines[b+1]+ship.vy*streak;lines[b+5]=lines[b+2]+ship.vz*streak
        shade[b]=l*.63;shade[b+1]=l*.87;shade[b+2]=l
      }
      dust.geometry.attributes.position.needsUpdate=dust.geometry.attributes.color.needsUpdate=true
      if(frame.visible){
        gauge(0,Math.hypot(ship.vx,ship.vy,ship.vz)/14)
        gauge(1,ship.hull/100)
        attitude(ship)
        const tall=Math.tan(camera.fov*Math.PI/360)
        frame.position.copy(camera.position);frame.quaternion.copy(camera.quaternion);frame.scale.set(tall*camera.aspect,tall,1).multiplyScalar(.6);frame.scale.z=.6
        // The canopy lags a touch behind the nose, which sells the turn.
        v.set(ship.sway??0,ship.nod??0,0).multiplyScalar(.012).applyQuaternion(camera.quaternion);frame.position.add(v)
      }
    }}
}
