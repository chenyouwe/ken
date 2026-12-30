import * as T from 'three'
import {Parts,glow,iron,gray,amber,seeded,tau,lamp} from '../machinery.js'
import {FIELD,VENT,WELL,heat,beasts} from './voyage.js'
import {fauna,listen} from './fauna.js'
import {createCockpit} from './cockpit.js'
import {cruiser,carrier,warpaint} from './vessels.js'
import {aceSize} from './aces.js'
// Open space around the ship. The flight happens on the plane z = 0.
// Sky colour, nebulae, stone, and whether home is in view below.
const skies={
  belt:{base:[.02,.031,.059],clouds:[[0x3d4fb0,.3],[0x8a3a78,.25],[0x1f7a88,.24],[0xa0552c,.18]],stone:[0x4b4640,0x5a5148,0x3e3c3a],ore:0xd6dde2,home:true},
  frost:{base:[.026,.058,.085],clouds:[[0x4fb6d8,.34],[0x9fd4f0,.24],[0x2f6fb0,.34],[0x7fe0d8,.2]],stone:[0x8fb0c0,0x6c93a8,0xa8c4d0],ore:0xc8f6ff,planet:[0x9fc8dc,0x4f7f9f]},
  ember:{base:[.075,.026,.018],clouds:[[0xd8501e,.4],[0xa0282a,.36],[0xe08a30,.28],[0x702050,.26]],stone:[0x3a2722,0x4d2e24,0x2a1d1b],ore:0xff8a3a,planet:[0xe0622a,0x4a1a14]},
  void:{base:[.009,.008,.02],clouds:[[0x3a2470,.24],[0x1c2050,.22],[0x501f60,.16],[0x16283c,.2]],stone:[0x2a2636,0x211e2c,0x343044],ore:0xb98aff}
}
const crystal=0x1ff5fb0,frost=0x18fe9ff,ember=0x1ff5a36
function rock(r,tones){
  const g=new T.IcosahedronGeometry(1,1),a=g.attributes.position,p=new Parts(.7),moved=new Map()
  const at=i=>{
    const v=[a.getX(i),a.getY(i),a.getZ(i)],k=v.map(x=>x.toFixed(2)).join()
    if(!moved.has(k))moved.set(k,.72+r()*.5)
    return v.map(x=>x*moved.get(k))
  }
  for(let i=0;i<a.count;i+=3){const [x,y,z]=[at(i),at(i+1),at(i+2)];p.quad(x,y,z,z,tones[i%3])}
  return p.mesh()
}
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
    const bell=new T.Mesh(new T.SphereGeometry(1.1,24,10,0,tau,0,Math.PI*.52),skin);bell.rotation.x=Math.PI/2;g.add(bell)
    const core=new T.Mesh(new T.SphereGeometry(.45,16,10),new T.MeshBasicMaterial({color:0xc9f4ff,transparent:true,opacity:.65}));core.position.z=.3;g.add(core)
    glow(g,[0,0,.3],0x46b8ff,4.4,4.4,.55)
    const arms=[]
    for(let i=0;i<9;i++){
      const l=new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(30),3)),new T.LineBasicMaterial({color:0x8fe4ff,transparent:true,opacity:.75}))
      l.frustumCulled=false;g.add(l);arms.push(l)
    }
    return {g,play(t,f){
      const k=1+.12*Math.sin(t*2.2+f.phase);bell.scale.set(k,1/k,k)
      arms.forEach((l,i)=>{const p=l.geometry.attributes.position,a=tau*i/9;for(let j=0;j<10;j++){const d=.75+j*.2,w=a+.22*Math.sin(t*2-j*.6+i);p.setXYZ(j,Math.cos(w)*d,Math.sin(w)*d,-j*.13)}p.needsUpdate=true})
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
export function createSpace(model,renderer){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.5,400),ship=model.clone(),craft=new T.Group(),live=new T.Group(),screen=new T.Vector3()
  scene.background=new T.Color(0x05080f)
  ship.scale.setScalar(.95);craft.add(ship);scene.add(craft,live)
  const r=seeded(77),stars=[],tints=[]
  for(let i=0;i<2600;i++){stars.push((r()-.5)*300,(r()-.5)*300,-20-r()*110);const c=.35+r()*.65;tints.push(c*(.8+r()*.2),c*.93,c)}
  const sky=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(stars,3)).setAttribute('color',new T.Float32BufferAttribute(tints,3))
  const floor=new T.Points(sky,new T.PointsMaterial({size:1.7,sizeAttenuation:false,vertexColors:true}));scene.add(floor)
  const clouds=[[-40,34,-70,130],[46,20,-80,120],[10,-52,-75,130],[-52,-30,-85,100]].map(([x,y,z,size])=>glow(scene,[x,y,z],0xffffff,size))
  // Home stays below the starting point, so there is always a way back.
  const home=new T.Mesh(new T.SphereGeometry(13,48,32),new T.ShaderMaterial({
    vertexShader:'varying vec3 n,p;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:'varying vec3 n,p;void main(){vec3 v=normalize(cameraPosition-p);float s=max(0.,dot(n,normalize(vec3(-.55,.6,.55))));float b=sin(n.x*7.+sin(n.y*9.)*1.3)*sin(n.y*6.+n.z*5.);vec3 c=mix(vec3(.05,.16,.3),vec3(.24,.3,.2),smoothstep(.1,.3,b));c=mix(c,vec3(.75),smoothstep(.55,.9,sin(n.y*13.+n.x*5.)*.5+.5)*.35);gl_FragColor=vec4(c*(.1+s*1.2)+vec3(.25,.55,.9)*pow(1.-max(0.,dot(n,v)),3.)*(.25+s),1.);}'}))
  home.position.set(0,-7,-32)
  // The nearest world lies below the map view and on the horizon in flight.
  const world=new T.Group();world.add(home);scene.add(world)
  const cockpit=createCockpit(scene,renderer),litter=new T.Group()
  // Everything that belongs to one sector is rebuilt when a flight begins.
  const place=new T.Group();scene.add(place)
  let sky0=skies.belt,vents=[],wells=[]
  function settle(v){
    place.traverse(o=>{if(o.isMesh)o.geometry.dispose()});place.clear();litter.clear();place.add(litter);while(world.children.length>1)world.remove(world.children[1]);vents=[];wells=[]
    const look=sky0=skies[v.sector],r=seeded(77)
    look.clouds.forEach(([color,k],i)=>{clouds[i].material.color.set(color);clouds[i].material.opacity=k})
    home.visible=!!look.home;gemSkin.ore.color.set(look.ore)
    const stones=[0,1,2].map(()=>rock(r,look.stone))
    for(let i=0;i<90;i++){const m=stones[i%3].clone(),a=r()*tau,d=8+r()*(FIELD+10),s=.3+r()*r()*2.2;m.position.set(d*Math.cos(a),d*Math.sin(a),-4-r()*13);m.scale.setScalar(s);m.rotation.set(r()*6,r()*6,r()*6);litter.add(m)}
    cockpit.settle(v,look,stones)
    if(look.planet){
      const [lit,dim]=look.planet,ball=new T.Mesh(new T.SphereGeometry(15,48,32),new T.ShaderMaterial({uniforms:{a:{value:new T.Color(lit)},b:{value:new T.Color(dim)}},vertexShader:'varying vec3 n,p;void main(){n=normalize(normal);vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:'uniform vec3 a,b;varying vec3 n,p;void main(){vec3 v=normalize(cameraPosition-p);float s=max(0.,dot(n,normalize(vec3(-.55,.6,.55)))),w=.5+.5*sin(n.y*17.+sin(n.x*6.+n.y*4.)*1.6);gl_FragColor=vec4(mix(b,a,w)*(.12+s)+a*pow(1.-max(0.,dot(n,v)),3.)*.6,1.);}'}))
      ball.position.set(9,13,-38);world.add(ball)
      if(v.sector==='frost'){ // Rings of ice give the sector its name.
        const band=new T.Group();for(let i=0;i<5;i++)band.add(new T.Mesh(new T.RingGeometry(19+i*2.3,20.6+i*2.3,120),new T.MeshBasicMaterial({color:0xbfe6f4,transparent:true,opacity:.34-.05*i,side:T.DoubleSide,depthWrite:false})))
        band.position.copy(ball.position);band.rotation.set(.9,.35,0);world.add(band)
      }
    }
    for(const e of v.vents){
      const g=new T.Group(),p=new Parts(.6);p.cone(0,0,-1.6,-.5,2.1,.9,0x33211d,9);p.cone(0,0,-.56,-.5,.8,.8,0x1ff6a1e,12)
      const rim=new T.Mesh(new T.RingGeometry(VENT.radius-.14,VENT.radius,56),new T.MeshBasicMaterial({color:0xff4a22,transparent:true,side:T.DoubleSide,depthWrite:false}))
      // Seen from inside, a vent is a pillar through the whole sector.
      const pillar=new T.Mesh(new T.CylinderGeometry(VENT.radius,VENT.radius,60,40,1,true),new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:{value:0},k:{value:0}},
        vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'uniform float t,k;varying vec2 q;void main(){float s=sin(q.x*50.+sin(q.y*18.-t*5.)*2.)*.5+.5,w=sin(q.x*88.-q.y*30.+t*9.)*.5+.5;float f=(.16+.5*s*w+.34*s)*(1.-pow(abs(q.y*2.-1.),3.));gl_FragColor=vec4(mix(vec3(1.,.22,.06),vec3(1.,.72,.3),s*w*k)*f*k,1.);}'}))
      pillar.rotation.x=Math.PI/2;g.add(p.mesh(),rim,pillar);g.position.set(e.x,e.y,0);place.add(g);vents.push({e,rim,pillar,fire:glow(g,[0,0,.2],0xff6a1e,2)})
    }
    for(const w of v.wells){
      const g=new T.Group(),disc=new T.Group();for(let i=0;i<6;i++)disc.add(new T.Mesh(new T.RingGeometry(1.9+i*.55,2.3+i*.55,64,1,i*.9,4.6),new T.MeshBasicMaterial({color:[0xffe0b0,0xffa860,0xd070d0,0x8a5fff,0x5a50c0,0x3a3a80][i],transparent:true,opacity:.75-.11*i,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})))
      const hole=new T.Mesh(new T.SphereGeometry(WELL.core,28,18),new T.MeshBasicMaterial({color:0x000000})),far=new T.Mesh(new T.RingGeometry(WELL.radius-.1,WELL.radius,80),new T.MeshBasicMaterial({color:0x8a6fff,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false}))
      glow(g,[0,0,-.5],0x9a5fff,13,13,.4);// Bent light around the rim always faces the pilot.
      const lens=new T.Mesh(new T.RingGeometry(WELL.core*1.02,WELL.core*1.32,64),new T.MeshBasicMaterial({color:0xffd9a8,transparent:true,opacity:.9,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}))
      const tilt=new T.Group();tilt.add(disc);g.add(tilt,hole,far,lens);disc.position.z=-.3;g.position.set(w.x,w.y,0);place.add(g);wells.push({disc,tilt,far,lens})
    }
  }
  const edge=[];for(let i=0;i<=160;i++)edge.push(new T.Vector3(FIELD*Math.cos(tau*i/160),FIELD*Math.sin(tau*i/160),0))
  const border=new T.LineLoop(new T.BufferGeometry().setFromPoints(edge),new T.LineBasicMaterial({color:0x86cfdc,transparent:true,opacity:.4}));scene.add(border)
  const jet=glow(craft,[-1.7,0,0],0x7fd6ff,2),tracer=new T.Mesh(new T.BoxGeometry(1,.07,.07),new T.MeshBasicMaterial({color:0x9ff4ff}));scene.add(tracer)
  const lock=new T.Mesh(new T.RingGeometry(1.35,1.45,40),new T.MeshBasicMaterial({color:0xffc25a,transparent:true,opacity:.9,depthTest:false}));scene.add(lock)
  const gemShape=new T.OctahedronGeometry(.42),gemSkin={gold:new T.MeshBasicMaterial({color:0xffc76a}),power:new T.MeshBasicMaterial({color:0x7ff0ff}),ore:new T.MeshBasicMaterial({color:0xffffff})},oreShape=new T.DodecahedronGeometry(.55)
  // Captains fly the same hulls as the player, in other colours.
  function vessel(hull,hostile){
    const g=new T.Group(),m=hull==='cruiser'?cruiser():hull==='flagship'?carrier():model.clone();g.add(m);m.scale.setScalar(hull==='scout'?.95:hull==='cruiser'?1.1:1.35)
    if(hostile){const p=warpaint(hull);p.scale.copy(m.scale);g.add(p)}
    glow(g,[hull==='flagship'?-3.3:hull==='cruiser'?-2.1:-1.7,0,0],hostile?0xff5a3a:0x7fd6ff,hull==='flagship'?4:2.2)
    const aura=glow(g,[0,0,0],hostile?0xff8a6a:0x7fd6ff,hull==='flagship'?8.5:5,hull==='flagship'?8.5:5,0)
    return {g,aura,hit:0,play(t,f){m.rotation.x=.14*Math.sin(t*1.9+(f.phase??0));aura.material.opacity=Math.max(0,aura.material.opacity-.05)}}
  }
  makers.ace=f=>vessel(f.hull,true)
  let mates=new Map(),darts=[],halo=null
  let foes=new Map(),gems=new Map(),bolts=[],bursts=[],hub=null,flash=0,hull=100,far=30,last=0,shake=0,bank=0,turned=0
  const calmMotion=matchMedia('(prefers-reduced-motion: reduce)'),above={p:new T.Vector3(),q:new T.Quaternion()},seat={p:new T.Vector3(),q:new T.Quaternion()},face=new T.Matrix4(),up=new T.Vector3(),look=new T.Vector3(),beamA=new T.Vector3(),beamB=new T.Vector3(),east=new T.Vector3(1,0,0)
  let size=[1,1]
  const drop=(map,id)=>{const o=map.get(id);live.remove(o.g);o.g.traverse(x=>{if(x.isSprite)x.material.dispose()});map.delete(id)}
  function reset({voyage}){
    settle(voyage)
    live.clear();mates=new Map();darts=[];halo=null;foes=new Map();gems=new Map();bolts=[];bursts=[];hub=null;hull=100;flash=0;last=0;shake=bank=0;turned=voyage.ship.turn
  }
  function burst(x,y,z,color,size,time){const s=glow(scene,[x,y,z+.4],color,size);bursts.push({s,size,time,age:0})}
  function update({voyage:v,events},t){
    const dt=last?Math.min(.1,t-last):.016;last=t
    const {ship:s}=v
    const k=v.depth*v.depth*(3-2*v.depth)
    craft.position.set(s.x,s.y,s.z);craft.rotation.set(0,-s.pitch,s.turn,'ZYX');craft.visible=k<.72
    const speed=Math.hypot(s.vx,s.vy)
    jet.scale.setScalar(.9+speed*.16+.2*Math.sin(t*31));ship.rotation.x=.12*Math.sin(t*1.7)
    if(s.hull<hull-.5){flash=1;shake=calmMotion.matches?0:Math.min(1,(hull-s.hull)/9)}
    hull=s.hull;flash=Math.max(0,flash-dt*3)
    scene.background.setRGB(sky0.base[0]+flash*.08,sky0.base[1],sky0.base[2])
    floor.visible=litter.visible=border.visible=k<.5;for(const c of clouds)c.visible=k<.5
    for(const {e,rim,fire,pillar} of vents){
      pillar.visible=k>.3;pillar.material.uniforms.t.value=t;pillar.material.uniforms.k.value=(heat(e,v.time)>VENT.burst?.62:heat(e,v.time)>VENT.warn?.3+.22*Math.sin(t*16):.09)*k
      const h=heat(e,v.time),warn=h>VENT.warn&&h<=VENT.burst,burst=h>VENT.burst
      rim.material.opacity=burst?1:warn?.45+.45*Math.sin(t*16):.16;fire.scale.setScalar(burst?14:warn?2.5+3*(h-VENT.warn):2)
    }
    wells.forEach(({disc,tilt,far,lens},i)=>{disc.rotation.z=-t*(.7+i*.06);tilt.rotation.set(.5*k,.28*k,0);far.visible=k<.5;lens.visible=k>.3;lens.quaternion.copy(camera.quaternion)})
    for(const id of [...foes.keys()])if(!v.foes.some(f=>f.id===id))drop(foes,id)
    for(const f of v.foes){
      if(!foes.has(f.id)){const o=makers[f.kind](f);foes.set(f.id,o);live.add(o.g)}
      const o=foes.get(f.id);o.g.position.set(f.x,f.y,f.z-(f.kind==='whale'||f.kind==='manta'?1.6*(1-k):0));o.g.rotation.set(0,f.awake&&k?-k*Math.atan2(s.z-f.z,Math.max(1,Math.hypot(s.x-f.x,s.y-f.y))):0,f.turn,'ZYX')
      // Drawn looking up at the map view, the eye turns to stare at a pilot.
      if(f.kind==='eye')o.g.rotation.y+=k*Math.PI/2;o.play(t,f)
    }
    for(const f of v.foes)if(f.kind==='ace'){const o=foes.get(f.id);if(f.rest<.05&&f.guard>0)o.aura.material.opacity=.5}
    for(const m of v.mates){
      if(!mates.has(m.id)){const o=vessel(m.hull,false);mates.set(m.id,o);live.add(o.g)}
      const o=mates.get(m.id);o.g.visible=m.hp>0;o.g.position.set(m.x,m.y,m.z);o.g.rotation.z=m.turn;o.play(t,m)
    }
    while(darts.length<v.missiles.length)darts.push(glow(live,[0,0,0],0xffffff,1.3))
    darts.forEach((d,i)=>{const m=v.missiles[i];d.visible=!!m;if(m){d.position.set(m.x,m.y,m.z);d.material.color.setHex(m.foe?0xff6a35:0x8fe9ff);if(Math.random()<.5)burst(m.x,m.y,m.z-.4,m.foe?0xff7a4a:0x6fc8ff,.9,.35)}})
    // The ship's own shield flares when it takes a blow, and glows in overload.
    halo??=glow(live,[0,0,0],0x7fd6ff,5,5,0);halo.visible=k<.72;halo.position.set(s.x,s.y,s.z)
    halo.material.opacity=Math.max(v.over_>0?.35+.15*Math.sin(t*9):v.dash>0?.5:0,s.rest<.18&&s.guard>0?.55:0)
    for(const id of [...gems.keys()])if(!v.gems.some(g=>g.id===id))drop(gems,id)
    for(const g of v.gems){
      if(!gems.has(g.id)){const o={g:new T.Group()};o.g.add(new T.Mesh(g.kind==='ore'?oreShape:gemShape,gemSkin[g.kind]));glow(o.g,[0,0,0],g.kind==='gold'?0xffa93a:g.kind==='ore'?sky0.ore:0x3fd4f0,g.kind==='ore'?3.6:2.2,g.kind==='ore'?3.6:2.2,.6);o.g.position.set(g.x,g.y,0);gems.set(g.id,o);live.add(o.g)}
      gems.get(g.id).g.position.z=g.z;gems.get(g.id).g.children[0].rotation.set(t+g.id,t*.7,0)
    }
    if(v.station&&!hub){
      const p=new Parts();p.cone(0,0,-1.4,.6,1.5,1.1,iron,10);p.cone(0,0,.6,1.2,1.1,.4,gray,10);p.arc(3.4,.3,-.4,.24,0,tau,iron,48);p.arc(3.4,.06,-.15,.04,0,tau,ember,48)
      for(let i=0;i<4;i++){const a=tau*i/4;p.strut([Math.cos(a),Math.sin(a),-.3],[3.3*Math.cos(a),3.3*Math.sin(a),-.3],.24,gray)}
      hub=p.mesh();hub.position.set(v.station.x,v.station.y,-.6);live.add(hub);hub.userData.glow=glow(hub,[0,0,1],0xff5a2a,5)
    }
    if(hub){hub.position.z=v.station.z-.6;hub.rotation.z=v.cleared?hub.rotation.z:t*.1;hub.userData.glow.visible=!v.cleared}
    while(bolts.length<v.bolts.length)bolts.push(glow(live,[0,0,0],0xff6a35,1.5))
    bolts.forEach((b,i)=>{const s=v.bolts[i];b.visible=!!s;if(s)b.position.set(s.x,s.y,s.z+.2)})
    const prey=v.foes.find(f=>f.id===v.target)
    lock.visible=!!prey&&k<.5
    if(prey){lock.position.set(prey.x,prey.y,.5);lock.scale.setScalar(beasts[prey.kind]?.size??(prey.kind==='ace'?aceSize(prey):1.2));lock.geometry.setDrawRange(0,Math.ceil(40*Math.max(0,prey.hp/prey.max))*6)}
    tracer.visible=false
    for(const e of events.splice(0)){
      if(e.type==='shot'){burst(e.x,e.y,e.z,0x9ff4ff,1.3,.16);tracer.userData={x:e.x,y:e.y,z:e.z,left:.09,side:-(tracer.userData.side??1)}}
      if(e.type==='burst')burst(e.x,e.y,e.z,0xffa04a,e.big?11:4.5,e.big?.9:.5)
      if(e.type==='mate')burst(e.x,e.y,e.z,0x9ff4ff,.9,.14)
      if(e.type==='skill'&&e.id==='dash')burst(s.x,s.y,s.z,0x9fe8ff,5,.4)
      if(e.type==='gem')burst(e.x,e.y,e.z??0,e.gold?0xffc76a:e.ore?sky0.ore:0x7ff0ff,e.ore?5:3,.35)
      if(e.type==='song')burst(e.x,e.y,e.z,0x8fe9ff,18,1.4)
    }
    const beam=tracer.userData
    if(beam.left>0){beam.left-=dt;tracer.visible=true;
      // From the seat, shots leave the guns under the nose, left and right in turn.
      if(k>.5)beamA.set(beam.side*.75,-.62,-1.1).applyQuaternion(camera.quaternion).add(camera.position);else beamA.set(s.x,s.y,s.z+.1)
      beamB.set(beam.x,beam.y,beam.z);tracer.position.copy(beamA).add(beamB).multiplyScalar(.5);beamB.sub(beamA);tracer.scale.set(beamB.length(),k>.5?.45:1,k>.5?.45:1);tracer.quaternion.setFromUnitVectors(east,beamB.normalize())}
    bursts=bursts.filter(b=>{
      b.age+=dt;const k=b.age/b.time
      if(k>=1){scene.remove(b.s);b.s.material.dispose();return false}
      b.s.scale.setScalar(b.size*(.35+k*.65));b.s.material.opacity=1-k;return true
    })
    // Lean back a little for depth. The ship sits just above the middle.
    above.p.set(s.x+s.vx*.12,s.y+s.vy*.12-far*.5,far*.87)
    above.q.setFromRotationMatrix(face.lookAt(above.p,look.set(s.x+s.vx*.12,s.y+s.vy*.12-far*.03,0),up.set(0,1,0)))
    if(k){
      // The pilot's seat: at the nose, leaning gently into each turn.
      const c=Math.cos(s.pitch),rate=Math.atan2(Math.sin(s.turn-turned),Math.cos(s.turn-turned))/Math.max(.001,dt)
      bank+=((calmMotion.matches?0:rate*.13)-bank)*Math.min(1,dt*5);s.sway=bank*6;s.nod=0;shake*=Math.exp(-6*dt)
      seat.p.set(s.x,s.y,s.z)
      seat.q.setFromRotationMatrix(face.lookAt(seat.p,look.set(s.x+c*Math.cos(s.turn),s.y+c*Math.sin(s.turn),s.z+Math.sin(s.pitch)),up.set(0,0,1)))
      seat.q.multiply(above.roll??=new T.Quaternion()).normalize()
      above.roll.setFromAxisAngle(look.set(0,0,1),bank+shake*.05*Math.sin(t*61))
    }
    turned=s.turn
    camera.position.lerpVectors(above.p,seat.p,k);camera.quaternion.slerpQuaternions(above.q,seat.q,k)
    const fov=42+((camera.aspect<1?74:62)-42)*k,near=k>.9?.12:.5
    if(fov!==camera.fov||near!==camera.near||raised!==(k>.5)){camera.fov=fov;camera.near=near;raised=k>.5;raise()}
    camera.updateMatrixWorld()
    if(k>.5){world.position.set(s.x+64,s.y+70,s.z+34);world.scale.setScalar(2.1)}else{world.position.set(0,0,0);world.scale.setScalar(1)}
    lamp.value=k
    cockpit.update(k,camera,s,t,dt,flash)
  }
  // The crosshair sits a little above the middle, clear of the bottom card.
  let raised=false
  function raise(){
    const [w,h]=size
    if(raised)camera.setViewOffset(w,h,0,h*(w<h?.075:.05),w,h);else camera.clearViewOffset()
    camera.updateProjectionMatrix()
  }
  const spot=new T.Vector3()
  return {scene,camera,reset,update,
    // Where things are for the aiming marks.
    sight:{
      center(){const [w,h]=size;return {x:w/2,y:h/2-(raised?h*(w<h?.075:.05):0)}},
      cone(a){return Math.tan(a)/Math.tan(camera.fov*Math.PI/360)*size[1]/2},
      at(o){
        spot.set(o.x,o.y,o.z??0).applyMatrix4(camera.matrixWorldInverse)
        const unit=size[1]/2/Math.tan(camera.fov*Math.PI/360),front=spot.z<-.3,d=Math.max(.3,-spot.z),c=this.center()
        return {front,x:c.x+spot.x/d*unit,y:c.y-spot.y/d*unit,dx:spot.x,dy:-spot.y,unit:unit/d}
      }
    },
    resize(w,h){
      size=[w,h];camera.aspect=w/h;raise()
      const v=Math.tan(21*Math.PI/180)
      far=Math.max(27,9.5/(v*camera.aspect))
    },
    where(){screen.copy(craft.position).project(camera);return {x:(screen.x+1)*innerWidth/2,y:(1-screen.y)*innerHeight/2}}}
}
