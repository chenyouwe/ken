import * as T from 'three'
import {Parts,glow,seeded,tau,amber,cyan} from '../machinery.js'
// Everything the first-person view adds: a sky all around, streaking dust,
// boulders in the flight space, and the cockpit itself.
const skyVertex='varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
const paint=`varying vec3 dir;uniform vec3 base,a,b,c;uniform float seed,rich;
float h(vec3 p){p=fract(p*.3183+vec3(.1,.17,.13)+seed*.013);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1)),f.x),f.y),f.z);}
float fb(vec3 p){float v=0.,k=.5;for(int i=0;i<6;i++){v+=k*n(p);p=p*2.07+vec3(1.7,9.2,3.1);k*=.5;}return v;}
void main(){
 vec3 d=normalize(dir);
 float w=fb(d*2.1+vec3(seed)),u=fb(d*3.2+w*2.2),q=fb(d*5.+u*1.7+4.);
 vec3 col=base*1.6+a*smoothstep(.34,.72,u)*1.25+b*smoothstep(.4,.74,q)*1.05+c*pow(smoothstep(.42,.72,w*.55+q*.5),2.)*1.5;
 // Dark lanes keep the clouds from turning into a flat wash.
 col*=mix(1.,.3+1.*smoothstep(.3,.56,fb(d*4.3+9.)),.8);
 gl_FragColor=vec4(base+(col-base)*rich,1.);
}`
const DUST=260,BOX=26
export function createCockpit(scene,renderer){
  const root=new T.Group(),sky=new T.Group();scene.add(root,sky)
  // The nebula is painted once per flight into a cube map, so it costs
  // almost nothing while flying.
  const paper=new T.WebGLCubeRenderTarget(512,{generateMipmaps:false}),eye=new T.CubeCamera(.1,10,paper),studio=new T.Scene()
  const brush=new T.ShaderMaterial({side:T.BackSide,vertexShader:skyVertex,fragmentShader:paint,depthWrite:false,uniforms:{base:{value:new T.Color()},a:{value:new T.Color()},b:{value:new T.Color()},c:{value:new T.Color()},seed:{value:1},rich:{value:1}}})
  studio.add(new T.Mesh(new T.SphereGeometry(5,24,16),brush))
  const dome=new T.Mesh(new T.SphereGeometry(300,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{map:{value:paper.texture},flash:{value:0}},vertexShader:skyVertex,
    fragmentShader:'uniform samplerCube map;uniform float flash;varying vec3 dir;void main(){gl_FragColor=vec4(textureCube(map,normalize(dir)).rgb+vec3(.07,0.,0.)*flash,1.);}'}))
  dome.renderOrder=-20;sky.add(dome)
  const r=seeded(4021),at=[],tint=[]
  for(let i=0;i<3400;i++){
    // A denser belt of stars gives the sky an up and a down.
    const y=i%3?2*r()-1:(r()+r()+r()-1.5)*.35,a=r()*tau,s=Math.sqrt(Math.max(0,1-y*y)),k=.25+r()*r()*.85,warm=r()
    at.push(280*s*Math.cos(a),280*s*Math.sin(a),280*y);tint.push(k*(warm>.8?1:.86),k*.93,k*(warm>.8?.76:1))
  }
  const stars=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(at,3)).setAttribute('color',new T.Float32BufferAttribute(tint,3)),new T.PointsMaterial({size:1.9,sizeAttenuation:false,vertexColors:true,depthWrite:false}))
  stars.renderOrder=-19;sky.add(stars)
  const sun=glow(sky,[-146,218,155],0xfff0d0,70,70,1);glow(sky,[-146,218,155],0xffd9a0,190,190,.28);sun.renderOrder=-18
  // Dust is the only thing close enough to show speed in empty space.
  const seeds=Float32Array.from({length:DUST*3},()=>r()*BOX),lines=new Float32Array(DUST*6),shade=new Float32Array(DUST*6)
  const dust=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(lines,3)).setAttribute('color',new T.BufferAttribute(shade,3)),new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending}))
  dust.frustumCulled=false;root.add(dust)
  const field=new T.Group();root.add(field)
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
  // Two round instruments, a centre spine and rivets fill out the dash.
  for(const s of [-1,1]){
    const ring=(r,w,z,color,from=0,to=tau)=>{for(let i=0;i<28;i++){const a=from+(to-from)*i/28,b=from+(to-from)*(i+1)/28;(color>0xffffff?bright:p).strut([s*.27+r*Math.cos(a),-.655+r*.5*Math.sin(a),z-r*.3*Math.sin(a)],[s*.27+r*Math.cos(b),-.655+r*.5*Math.sin(b),z-r*.3*Math.sin(b)],w,color,.004)}}
    ring(.13,.014,-1.045,edge);ring(.1,.008,-1.04,0x12f7f8c);ring(.075,.012,-1.04,s<0?cyan:amber,.5,3.9)
    for(let i=0;i<5;i++)p.box(s*(.62+.13*i),-.6,-1.105,.016,.01,.006,edge)
  }
  p.box(0,-.655,-1.04,.12,.15,.01,iron);bright.box(0,-.62,-1.03,.07,.02,.004,amber);bright.box(0,-.66,-1.025,.07,.02,.004,0x12f7f8c)
  const metal=p.mesh(),lamps=bright.mesh();for(const m of [metal,lamps]){m.frustumCulled=false;m.renderOrder=20;frame.add(m)}
  scene.add(frame)
  let boulders=[]
  const v=new T.Vector3()
  return {
    settle(voyage,look,stones){
      const u=brush.uniforms;u.base.value.setRGB(...look.base);[u.a,u.b,u.c].forEach((c,i)=>c.value.set(look.clouds[i][0]))
      u.seed.value={belt:3,frost:11,ember:23,void:37}[voyage.sector];u.rich.value={belt:.8,frost:.36,ember:.34,void:.8}[voyage.sector]
      eye.update(renderer,studio)
      field.clear();boulders=voyage.rocks.map((k,i)=>{
        const m=stones[i%3].clone();m.position.set(k.x,k.y,k.z);m.scale.setScalar(k.r);m.rotation.set(k.phase,k.phase*2,0);field.add(m)
        return {m,k}
      })
    },
    // k is how far the view has moved into the cockpit.
    update(k,camera,ship,t,dt,flash){
      root.visible=sky.visible=k>.02;frame.visible=k>.96
      if(!root.visible)return
      sky.position.copy(camera.position);dome.material.uniforms.flash.value=flash
      field.visible=k>.25;for(const {m,k:o} of boulders)m.rotation.z=t*.12+o.phase
      const c=camera.position,streak=.055,quiet=Math.min(1,Math.hypot(ship.vx,ship.vy,ship.vz)/6)
      for(let i=0;i<DUST;i++){
        const q=['x','y','z'].map((axis,j)=>{const s=seeds[i*3+j]-c[axis];return c[axis]+((s%BOX)+BOX)%BOX-BOX/2})
        const d=Math.hypot(q[0]-c.x,q[1]-c.y,q[2]-c.z),l=(.12+.55*quiet)*Math.max(0,1-d/(BOX*.5))
        lines.set([...q,q[0]+ship.vx*streak,q[1]+ship.vy*streak,q[2]+ship.vz*streak],i*6);shade.set([l*.7,l*.85,l,0,0,0],i*6)
      }
      dust.geometry.attributes.position.needsUpdate=dust.geometry.attributes.color.needsUpdate=true
      if(frame.visible){
        const tall=Math.tan(camera.fov*Math.PI/360)
        frame.position.copy(camera.position);frame.quaternion.copy(camera.quaternion);frame.scale.set(tall*camera.aspect,tall,1).multiplyScalar(.6);frame.scale.z=.6
        // The canopy lags a touch behind the nose, which sells the turn.
        v.set(ship.sway??0,ship.nod??0,0).multiplyScalar(.012).applyQuaternion(camera.quaternion);frame.position.add(v)
      }
    }}
}
