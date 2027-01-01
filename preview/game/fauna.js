import * as T from 'three'
import {Parts,glow,amber,tau} from '../machinery.js'
// Creatures of the outer sectors. Every maker returns its group and a play
// function that moves the body. Bodies face +x.
const ice=0x1b8f2ff,lava=0x1ff7a2a,hot=0x1ffd27a,violet=0x1b06bff
const halo=(g,radius)=>{const m=new T.Mesh(new T.RingGeometry(radius-.15,radius,72),new T.MeshBasicMaterial({color:0x8fe9ff,transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide}));g.add(m);return m}
// Progress of a recording, shared by every gentle creature.
export function listen(ring,f){
  ring.visible=!f.done;ring.geometry.setDrawRange(0,f.seen?Math.ceil(72*Math.min(1,f.seen/(f.listen??4)))*6:Infinity);ring.material.opacity=f.seen?.85:.22
}
function wing(points,color,opacity=.5){
  const shape=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
  const m=new T.Mesh(shape,new T.MeshBasicMaterial({color,transparent:true,opacity,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));m.material.forceSinglePass=true
  return m
}
export const fauna={
  icebee(){
    const g=new T.Group(),p=new Parts(.6)
    p.hull([[-.8,0,0,.05,.05],[-.35,0,0,.24,.2],[.1,0,0,.12,.12],[.4,0,0,.2,.17],[.75,0,0,.04,.04]],[0x8fb4c8,0x5d8098,0x8fb4c8,0x5d8098])
    p.box(.52,.12,.12,.1,.07,.07,ice);p.box(.52,-.12,.12,.1,.07,.07,ice);g.add(p.mesh())
    const wings=[-1,1].map(k=>{const w=wing([[.2,0,.1],[-.2,k*1.15,.2],[-.65,k*.85,.15]],0x9fe8ff,.6);g.add(w);return w})
    glow(g,[-.4,0,0],0x7fdcff,1.5,1.5,.6)
    return {g,play(t,f){wings.forEach((w,i)=>w.rotation.x=(i?1:-1)*.7*Math.sin(t*38+f.phase))}}
  },
  manta(){
    const g=new T.Group(),p=new Parts(.4),wings=[]
    p.hull([[-1.9,0,0,.06,.06],[-.8,0,0,.5,.24],[.6,0,0,.62,.3],[1.6,0,0,.3,.14]],[0xa9c4d4,0x6f8fa6,0xa9c4d4,0x4e6a80])
    for(let i=0;i<5;i++)p.strut([-1.9-i*.5,0,0],[-2.4-i*.5,0,0],.09-.014*i,0x8fb0c4)
    for(const k of [-1,1])p.box(1.3,k*.24,.12,.16,.08,.06,ice)
    g.add(p.mesh())
    for(const k of [-1,1]){
      const w=new Parts(.35),pivot=new T.Group()
      w.quad([1.3,0,0],[.2,k*3.1,.1],[-.5,k*3.3,.1],[-1.1,0,0],0x86a6ba);w.strut([1.3,0,.03],[.2,k*3.1,.13],.09,ice,.04)
      for(let i=1;i<5;i++)w.strut([1.1-i*.4,k*.3,.03],[.15-i*.12,k*(3.1-i*.1),.12],.035,0x1d8f6ff,.02)
      pivot.add(w.mesh());g.add(pivot);wings.push([pivot,k])
    }
    glow(g,[0,0,-.3],0x7fd4ff,8,6,.3);const ring=halo(g,8)
    return {g,play(t,f){wings.forEach(([w,k])=>w.rotation.x=k*.42*Math.sin(t*1.6+f.phase));listen(ring,f)}}
  },
  newt(){
    const g=new T.Group(),p=new Parts(.7),tail=[]
    p.hull([[-.9,0,0,.28,.2],[-.2,0,0,.55,.36],[.6,0,0,.42,.3],[1.25,0,0,.2,.14]],[0x3a2620,0x5a3324,0x3a2620,0x241816])
    for(let i=0;i<4;i++)p.box(-.7+i*.4,0,.34,.2,.32-.04*Math.abs(i-1.5),.07,i%2?hot:lava)
    for(const k of [-1,1]){p.box(1,k*.2,.16,.14,.09,.07,hot);for(const x of [-.4,.5])p.strut([x,k*.4,0],[x-.25,k*1.05,-.1],.15,0x3a2620,.1)}
    g.add(p.mesh())
    for(let i=0;i<4;i++){const q=new Parts(.7);q.hull([[-.45,0,0,.17-.035*i,.13],[0,0,0,.24-.045*i,.17]],[0x3a2620,0x5a3324,0x3a2620,0x241816]);q.box(-.15,0,.15,.16,.09,.04,lava);const m=q.mesh();g.add(m);tail.push(m)}
    const mouth=glow(g,[1.4,0,.1],0xff7a2a,1.6);glow(g,[-.2,0,0],0xff5a1a,3,3,.4)
    return {g,play(t,f){
      let x=-.9,y=0;tail.forEach((m,i)=>{const a=.3*(i+1)*Math.sin(t*3-i*.8+f.phase);m.position.set(x,y,0);m.rotation.z=a;x-=Math.cos(a)*.42;y-=Math.sin(a)*.42})
      // The mouth lights up just before it spits.
      mouth.scale.setScalar(f.awake?1+2.4*Math.max(0,1-(f.wait??2)):.8)
    }}
  },
  phoenix(){
    const g=new T.Group(),p=new Parts(.4),wings=[],plume=[]
    p.hull([[-1,0,0,.1,.08],[-.3,0,0,.34,.26],[.5,0,0,.28,.24],[1.3,0,.05,.05,.05]],[0xb0542a,0xd88a3c,0xb0542a,0x7a3420])
    p.box(.95,0,.16,.12,.24,.06,hot);g.add(p.mesh())
    for(const k of [-1,1]){
      const points=[],shades=[]
      for(let i=0;i<5;i++){
        const c=new T.Color([0xffd27a,0xffa040,0xff7a2a,0xff5a2a,0xd8402a][i])
        points.push([.5-i*.2,0,0],[.3-i*.5,k*(2.9-i*.3),.1],[-.1-i*.5,k*(2.6-i*.3),.1])
        for(let j=0;j<3;j++)shades.push(c.r,c.g,c.b)
      }
      const w=wing(points,0xffffff,.62)
      w.geometry.setAttribute('color',new T.Float32BufferAttribute(shades,3));w.material.vertexColors=true
      g.add(w);wings.push([w,k])
    }
    for(let i=0;i<3;i++){const w=wing([[-.9,(i-1)*.12,0],[-3.4,(i-1)*.9-.12,0],[-3.4,(i-1)*.9+.12,0]],0xffa040,.6);g.add(w);plume.push(w)}
    glow(g,[0,0,0],0xff8a30,7,6,.42);const ring=halo(g,8)
    return {g,play(t,f){wings.forEach(([w,k])=>w.rotation.x=k*(.15+.55*Math.sin(t*3+f.phase)));plume.forEach((w,i)=>w.rotation.z=.12*Math.sin(t*2.4+i));listen(ring,f)}}
  },
  colossus(){
    const g=new T.Group(),core=new Parts(.6),shell=new T.Group()
    core.cone(0,0,-1.1,0,.5,1.5,0x3a2620,9);core.cone(0,0,0,1.3,1.5,.4,0x4a2c22,9)
    for(let i=0;i<9;i++){const a=tau*i/9;core.strut([1.35*Math.cos(a),1.35*Math.sin(a),.1],[.42*Math.cos(a),.42*Math.sin(a),1.24],.09,i%2?lava:hot,.05)}
    // Glowing seams on the flanks, for anyone meeting it head on.
    for(let i=0;i<9;i++){const a=tau*(i+.5)/9,c=Math.cos(a),s=Math.sin(a);core.strut([1.52*c,1.52*s,-.02],[.6*c,.6*s,-1],.1,i%2?hot:lava,.06);core.box(1.42*c,1.42*s,.12,.16,.5,.16,i%3?lava:hot,a)}
    g.add(core.mesh(),shell)
    for(let i=0;i<7;i++){
      const a=tau*i/7,p=new Parts(.6);p.hull([[-.75,0,0,.3,.3],[0,0,0,.72,.55],[.7,0,0,.36,.3]],[0x4a322a,0x2e2220,0x4a322a,0x241816]);p.box(.1,0,.56,.7,.1,.05,lava);for(const k of [-1,1]){p.box(0,k*.72,.1,.9,.06,.08,lava,0,.2);p.box(-.2,k*.7,-.14,.4,.06,.05,hot,0,-.3)}
      const m=p.mesh();m.position.set(2.6*Math.cos(a),2.6*Math.sin(a),.1);m.rotation.z=a+Math.PI/2;shell.add(m)
    }
    const heart=glow(g,[0,0,.8],0xff6a1a,7);glow(g,[0,0,0],0xff3a10,11,11,.3)
    return {g,play(t,f){shell.rotation.z=t*(f.awake?.7:.12);shell.scale.setScalar(1+.05*Math.sin(t*2));heart.scale.setScalar(f.awake?5+4*Math.max(0,1-(f.wait??2)):4)}}
  },
  phantom(){
    const g=new T.Group(),skin=new T.MeshBasicMaterial({color:0x7a4fd0,transparent:true,opacity:.8,side:T.DoubleSide,depthWrite:false}),p=new Parts(.5)
    p.hull([[-.9,0,0,.05,.05],[0,0,0,.42,.2],[.9,0,0,.08,.06]],[0x2a1f44,0x1c1530,0x2a1f44,0x1c1530]);for(const k of [-1,1])p.box(.5,k*.17,.14,.22,.07,.05,violet)
    const body=p.mesh();g.add(body)
    const cloak=[-1,1].map(k=>{const w=wing([[.6,k*.1,0],[-.6,k*1.7,.1],[-1.5,k*.5,0]],0x8f5fff,.6);g.add(w);return w}),aura=glow(g,[0,0,0],0x8f5fff,3.4,3.4,.6)
    return {g,play(t,f){
      // Far away only a faint shimmer gives it away.
      const seen=!f.hidden;body.visible=seen;aura.material.opacity=seen?.6:.07+.05*Math.sin(t*3+f.phase)
      cloak.forEach((w,i)=>{w.visible=seen;w.rotation.x=(i?1:-1)*.5*Math.sin(t*7+f.phase)})
    }}
  },
  lantern(){
    const g=new T.Group(),lamps=[],p=new Parts(.4)
    for(let i=0;i<7;i++){
      const a=i*2.4,d=i?.75+.22*i:0,x=d*Math.cos(a),y=d*Math.sin(a),s=i?.34+.05*(i%3):.7
      const m=new T.Mesh(new T.SphereGeometry(s,18,12),new T.MeshBasicMaterial({color:0xffd9a0,transparent:true,opacity:.75}));m.position.set(x,y,.1*(i%3));g.add(m)
      lamps.push([m,glow(g,[x,y,.1],0xffb45a,s*5,s*5,.6),s]);if(i)p.strut([0,0,-.1],[x,y,-.1],.05,amber)
    }
    g.add(p.mesh());const ring=halo(g,8)
    return {g,play(t,f){const k=f.done?1.5:1+.6*Math.min(1,f.seen/(f.listen??4));lamps.forEach(([m,h,s],i)=>{const b=.8+.2*Math.sin(t*1.5+i+f.phase);m.scale.setScalar(b);h.scale.setScalar(s*4.4*b*k)});listen(ring,f)}}
  },
  eye(){
    const g=new T.Group(),p=new Parts(.5),rim=new T.Group(),ball=new T.Group()
    const white=new T.Mesh(new T.SphereGeometry(1.75,32,20),new T.MeshBasicMaterial({color:0x1a1230}));g.add(white)
    const iris=new T.Mesh(new T.RingGeometry(.36,1.05,48),new T.MeshBasicMaterial({color:0xb06bff,side:T.DoubleSide})),pupil=new T.Mesh(new T.CircleGeometry(.4,32),new T.MeshBasicMaterial({color:0x000000}))
    pupil.position.z=.02;ball.add(iris,pupil);ball.position.z=1.78;g.add(ball)
    for(let i=0;i<14;i++){const a=tau*i/14,c=Math.cos(a),s=Math.sin(a);p.strut([1.9*c,1.9*s,0],[(i%2?3.7:3)*c,(i%2?3.7:3)*s,.2],.3,0x33264f,.14);p.box((i%2?3.6:2.9)*c,(i%2?3.6:2.9)*s,.24,.2,.2,.1,violet)}
    p.arc(2.15,.32,-.12,.26,0,tau,0x2a1f44,42);rim.add(p.mesh());g.add(rim)
    const aura=glow(g,[0,0,0],0x8a4fff,11,11,.5)
    return {g,play(t,f){
      const charge=f.awake?Math.max(0,1-(f.wait??2)):0
      rim.rotation.z=t*(f.awake?.5:.08);ball.position.x=f.awake?.55:0;ball.scale.set(1,f.awake?1+.12*Math.sin(t*3):.12,1);aura.scale.setScalar(9+7*charge)
    }}
  }
}
