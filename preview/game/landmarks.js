import * as T from 'three'
import {Parts,glow,tau} from '../machinery.js'
import {district,tower} from './city.js'
import {cityMaterial,castShadow,hologram,glass,forest} from './materials.js'
import {GARDEN,MARKET,ESTATE,VALLEY,FUSION,SKYPORT,ACADEMY,HEART} from './fusion.js'
// The eight landmarks. Each fills one plot and has its own outline, so a
// player can tell them apart from above. Z is up.
const concrete=0x6d7074,steel=0x4b525b,dark=0x1d2126,pale=0x9a9c9b,brass=0x8b7450,rust=0x6e4a35
const facade=[0x23a4249,0x24b4a4c,0x22d3b46],cyan=0x14fd8f0,pink=0x1ff3d8b,amber=0x1ffa24a,white=0x1fff0d8,green=0x17dff9a,violet=0x1b58cff,red=0x1ff3a2c
const round=(n,r,f,turn=0)=>{for(let i=0;i<n;i++){const a=tau*i/n+turn;f(r*Math.cos(a),r*Math.sin(a),a,i)}}
function plant(g,spots){
  const trees=forest(spots.length),o=new T.Object3D()
  spots.forEach(([x,y,z,s],i)=>{o.position.set(x,y,z);o.scale.setScalar(s);o.rotation.z=i*2.4;o.updateMatrix();trees.setMatrixAt(i,o.matrix)})
  trees.count=spots.length;g.add(trees)
}
function bubble(g,x,y,z,r,squash=1){const m=new T.Mesh(new T.SphereGeometry(r,28,14,0,tau,0,Math.PI/2),glass);m.rotation.x=Math.PI/2;m.position.set(x,y,z);m.scale.y=squash;g.add(m)}
function board(g,x,y,z,w,h,color,seed,turn=0){const m=hologram(w,h,color,seed);m.quaternion.setFromEuler(new T.Euler(Math.PI/2,0,turn,'ZXY'));m.position.set(x,y,z);g.add(m)}
const models={
  // Terraced discs full of trees around one white core.
  [GARDEN](g,p){
    p.cone(0,0,0,.25,1.55,1.5,concrete,28);p.cone(0,0,.25,4.3,.42,.26,pale,16)
    const trees=[]
    for(const [z,r,n] of [[.95,1.42,15],[1.95,1.18,12],[2.9,.9,9],[3.7,.6,6]]){
      p.cone(0,0,z-.24,z,.4,r,pale,28);p.cone(0,0,z,z+.05,r,r,0x3c5a34,28);p.arc(r,.05,z+.02,.07,0,tau,green,36)
      round(n,r*.78,(x,y,a,i)=>trees.push([x,y,z+.05,.42+.16*(i%3)]),z)
      glow(g,[0,-r,z],0x7dff9a,.9,.5,.3)
    }
    round(14,1.2,(x,y,a,i)=>trees.push([x*1.12,y*1.12,.22,.4+.12*(i%2)]))
    plant(g,trees);bubble(g,0,0,4.1,.42);p.box(0,0,4.75,.03,.03,.9,steel);p.box(0,0,5.2,.07,.07,.07,green);glow(g,[0,0,4.4],0x9dffb5,1.8,1.8,.7)
  },
  // A tight block of signs and stalls.
  [MARKET](g,p){
    p.box(0,0,.08,3.1,3.1,.16,dark)
    ;[[-1,.9,2.7,.8],[.95,1,3.5,.85],[-.95,-.85,1.9,.8],[1,-.8,2.2,.75],[0,.15,4.3,.7]].forEach(([x,y,h,w],i)=>tower(p,x,y,h,w,i*2+31))
    for(let i=0;i<14;i++){const x=-1.4+(i%7)*.46,y=i<7?-1.42:-.12;p.box(x,y,.28,.36,.22,.05,[pink,cyan,amber][i%3]);p.box(x,y,.17,.3,.18,.16,rust)}
    for(const [z,c] of [[1.25,pink],[1.9,cyan],[2.5,amber]])p.strut([-1,-.4,z],[1,-.35,z+.1],.035,c)
    board(g,-.52,-1.28,1.25,.7,1.5,0xff3d8b,3);board(g,.55,-1.22,1.45,.6,1.7,0x4fd8f0,8);board(g,0,-.24,3.2,.62,1.5,0xffa24a,5);board(g,1.43,.3,1.8,.9,1.5,0xb58cff,6,Math.PI/2);board(g,-1.42,.2,1.6,.9,1.3,0x4fd8f0,9,Math.PI/2)
    glow(g,[0,-1.5,.7],0xff3d8b,3.6,2,.55);glow(g,[0,0,4.4],0xffa24a,1.6,1.6,.7)
  },
  // Long sheds, a gantry and four chimneys.
  [ESTATE](g,p,rotor){
    p.box(0,0,.06,3.2,3.2,.12,concrete)
    for(const y of [-.95,.05,1.05]){
      p.box(-.35,y,.5,2.3,.72,.8,steel);for(let i=0;i<8;i++){p.box(-1.35+i*.29,y,.96,.2,.76,.16,i%2?concrete:rust,0,.35);p.box(-1.35+i*.29,y-.37,.5,.15,.02,.3,amber)}
    }
    for(let i=0;i<4;i++){const y=-1.2+i*.8;p.cone(1.22,y,.1,2.6+(i%2)*.7,.25,.15,pale,14);for(const z of [1,1.7,2.3])p.arc(.21,.05,z,.09,0,tau,rust,14);p.tube(1.22,y,2.62+(i%2)*.7,.13,.05,amber,'z',14);glow(g,[1.22,y,2.9+(i%2)*.7],0xffa24a,.9,1.3,.6)}
    for(const x of [-1.5,.8]){p.box(x,-1.42,.95,.09,.09,1.8,brass);p.box(x,1.42,.95,.09,.09,1.8,brass);p.box(x,0,1.86,.12,2.95,.14,brass)}
    p.box(-.35,-.4,1.96,2.4,.2,.14,brass);p.box(-.2,-.4,1.7,.3,.3,.34,0x2354050);p.strut([-.2,-.4,1.6],[-.2,-.4,1.1],.03,cyan)
    rotor.arc(.4,.09,2.12,.06,0,tau,amber,24);for(let i=0;i<4;i++)rotor.box(.2*Math.cos(i*tau/4),.2*Math.sin(i*tau/4),2.15,.4,.05,.05,brass,i*tau/4)
    glow(g,[-.3,-1.4,.6],0xffa24a,3,1.1,.5)
  },
  // Glass silos stacked with lit crops.
  [VALLEY](g,p){
    p.cone(0,0,0,.2,1.6,1.55,concrete,24)
    for(const [x,y,h,r] of [[-.75,.55,3.3,.62],[.8,.65,2.5,.56],[.05,-.8,4.1,.68]]){
      p.cone(x,y,.15,h,r*.16,r*.16,steel,8)
      for(let z=.5;z<h-.1;z+=.42){p.cone(x,y,z,z+.05,r*.92,r*.92,pale,22);p.cone(x,y,z+.05,z+.17,r*.82,r*.7,0x3f7a35,16);p.arc(r*.93,.03,z+.25,.03,0,tau,z%1>.5?violet:green,24)}
      for(let i=0;i<6;i++)p.box(x+r*Math.cos(i*tau/6),y+r*Math.sin(i*tau/6),h/2+.1,.035,.035,h,steel)
      bubble(g,x,y,h,r);glow(g,[x,y,h*.6],0xb58cff,r*3,h,.4)
    }
    p.strut([-.75,.55,2.2],[.05,-.8,2.6],.12,0x2354050);p.strut([.8,.65,1.7],[.05,-.8,2],.12,0x2354050)
    plant(g,Array.from({length:16},(_,i)=>[1.34*Math.cos(i*tau/16),1.34*Math.sin(i*tau/16),.18,.34+.08*(i%3)]))
  },
  // A caged star.
  [FUSION](g,p,rotor){
    p.cone(0,0,0,.5,1.6,1.25,concrete,32);p.cone(0,0,.5,.8,1.25,.7,steel,32);p.arc(1.42,.07,.32,.06,0,tau,cyan,48)
    round(6,1.28,(x,y,a)=>{p.strut([x,y,.2],[x*1.08,y*1.08,1.9],.17,pale);p.strut([x*1.08,y*1.08,1.9],[x*.5,y*.5,3.35],.13,pale);p.box(x*1.08,y*1.08,1.9,.26,.26,.26,steel,a);p.box(x*1.18,y*1.18,1.9,.05,.13,.13,cyan,a)})
    p.cone(0,0,3.3,3.6,.72,.45,steel,24);p.box(0,0,4.2,.05,.05,1.2,steel);p.box(0,0,4.85,.08,.08,.08,red)
    const star=new T.Mesh(new T.IcosahedronGeometry(.56,3),new T.MeshBasicMaterial({color:0xd8fbff}));star.position.z=2.05;g.add(star)
    for(const [r,z] of [[.86,2.03],[1,1.7],[1,2.36]])for(let j=0;j<3;j++)rotor.arc(r,.06,z,.06,j*tau/3+z,j*tau/3+z+1.5,cyan,14)
    glow(g,[0,0,2.05],0x5fe0ff,4.6,4.6,.95);glow(g,[0,0,2.05],0xffffff,1.7,1.7,.8)
  },
  // A landing disc on one tall stem.
  [SKYPORT](g,p,rotor){
    p.cone(0,0,0,.35,1.3,.8,concrete,24);p.cone(0,0,.35,2.9,.5,.36,facade[1],18);p.cone(0,0,2.5,3.1,.4,1.62,steel,36);p.cone(0,0,3.1,3.2,1.62,1.62,concrete,36);p.cone(0,0,3.2,3.21,1.62,0,0x35393d,36)
    p.arc(1.56,.06,3.21,.05,0,tau,amber,48);p.arc(.55,.05,3.215,.02,0,tau,white,32);p.box(0,0,3.23,.5,.07,.02,white);round(12,1.36,(x,y,a,i)=>p.box(x,y,3.25,.07,.07,.05,i%2?cyan:amber))
    tower(p,-1.02,.86,2.1,.6,7);p.box(.95,.75,3.55,.34,.34,.7,0x2354050);p.cone(.95,.75,3.9,4.1,.34,.26,steel,12);p.box(.95,.75,4.5,.03,.03,.8,steel);p.box(.95,.75,4.9,.06,.06,.06,red)
    for(const [x,y,r] of [[-.75,-.55,.4],[.6,-.75,2.2]]){
      const c=Math.cos(r),s=Math.sin(r),at=(a,b)=>[x+a*c-b*s,y+a*s+b*c]
      p.box(x,y,3.42,.9,.26,.2,pale,r);p.box(...at(.5,0),3.4,.24,.18,.13,0x2354050,r);p.box(...at(-.2,0),3.38,.3,.95,.05,rust,r);p.box(...at(-.47,0),3.42,.05,.2,.13,cyan,r)
    }
    for(let i=0;i<3;i++){rotor.box(2*Math.cos(i*tau/3),2*Math.sin(i*tau/3),3.7+i*.25,.42,.15,.1,pale,i*tau/3+Math.PI/2);rotor.box(2*Math.cos(i*tau/3)+.01,2*Math.sin(i*tau/3),3.77+i*.25,.2,.1,.05,amber,i*tau/3+Math.PI/2)}
    glow(g,[0,0,3.4],0xffb45a,4,1.8,.5)
  },
  // An open-air observatory under a tilted ring.
  [ACADEMY](g,p,rotor){
    p.box(0,0,.12,3,3,.24,pale);p.box(0,0,.32,2.4,2.4,.18,concrete);p.box(0,0,.5,1.9,1.9,.2,pale)
    round(12,1.12,(x,y)=>{p.cone(x,y,.4,1.55,.09,.075,white&0xffffff,10)});p.arc(1.12,.26,1.55,.12,0,tau,pale,36);p.arc(1.24,.03,1.6,.04,0,tau,violet,36)
    p.cone(0,0,.6,2.1,.62,.55,facade[0],20);bubble(g,0,0,2.1,.62);p.strut([0,0,2.2],[.55,-.4,3.1],.16,steel);p.strut([.5,-.36,3.02],[.72,-.52,3.38],.2,pale);p.box(.74,-.53,3.4,.07,.07,.07,violet)
    for(let i=0;i<5;i++){const a=i*tau/5;rotor.box(1.5*Math.cos(a),1.5*Math.sin(a),2.9+.35*Math.cos(a),.13,.13,.13,i%2?violet:white,a);rotor.arc(1.5,.03,2.9,.02,a,a+1,violet,10)}
    for(const [x,y] of [[-1.25,-1.25],[1.25,-1.25],[-1.25,1.25],[1.25,1.25]]){p.cone(x,y,.24,2.2,.14,.03,pale,8);p.box(x,y,2.25,.06,.06,.1,violet);glow(g,[x,y,2.3],0xb58cff,.7,.7,.7)}
    glow(g,[0,0,2.5],0xb58cff,3,2.6,.5)
  },
  // The spire every road leads to.
  [HEART](g,p,rotor){
    p.cone(0,0,0,.3,1.65,1.6,concrete,36);p.arc(1.58,.06,.3,.06,0,tau,amber,48)
    round(8,1.25,(x,y,a,i)=>tower(p,x,y,1.5+(i%3)*.55,.5,i*2+41));
    for(let i=0;i<9;i++){const z=.3+i*.78,r=.78-.075*i;p.cone(0,0,z,z+.7,r,r*.93,facade[i%3],10);p.arc(r+.05,.07,z+.7,.07,0,tau,i%2?cyan:amber,28)}
    round(4,.86,(x,y)=>p.strut([x*1.2,y*1.2,.3],[x*.14,y*.14,6.9],.1,pale));p.cone(0,0,7.3,9.3,.14,.02,pale,10);p.box(0,0,9.3,.1,.1,.1,white)
    for(const [r,z,n] of [[1.35,3.9,3],[1.05,5.3,2],[.75,6.5,3]])for(let j=0;j<n;j++)rotor.arc(r,.07,z,.07,j*tau/n+z,j*tau/n+z+tau/n*.72,j%2?cyan:amber,18)
    for(let i=0;i<3;i++)board(g,Math.cos(i*tau/3-.5)*1.0,Math.sin(i*tau/3-.5)*1.0,2.9,.9,1.4,[0xffa24a,0x4fd8f0,0xff3d8b][i],i+2,i*tau/3-.5+Math.PI/2)
    glow(g,[0,0,7.4],0xffd9a0,5,7,.8);glow(g,[0,0,9.3],0xffffff,2.2,2.2,.9)
  }
}
export function monument(kind,level=1){
  if(!models[kind])return district(kind,level)
  const g=new T.Group(),p=new Parts(.9),rotor=new Parts(.9)
  models[kind](g,p,rotor)
  const body=p.mesh(cityMaterial);castShadow(body);g.add(body)
  if(rotor.positions.length){const r=rotor.mesh(cityMaterial);g.add(r);g.userData.rotor=r}
  return g
}
