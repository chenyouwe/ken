import {monument} from './landmarks.js'
import * as T from 'three'
import {Parts,glow,iron,gray,amber,cyan,white} from '../machinery.js'
import {createBase} from './city.js'
import {TOWN} from './terrain.js'
import {EDGE} from './layout.js'
import {meadowTexture} from './textures.js'
import {cityMaterial,setLight,aimShadow,light,releaseDistrict} from './materials.js'
import {units,supports,RING} from './siege.js'
// The field of an assault: a whole base on open ground, seen from above.
// Everything is drawn in city blocks inside one group at the city's scale.
const SIZE={fighter:.5,guard:.85,bomber:.85,medic:.65,lancer:.95},HIGH={fighter:2.6,guard:2.1,bomber:3.2,medic:2.9,lancer:3.4}
const shapes={},blue=0x15fc8ff,green=0x17dff9a
function shape(type){
  if(shapes[type])return shapes[type]
  const p=new Parts(.9),pale=0xc9d2d8
  if(type==='fighter'){p.hull([[-.9,0,0,.16,.12],[0,0,0,.26,.18],[1,0,0,.03,.03]],[pale,gray,pale,gray]);for(const k of [-1,1])p.strut([.1,k*.15,0],[-.7,k*.95,.05],.3,gray,.04)}
  if(type==='guard'){p.hull([[-.9,0,0,.5,.2],[.1,0,0,.62,.26],[.9,0,0,.4,.14]],[iron,pale,iron,gray]);for(const k of [-1,1])p.box(.35,k*.6,.02,.8,.14,.34,pale,k*-.25);p.arc(.72,.05,.02,.03,0,Math.PI*2,blue,28)}
  if(type==='bomber'){p.hull([[-1,0,0,.3,.18],[0,0,0,.42,.28],[1,0,0,.12,.1]],[pale,gray,iron,gray]);for(const k of [-1,1]){p.strut([0,k*.3,0],[-.5,k*1.15,0],.5,iron,.07);p.box(-.2,k*.75,-.13,.5,.16,.14,amber)}}
  if(type==='medic'){p.hull([[-.8,0,0,.26,.2],[.1,0,0,.34,.26],[.8,0,0,.1,.1]],[white,pale,white,gray]);p.box(0,0,.27,.5,.14,.04,green);p.box(0,0,.27,.14,.5,.04,green);p.arc(.8,.05,0,.03,0,Math.PI*2,green,28)}
  if(type==='lancer'){p.hull([[-1,0,0,.24,.2],[-.2,0,0,.34,.24],[.5,0,0,.16,.14]],[pale,iron,pale,gray]);p.tube(.9,0,0,.07,1.7,iron);p.box(1.75,0,0,.06,.16,.16,blue);for(const k of [-1,1])p.strut([-.5,k*.2,0],[-.9,k*.7,.1],.2,gray,.05)}
  p.box(-.35,0,.2,.3,.1,.05,blue)
  return shapes[type]=p.mesh(cityMaterial)
}
export function createBattleground(fleetModels){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.004,2),field=new T.Group(),live=new T.Group()
  scene.background=new T.Color(0x8194a0);field.scale.setScalar(TOWN);scene.add(field);field.add(live)
  const turf=!!document.getElementById('meadowMap')
  const earth=new T.Mesh(new T.CircleGeometry(90,64),new T.ShaderMaterial({
    uniforms:{meadow:{value:turf?meadowTexture():null},radius:{value:RING}},
    defines:turf?{MEADOW:1}:{},
    vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D meadow;uniform float radius;varying vec2 p;float h(vec2 v){v=fract(v*vec2(.1031,.1130));v+=dot(v,v.yx+33.33);return fract((v.x+v.y)*v.x*43.7);}
    float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){float a=n(p*.11)*.6+n(p*.35)*.3+n(p*2.1)*.1,b=n(p*.07+9.);vec3 c=mix(vec3(.23,.29,.17),vec3(.42,.36,.24),smoothstep(.35,.7,b));c*=.72+.55*a;c+=.05*n(p*9.);
    float d=length(p);
#ifdef MEADOW
    vec3 turfColor=texture2D(meadow,mat2(.93,-.37,.37,.93)*p*.083+vec2(.3,.5)).rgb;
    vec3 grass=turfColor*vec3(.51,.59,.63)+vec3(.012,.079,.11);
    c=mix(c,grass*(.65+.55*a),.74);
#endif
    float q=abs(d-radius);
    c*=1.-.21*smoothstep(radius,radius+3.,d);
    c+=vec3(.02,.26,.32)*(1.-smoothstep(.03,1.05,q));
    float ticks=step(.86,cos(atan(p.y,p.x)*48.))*(1.-smoothstep(.39,.44,q));
    c+=vec3(.23,.43,.5)*ticks;
    gl_FragColor=vec4(mix(c,vec3(.5,.58,.62),smoothstep(26.,85.,d)),1.);}`}))
  earth.position.z=-.03;field.add(earth)
  // The landing ring: the only place craft may arrive.
  const ring=new T.Mesh(new T.RingGeometry(RING-.12,RING+.12,96),new T.MeshBasicMaterial({color:0x7fd6ff,transparent:true,opacity:.55,depthWrite:false}));ring.position.z=.06;field.add(ring)
  const bar=new T.BoxGeometry(1,.05,.05),hot=new T.MeshBasicMaterial({color:0x9fe8ff}),foe=new T.MeshBasicMaterial({color:0xff8a4a}),mend=new T.MeshBasicMaterial({color:0x7dff9a}),beams=[]
  const plain=(color,opacity=1)=>new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthTest:false})
  let base=null,craft=new Map(),bars=new Map(),ruins=new Map(),blasts=[],marks=[],size=[1,1],last=0
  function removeCraft(c){
    c.g.remove(c.m) // shared airframe
    live.remove(c.g);releaseDistrict(c.g)
  }
  function clear(){
    if(base){field.remove(base.root);base.dispose();base=null}
    for(const c of craft.values())removeCraft(c)
    for(const beam of beams)live.remove(beam) // shared beam geometry and materials
    releaseDistrict(live);live.clear()
    craft.clear();bars.clear();ruins.clear();blasts=[];marks=[];beams.length=0
  }
  function reset(){
    clear()
    base=createBase('city',fleetModels,{model:monument});field.add(base.root)
    last=0
    frame()
  }
  function frame(){
    const [w,h]=size,tall=w<h;camera.aspect=w/h
    // The ring has to fit across a phone and above the command bar.
    const v=Math.tan(19*Math.PI/180),free=tall?1:1-Math.min(330,w*.42)/w,d=(RING+(tall?1:2))*Math.max(1/(v*camera.aspect*free),1/v*(tall?.7:.92))*TOWN,a=tall?1.12:.98
    camera.position.set(0,-Math.cos(a)*d,Math.sin(a)*d);camera.up.set(0,0,1);camera.lookAt(0,0,0)
    camera.setViewOffset(w,h,tall?0:Math.min(330,w*.42)/2,h*(tall?.075:-.03),w,h);camera.updateProjectionMatrix();camera.updateMatrixWorld()
  }
  function blast(x,y,z,color,wide,time){const s=glow(live,[x,y,z],color,wide);blasts.push({s,wide,time,age:0})}
  function update({siege:g},t){
    const dt=last?Math.min(.1,t-last):.016;last=t
    setLight([0,0,1]);aimShadow(new T.Quaternion());light.clock.value=t
    const down=new Set(g.targets.filter(b=>b.hp<=0).map(b=>b.id))
    base.update({buildings:g.targets.map(b=>b.look?{...b,kind:b.look}:b),jobs:[],gates:[],ships:[],now:0,aims:Object.fromEntries(g.targets.filter(b=>b.kind===9).map(b=>[b.id,b.aim]))},null,t,down)
    ring.material.opacity=g.started?.28:.4+.25*Math.sin(t*3)
    for(const b of g.targets){
      let m=bars.get(b.id)
      if(!m){m=new T.Group();m.add(new T.Mesh(new T.PlaneGeometry(2.3,.24),plain(0x0b0f14,.8)),new T.Mesh(new T.PlaneGeometry(2.2,.16),plain(b.heart?0xffd257:0xff7a5c)));m.children.forEach((c,i)=>c.renderOrder=20+i)
        if(b.heart){const star=new T.Mesh(new T.CircleGeometry(.34,5),plain(0xffd257));star.position.y=.55;star.renderOrder=22;m.add(star)}
        m.position.set(b.x,b.y-.2,b.kind===5?4.6:2.7);live.add(m);bars.set(b.id,m)}
      m.quaternion.copy(camera.quaternion);m.visible=b.hp>0&&(b.hp<b.max||b.heart)
      const k=Math.max(.001,b.hp/b.max);m.children[1].scale.x=k;m.children[1].position.x=-1.1*(1-k)
      if(b.off>g.time&&b.hp>0&&Math.sin(t*20+b.id)>.6)blast(b.x,b.y,1.8,0x7fb8ff,1.4,.18)
      if(b.hp<=0&&!ruins.has(b.id)){const smoke=[0,1,2].map(i=>glow(live,[b.x,b.y,.6+i*.7],0x4a4038,1.8+i*.7,1.8+i*.7,.5));for(const s of smoke)s.material.blending=T.NormalBlending;ruins.set(b.id,smoke)}
    }
    for(const [id,smoke] of ruins)smoke.forEach((s,i)=>{const k=(t*.35+i/3+id*.17)%1;s.position.z=.4+k*3.2;s.material.opacity=.42*(1-k)*Math.min(1,k*5)})
    for(const [id,c] of craft)if(!g.units.some(u=>u.id===id)){removeCraft(c);craft.delete(id)}
    for(const u of g.units){
      if(!craft.has(u.id)){
        const o=new T.Group(),m=shape(u.type).clone();m.scale.setScalar(SIZE[u.type]);o.add(m);glow(o,[-SIZE[u.type],0,0],0x6fd0ff,SIZE[u.type]*1.5)
        const life=new T.Mesh(new T.PlaneGeometry(1,.12),plain(0x7dff9a));life.renderOrder=21;life.position.z=SIZE[u.type]+.4;o.add(life);live.add(o);craft.set(u.id,{g:o,m,life})
      }
      const c=craft.get(u.id);c.g.position.set(u.x,u.y,HIGH[u.type]+.14*Math.sin(t*2.6+u.phase));c.m.rotation.z=u.turn;c.m.rotation.x=.12*Math.sin(t*2+u.phase)
      c.life.visible=u.hp<u.max;c.life.quaternion.copy(camera.quaternion);c.life.scale.x=Math.max(.01,u.hp/u.max)
    }
    const top=o=>o.type?[o.x,o.y,HIGH[o.type]]:[o.x,o.y,o.kind===9?1.6:o.kind===5?3.6:1]
    g.shots.forEach((s,i)=>{
      if(!beams[i]){beams[i]=new T.Mesh(bar,hot);live.add(beams[i])}
      const m=beams[i];m.visible=s.mend||Math.sin(t*28+i*2.3)>-.15;m.material=s.mend?mend:s.foe?foe:hot
      const a=new T.Vector3(...top(s.from)),d=new T.Vector3(...top(s.to)).sub(a);m.position.copy(a).addScaledVector(d,.5);m.scale.set(d.length(),1,1);m.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),d.normalize())
    })
    for(let i=g.shots.length;i<beams.length;i++)beams[i].visible=false
    for(const e of g.fresh?.splice(0)??[]){
      if(e.type==='fall')blast(e.x,e.y,1.2,0xffa04a,e.heart?11:6,e.heart?1.1:.7)
      if(e.type==='lost')blast(e.x,e.y,2.6,0xff7a3a,2.6,.5)
      if(e.type==='jam')blast(e.x,e.y,1,0x7fb8ff,supports.jam.radius*2.4,.9)
      if(e.type==='strike'){blast(e.x,e.y,1,0xcfefff,supports.strike.radius*3.4,.8);blast(e.x,e.y,5,0x9fe8ff,3,.5)}
    }
    // A circle on the ground counts down to each orbital strike.
    while(marks.length<g.drops.length){const m=new T.Mesh(new T.RingGeometry(supports.strike.radius-.12,supports.strike.radius,48),plain(0xffd257,.9));m.renderOrder=19;live.add(m);marks.push(m)}
    marks.forEach((m,i)=>{const d=g.drops[i];m.visible=!!d;if(d){m.position.set(d.x,d.y,.2);m.scale.setScalar(Math.max(.15,(d.at-g.time)/supports.strike.delay))}})
    blasts=blasts.filter(b=>{b.age+=dt;const k=b.age/b.time;if(k>=1){live.remove(b.s);b.s.material.dispose();return false}b.s.scale.setScalar(b.wide*(.3+.7*k));b.s.material.opacity=1-k;return true})
  }
  const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,0,1),0),point=new T.Vector3(),spot=new T.Vector2()
  return {scene,camera,reset,clear,update,resize(w,h){size=[w,h];frame()},
    // Screen point to ground, in city blocks.
    ground(x,y){spot.set(x/size[0]*2-1,1-y/size[1]*2);ray.setFromCamera(spot,camera);return ray.ray.intersectPlane(plane,point)?{x:point.x/TOWN,y:point.y/TOWN}:null}}
}
