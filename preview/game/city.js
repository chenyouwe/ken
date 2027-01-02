import * as G from '../render/index.js'
import {Parts, seeded, glow, tau} from '../machinery.js'
import {streets,houses,housing,hash,EDGE as REACH} from './layout.js'
import {cityMaterial, castShadow, shadeBatch, hologram, glass, forest, treeShadows} from './materials.js'

// Z is up. Prefix 0x1 marks a light source, 0x2 a glazed facade.
const concrete=0x6d7074,steel=0x4b525b,dark=0x1d2126,asphalt=0x24272b,pale=0x9a9c9b,rust=0x6e4a35,brass=0x8b7450
const facades=[0x23a4249,0x24b4a4c,0x22d3b46,0x2504640,0x2343d42]
const cyan=0x14fd8f0,magenta=0x1ff3d8b,amber=0x1ffa24a,white=0x1fff0d8,red=0x1ff3a2c,neon=[cyan,magenta,amber]

// A tower with a street podium, setbacks, ribs, roof plant and one neon edge.
export function tower(p,x,y,h,w,seed,d=w){
  const r=seeded(seed*7919+13),skin=facades[seed%facades.length],accent=neon[seed%3]
  const tiers=h>2.4?3:h>1.1?2:1
  p.box(x,y,.11,w*1.16,d*1.16,.22,dark)
  p.box(x,y,.235,w*1.2,d*1.2,.03,concrete)
  p.box(x,y-d*.585,.13,w*.8,.012,.05,accent)
  let z=.22,a=w,b=d
  for(let i=0;i<tiers;i++){
    const top=i===tiers-1?h:.22+(h-.22)*(i?.82:.52),mid=(z+top)/2
    p.box(x,y,mid,a,b,top-z,skin)
    for(const k of [-1,1])for(const j of [-1,1])p.box(x+k*a*.5,y+j*b*.5,mid,.045,.045,top-z,steel)
    if(i===0)p.box(x+a*.12,y-b*.505,mid,a*.16,.03,top-z,concrete)
    p.box(x,y,top+.02,a*1.05,b*1.05,.05,concrete)
    z=top;a*=.78;b*=.78
  }
  a/=.78;b/=.78
  for(let i=0;i<4;i++)p.box(x+(r()-.5)*a*.7,y+(r()-.5)*b*.7,h+.09,.08+r()*.12,.07+r()*.1,.08+r()*.1,i%2?steel:pale)
  if(h>1.5){
    p.tube(x+a*.2,y+b*.15,h+.32,.012,.6,steel,'z',5)
    p.box(x+a*.2,y+b*.15,h+.63,.035,.035,.035,red)
  }
  if(seed%2)p.box(x-w*.52,y-d*.515,.3+(h*.46-.3)/2,.028,.028,h*.46-.3,accent)
}
// Each sign glows onto its surroundings, which carries the night-market look.
function sign(g,p,x,y,z,h,color,hex){
  p.box(x,y,z,.05,.16,h,dark);for(let i=0;i<Math.floor(h/.13);i++)p.box(x,y,z-h/2+.09+i*.13,.056,.1,.06,color)
  glow(g,[x,y-.05,z],hex,.7,h*1.5,.42)
}
const pipe=(p,a,b,r=.05,c=pale)=>p.strut(a,b,r,c)
function board(g,x,y,z,w,h,color,seed,turn=0){
  const m=hologram(w,h,color,seed)
  m.position.set(x,y,z);m.angles(Math.PI/2,0,turn)
  g.add(m)
}
// City craft share the town's daylight instead of the studio lighting.
export function craft(model){
  const ship=model.duplicate();ship.visit(o=>{if(o.shape?.attributes.tint)o.surface=cityMaterial})
  return ship
}
export function district(id,level){
  const g=new G.Group(),p=new Parts(.9),rotor=new Parts(),h=1.1+level*.75
  if(id===0){ // Fusion plant: containment hall, cooling stacks and switchyard.
    p.cone(0,0,.06,.55,.98,.86,concrete,24);p.cone(0,0,.55,.72,.86,.6,steel,24)
    for(let i=0;i<12;i++){const a=tau*i/12;p.strut([.98*Math.cos(a),.98*Math.sin(a),.06],[.62*Math.cos(a),.62*Math.sin(a),.8],.06,pale)}
    p.tube(0,0,.7+h*.28,.24,h*.56,cyan,'z',16)
    for(let i=0;i<=level+1;i++){const z=.75+i*h*.5/(level+1);p.arc(.36,.16,z,.07,0,tau,i%2?steel:brass,28)}
    p.cone(0,0,.7+h*.56,.85+h*.56,.42,.2,concrete,20);p.box(0,0,1+h*.56,.04,.04,.4,steel);p.box(0,0,1.22+h*.56,.05,.05,.05,red)
    for(let i=0;i<Math.min(4,level+1);i++){
      const x=i%2?1.12:-1.12,y=i<2?1.1:-1.12,t=.95+level*.12
      p.cone(x,y,.06,t*.62,.34,.21,pale,20);p.cone(x,y,t*.62,t,.21,.26,concrete,20);p.arc(.245,.03,t,.02,0,tau,amber,20)
      pipe(p,[x*.8,y*.8,.2],[x*.45,y*.45,.24],.09)
    }
    for(let j=0;j<4;j++){p.box(-.36+j*.24,-1.26,.2,.14,.2,.28,steel);p.box(-.36+j*.24,-1.26,.38,.03,.03,.12,pale)}
    for(let j=0;j<6;j++)rotor.arc(.52,.035,.95+h*.25,.03,j*tau/6,j*tau/6+.7,cyan)
    glow(g,[0,0,.8+h*.35],0x3fc8e6,1.9,2.4,.8)
  }else if(id===1){ // Stacked housing joined by skybridges.
    housing(level).forEach(([x,y,k,w],i)=>tower(p,x,y,h*k,w,i+level*8+3))
    p.box(-.46,.5,h*.62,.95,.13,.12,0x2354050);p.box(.46,.5,h*.5,.95,.13,.12,0x2354050)
    for(let j=0;j<9;j++)p.box(-.9+j*.22,-1.32,.12,.16,.12,.12,j%3?rust:steel),p.box(-.9+j*.22,-1.385,.15,.1,.01,.045,neon[j%3])
    board(g,.02,-.27,h*.95,.5,.95,0xff3d8b,2)
    sign(g,p,-.58,-1.24,h*.36,h*.4,magenta,0xff3d8b);sign(g,p,.58,-1.2,h*.42,h*.45,cyan,0x4fd8f0)
    if(level>1)sign(g,p,.5,.5,h*.62,h*.4,amber,0xffa24a)
    if(level>1)board(g,-.62,-.86,h*.5,.42,.7,0x4fd8f0,5,Math.PI/2)
  }else if(id===2){ // Refinery halls, stacks and pipework.
    for(let j=0;j<3;j++){
      p.box(-.35,-.92+j*.78,.34,1.9,.68,.56,j%2?rust:steel)
      for(let k=0;k<4;k++)p.box(-1.05+k*.47,-.92+j*.78,.68,.2,.5,.12,k%2?pale:concrete)
      for(let k=0;k<7;k++)p.box(-1.17+k*.27,-1.265+j*.78,.36,.13,.012,.1,amber)
    }
    for(let i=0;i<level+1;i++){
      const y=-1+i*.62,t=1.25+level*.35-i*.14
      p.cone(1.12,y,.06,t,.15,.095,concrete,14)
      for(let k=1;k<4;k++){const w=.165-.0137*k;p.cone(1.12,y,t*k/4,t*k/4+.03,w,w,k===3?red:steel,14)}
    }
    for(let i=0;i<3;i++){p.tube(.05+i*.42,1.24,.26,.19,.4,pale,'z',18);p.cone(.05+i*.42,1.24,.46,.54,.19,.03,concrete,18)}
    for(let k=0;k<3;k++)pipe(p,[.6,-1+k*.1,.78+k*.09],[.6,1.3,.78+k*.09],.045,k%2?brass:pale)
    for(let k=0;k<4;k++){pipe(p,[.6,-.9+k*.7,.06],[.6,-.9+k*.7,.98],.04,steel);pipe(p,[.6,-.9+k*.7,.8],[1.1,-.9+k*.7,.8],.05,brass)}
    glow(g,[1.12,-1,1.35+level*.35],0xff8a3a,.7,.7,.6)
  }else if(id===3){ // Glazed biodomes over a public garden.
    const domes=[[-.55,.5,.88],[.86,.74,.52],[.7,-.66,.7],[-.86,-.88,.46]].slice(0,level+1)
    const garden=forest(90),o=new G.Pose(),r=seeded(level*31+5);let n=0
    for(const [x,y,s] of domes){
      p.cone(x,y,.06,.2,s*1.07,s*1.02,concrete,28);
      p.tube(x,y,.21,s*.98,.02,0x2c3f26,'z',28)
      for(let i=0;i<8;i++)for(let k=0;k<6;k++){
        const a=tau*i/8,t=k*Math.PI/12,u=(k+1)*Math.PI/12,q=t=>[x+s*Math.cos(t)*Math.cos(a),y+s*Math.cos(t)*Math.sin(a),.2+s*.82*Math.sin(t)]
        p.strut(q(t),q(u),.022,pale)
      }
      const shell=new G.Body(G.ball(s,28,12,0,tau,0,Math.PI/2),glass)
      shell.rotation.x=Math.PI/2;shell.scaling.y=.82;shell.position.set(x,y,.2);shell.alphaIndex=4;g.add(shell)
      for(let i=0;i<20;i++){const a=r()*tau,d=Math.sqrt(r())*s*.8,z=(.25+r()*.4)*Math.min(1,s*1.5)*(1-d/s*.55);o.position.set(x+d*Math.cos(a),y+d*Math.sin(a),.2);o.scaling.set(z*.8,z*.8,z);o.angles(0,0,a);o.compose();garden.setMatrixAt(n++,o.matrix)}
    }
    garden.count=n;g.add(garden)
    tower(p,1.2,.05,h*.62,.42,9);tower(p,-1.2,-.15,h*.5,.4,12)
  }else if(id===4){ // Open launch pad with service gantry.
    p.cone(-.1,0,.06,.24,1.4,1.3,concrete,36)
    p.arc(1.08,.05,.24,.012,0,tau,amber,48);p.arc(.55,.03,.24,.012,0,tau,white,36)
    for(let i=0;i<16;i++){const a=tau*i/16;p.box(-.1+1.24*Math.cos(a),1.24*Math.sin(a),.255,.05,.05,.03,i%2?cyan:white)}
    for(let i=0;i<8+level*2;i++){const z=.1+i*.2;for(const k of [-1,1]){p.box(1.22+k*.11,1.12,z,.03,.03,.2,rust);p.strut([1.22-k*.11,1.12,z-.1],[1.22+k*.11,1.12,z+.1],.02,steel)}}
    p.box(.75,1.12,1.6+level*.4,1.2,.12,.1,rust);p.box(1.22,1.12,1.75+level*.4,.05,.05,.05,red)
    tower(p,-1.2,1.18,h*.72,.42,7);p.cone(-1.2,1.18,h*.72+.05,h*.72+.28,.17,.3,0x2354050,12)
    if(level>1)for(let i=0;i<level;i++)for(let k=0;k<3;k++)p.box(-1.25+i*.36,-1.3,.14+k*.16,.3,.14,.14,[rust,steel,brass][(i+k)%3])
  }else if(id===5){ // Network arcology.
    tower(p,0,.1,h*1.75,1.15,level*8+2)
    for(const [x,y,k,w] of [[-1.02,.92,.95,.58],[1.02,.94,.78,.6],[-1.04,-.84,.6,.6],[1.04,-.86,.86,.54]].slice(0,level+1))tower(p,x,y,h*k,w,Math.round(k*100))
    for(let j=0;j<3;j++){rotor.arc(.98,.05,h*1.38,.05,j*tau/3,j*tau/3+1.7,steel);rotor.arc(1.02,.02,h*1.38+.055,.015,j*tau/3+.1,j*tau/3+1.6,cyan)}
    board(g,0,-.52,h*.62,.72,1.35,0x4fd8f0,1);board(g,.62,.1,h*.8,.6,1.1,0xffa24a,4,Math.PI/2)
    sign(g,p,-.63,-.5,h*.7,h*.6,magenta,0xff3d8b)
    glow(g,[0,.1,h*1.75+.6],0x4fd8f0,1.1,1.1,.6)
  }else if(id===8){ // Terraced glasshouses and open beds under grow lamps.
    p.box(0,0,.09,2.9,2.9,.06,0x3b3a33)
    const crops=[0x5f7f34,0x86913a,0x4b7a3c,0xa08a3c],r=seeded(level*17+3)
    for(let i=0;i<7;i++)for(let j=0;j<9;j++){
      const x=-1.32+j*.19,y=-1.3+i*.21
      p.box(x,y,.13,.15,.13,.05+r()*.05,crops[(i+(level>1?j>>2:0))%4])
    }
    for(let i=0;i<2;i++)p.box(-.55,-1.41+i*1.5,.135,1.75,.03,.03,pale)
    for(let i=0;i<=level;i++){
      const y=.42+i*.42-(level-1)*.12,w=1.6
      p.box(-.52,y,.2,w,.34,.2,concrete)
      for(let k=0;k<6;k++)p.box(-1.2+k*.27,y,.33,.2,.26,.05,crops[k%3])
      for(let k=0;k<7;k++){const x=-.52-w/2+k*w/6;p.strut([x,y-.19,.3],[x,y,.56],.022,pale);p.strut([x,y+.19,.3],[x,y,.56],.022,pale)}
      p.box(-.52,y,.565,w,.025,.025,pale);p.box(-.52,y,.525,w*.94,.03,.012,magenta)
      const roof=new G.Body(G.block(w,.34,.24),glass);roof.position.set(-.52,y,.43);roof.alphaIndex=4;g.add(roof)
    }
    const top=.2+.24*(4+level*2) // Vertical farm: one lit growing floor per tray.
    for(let i=0;i<4+level*2;i++){const z=.2+i*.24
      p.box(.9,.55,z,.86,.86,.05,concrete);p.box(.9,.55,z+.06,.76,.76,.06,crops[i%3]);p.box(.9,.55,z+.2,.7,.7,.012,i%3?0x1ff8fd0:white)
    }
    for(const a of [-1,1])for(const b of [-1,1])p.box(.9+a*.42,.55+b*.42,top/2+.03,.045,.045,top,steel)
    p.box(.9,.55,top+.02,.92,.92,.06,steel);p.box(.9,.55,top+.3,.02,.02,.5,steel);p.box(.9,.55,top+.56,.04,.04,.04,red)
    for(let i=0;i<level;i++){p.tube(.55+i*.42,-.95,.38,.17,.6,pale,'z',16);p.cone(.55+i*.42,-.95,.68,.82,.17,.03,concrete,16)}
    glow(g,[.9,.55,top*.6],0xff8fd0,1.5,top*1.2,.35)
  }else if(id===6){ // Tether anchor. The cable leaves the top of the frame.
    const h=.95+level*.35
    p.cone(0,0,.06,.45,1.3,.8,concrete,8);p.cone(0,0,.45,h*1.3,.42,.2,steel,8)
    for(let i=0;i<4;i++){
      const a=tau*i/4+tau/8,c=Math.cos(a),s=Math.sin(a)
      p.strut([1.42*c,1.42*s,.06],[.34*c,.34*s,h*1.25],.15,concrete)
      p.strut([1.3*c,1.3*s,.2],[.36*c,.36*s,h*1.1],.03,cyan)
      p.box(1.36*c,1.36*s,.2,.42,.42,.36,steel)
    }
    for(let i=0;i<level+1;i++)p.arc(.62-.07*i,.13,.95+i*h*.28,.09,0,tau,i%2?pale:0x2354050,24)
    p.tube(0,0,h*1.3+9,.022,18,pale,'z',6);p.box(0,0,h*1.62,.2,.2,.32,0x2354050);p.box(0,0,h*2.3,.2,.2,.32,0x2354050)
    glow(g,[0,0,h*1.32],0x4fd8f0,.9,.9,.7)
  }else if(id===9){ // Flak turret: armoured drum, radar mast and a tracking gun head.
    p.cone(0,0,.06,.42,1.35,1.1,concrete,8);p.cone(0,0,.42,.95+level*.12,.78,.62,steel,16)
    for(let i=0;i<8;i++){const a=tau*i/8;p.box(1.16*Math.cos(a),1.16*Math.sin(a),.34,.26,.42,.4,i%2?0x5b6152:concrete,a);p.box(1.05*Math.cos(a),1.05*Math.sin(a),.56,.06,.2,.03,amber,a)}
    p.tube(-1.05,1.05,.95,.035,1.8,steel,'z',6);p.cone(-1.05,1.05,1.75,1.9,.06,.3,pale,14);p.box(-1.05,1.05,2,.05,.05,.05,red)
    const z=1.25+level*.14
    rotor.cone(0,0,z-.24,z-.08,.62,.66,dark,16);rotor.box(-.08,0,z+.16,1,.82,.46,0x5b6152);rotor.box(-.5,0,z+.2,.3,.56,.34,steel);rotor.box(.1,0,z+.42,.4,.3,.12,steel);rotor.box(.32,0,z+.42,.03,.22,.06,cyan)
    for(let i=0;i<=level;i++){const y=(i-level/2)*.24;rotor.tube(.95,y,z+.17,.055,1.3,dark,'x',10);rotor.tube(1.58,y,z+.17,.08,.16,steel,'x',10);rotor.box(1.67,y,z+.17,.015,.06,.06,cyan)}
    glow(g,[0,0,z+.4],0x4fd8f0,.8,.8,.35)
  }else{ // Buried vaults. Only blast doors, berms and vents rise above ground.
    p.box(0,0,.12,2.7,2.5,.16,concrete)
    for(let i=0;i<=level;i++){
      const y=(i-level/2)*.66
      for(let j=0;j<7;j++){const a=Math.PI*(j+.5)/7;p.box(.05,y+.29*Math.cos(a),.2+.34*Math.sin(a),2.1,.15,.09,j%2?concrete:0x5b6152,0,0,a-Math.PI/2)}
      p.box(1.11,y,.34,.05,.4,.36,steel);p.box(1.14,y,.34,.03,.3,.27,rust);p.box(1.17,y,.56,.02,.32,.025,amber)
      for(let k=0;k<4;k++)p.box(1.3,y-.18+k*.12,.21,.06,.06,.02,k%2?dark:brass)
    }
    for(const a of [-1,1]){p.tube(-1.2,a*.92,.42,.12,.6,pale,'z',14);p.cone(-1.2,a*.92,.72,.82,.18,.1,steel,14)}
    p.tube(-1.2,0,.95,.03,1.6,steel,'z',6);p.cone(-1.2,0,1.5,1.62,.05,.26,pale,16);p.box(-1.2,0,1.78,.04,.04,.04,red)
  }
  const body=p.mesh(cityMaterial);castShadow(body);g.add(body)
  if(rotor.positions.length){const r=rotor.mesh(cityMaterial);g.add(r);g.metadata.rotor=r}
  return g
}
function construction(){
  const g=new G.Group(),p=new Parts(),arm=new Parts()
  for(let a of [-1,1])for(let b of [-1,1])p.box(a*.09,b*.09,1.66,.035,.035,3.32,brass)
  for(let i=0;i<13;i++){p.box(0,0,i*.25,.2,.2,.02,steel);p.strut([-.09,-.09,i*.25],[.09,-.09,i*.25+.25],.02,brass);p.strut([.09,.09,i*.25],[-.09,.09,i*.25+.25],.02,brass)}
  for(let i=0;i<8;i++){arm.box(-.6+i*.33,0,3.33,.33,.03,.03,brass);arm.strut([-.7+i*.33,0,3.33],[-.4+i*.33,0,3.47],.02,brass);arm.box(-.6+i*.33,0,3.47,.33,.03,.03,brass)}
  arm.box(-.72,0,3.28,.36,.26,.3,concrete);arm.box(.05,-.12,3.28,.2,.16,.24,0x2354050)
  arm.strut([0,0,3.85],[1.96,0,3.48],.018,pale);arm.box(1.58,0,3.2,.1,.1,.22,steel);arm.box(1.98,0,3.52,.04,.04,.04,red)
  const boom=arm.mesh(cityMaterial),beam=new Parts()
  beam.box(0,0,-.5,.014,.014,1,cyan)
  const weld=beam.mesh(cityMaterial),frame=p.mesh(cityMaterial)
  weld.position.set(1.58,0,2.9);castShadow(frame)
  const flash=glow(boom,[1.58,0,.1],0xa8e8ff,.9)
  boom.add(weld);g.add(frame,boom);g.position.set(-1.37,-1.22,0)
  g.metadata.work=(t,k)=>{
    boom.rotation.z=.73+.64*Math.sin(t*.9)
    flash.position.z=.16+2.37*k
    flash.surface.opacity=1+.6*Math.cos(39*t)*Math.sin(7*t)
    weld.scaling.z=2.9-flash.position.z
  }
  return g
}
const carPart=()=>{const p=new Parts();p.box(0,0,.06,.22,.1,.05,0x30353b);p.box(-.01,0,.1,.12,.085,.04,0x2232a30);p.box(.112,0,.06,.01,.08,.02,white);p.box(-.112,0,.06,.01,.08,.02,red);return p.mesh(cityMaterial)}
const flyPart=()=>{const p=new Parts();p.box(0,0,0,.26,.11,.05,0x3a4048);p.box(.02,0,.035,.14,.08,.035,0x2232a30);p.box(.133,0,0,.012,.09,.02,white);p.box(-.133,0,0,.012,.1,.025,red);p.box(0,0,-.03,.16,.06,.01,cyan);return p.mesh(cityMaterial)}
function instances(mesh,count){
  const batch=new G.Batch(mesh.shape,cityMaterial,count)
  mesh.dispose()
  batch.alwaysSelectAsActiveMesh=true;batch.count=0
  return batch
}
const plate=()=>{
  const p=new Parts(1.6)
  p.box(0,0,0,3.2,3.2,.1,concrete);p.box(0,0,.05,3.02,3.02,.03,0x4a4d50)
  for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)p.box(j,k,.066,.96,.96,.008,(j+k)&1?0x55585b:0x4e5154)
  for(const a of [-1,1])p.box(0,a*1.56,.075,2.8,.018,.02,cyan)
  return p.mesh(cityMaterial)
}
function rubble(seed){
  const p=new Parts(1)
  for(let i=0;i<16;i++){const a=hash(seed,i)*tau,r=hash(seed,i,2)*1.15,s=.16+hash(seed,i,4)*.34;p.box(r*Math.cos(a),r*Math.sin(a),s*.3,s,s*.8,s*.7,i%3?concrete:steel,a,hash(seed,i,6)*.8)}
  for(let i=0;i<4;i++){const a=hash(seed,i,8)*tau;p.strut([.3*Math.cos(a),.3*Math.sin(a),0],[.9*Math.cos(a+.4),.9*Math.sin(a+.4),.5+hash(seed,i,9)*.5],.07,steel)}
  return p.mesh(cityMaterial)
}
export function createBase(type,fleetModels,{model=district,harbor=null,edge=REACH}={}){
  const root=new G.Group(),lots=new Map(),fabric=new G.Group(),port=type==='port',EDGE=edge
  root.add(fabric)
  // A lit boundary shows how far the base can grow.
  const rim=new Parts(.4)
  const posts=Math.round(4*EDGE)
  for(let i=0;i<posts;i++){const a=tau*i/posts,x=EDGE*Math.cos(a),y=EDGE*Math.sin(a);rim.box(x,y,.06,.05,.05,.12,steel);rim.box(x,y,.13,.05,.05,.02,port?amber:cyan)}
  harbor?.rim(rim)
  root.add(rim.mesh(cityMaterial))
  // The landing craft marks a new base until its first building.
  const lander=new Parts(1)
  lander.tube(0,0,.016,1.3,.052,steel,'z',12)
  lander.tube(0,0,.043,1.17,.018,0x384653,'z',12)
  lander.arc(.91,.035,.057,.012,0,tau,white,32)
  for(let i=0;i<12;i++){
    const a=i*tau/12,c=Math.cos(a),s=Math.sin(a)
    lander.arc(1.225,.048,.048,.024,a-.2,a+.2,i%3?concrete:cyan,3)
    lander.box(1.06*c,1.06*s,.057,.12,.056,.012,i%3?brass:amber,a)
    if(i%3===0)lander.box(1.32*c,1.32*s,.09,.22,.47,.16,steel,a)
  }
  lander.cone(0,0,.32,.62,.42,.3,pale,10);lander.cone(0,0,.62,.8,.3,.12,concrete,10);lander.tube(0,0,.25,.24,.16,steel,'z',12)
  for(let i=0;i<4;i++){const a=tau*i/4+.78;lander.strut([.34*Math.cos(a),.34*Math.sin(a),.42],[.72*Math.cos(a),.72*Math.sin(a),.07],.05,steel);lander.tube(.72*Math.cos(a),.72*Math.sin(a),.07,.09,.03,concrete,'z',10)}
  for(let i=0;i<10;i++){const a=tau*i/10;lander.box(.4*Math.cos(a),.4*Math.sin(a),.47,.05,.05,.05,i%2?amber:cyan)}
  lander.tube(.1,.05,1.1,.012,.6,steel,'z',5);lander.box(.1,.05,1.4,.05,.05,.04,red)
  const beacon=lander.mesh(cityMaterial);castShadow(beacon);root.add(beacon)
  const outline=new Parts()
  for(let j=0;j<4;j++)for(let k of [-1,1]){
    const a=j*Math.PI/2,c=Math.cos(a),s=Math.sin(a)
    outline.box(s*1.7+c*k*1.35,-c*1.7+s*k*1.35,.11,.7,.045,.04,cyan,a)
  }
  const cursor=outline.mesh(cityMaterial);root.add(cursor)
  const trafficSeat=new G.Pose(),road=instances(carPart(),22),air=instances(flyPart(),14)
  // A plate has a 3 × 3 footprint inside a 20 × 20 grid. Instance the
  // tiles, remembering plot IDs for hits at the edges of buildings.
  const plotLimit=49,plates=instances(plate(),plotLimit),plotIDs=[],baseMatrix=new G.Matrix()
  root.add(road,air,plates)
  let plan='',cars=[],docks=[]
  // Finished buildings of one kind and level are the same model. Draw all
  // copies at once; signs and moving parts stay with their own lot.
  const copies=new Map();let roll=''
  const bodyOf=m=>m.children.find(c=>c.surface===cityMaterial&&c.children.length)
  function pool(buildings,jobs,down){
    const settled=buildings.filter(b=>b.level&&!down?.has(b.id)&&!jobs.some(j=>j.type==='build'&&j.target===b.id))
    const next=settled.map(b=>[b.id,b.kind,b.level,b.x,b.y].join()).join(';')
    if(next===roll)return
    roll=next
    const groups=new Map()
    for(const b of settled){const k=b.kind+'/'+b.level;groups.set(k,[...groups.get(k)??[],b])}
    for(const lot of lots.values()){const body=lot.model&&bodyOf(lot.model);if(body)body.visible=true}
    for(const [k,c] of copies)if(!(groups.get(k)?.length>1)){c.batch.dispose();copies.delete(k)}
    for(const [k,list] of groups){
      const body=list.length>1&&list.length<=plotLimit&&bodyOf(lots.get(list[0].id).model)
      if(!body)continue
      let c=copies.get(k)
      if(!c){
        const batch=new G.Batch(body.shape,cityMaterial,plotLimit)
        c={batch,shade:shadeBatch(batch),ids:[]};batch.thinInstanceEnablePicking=true;root.add(batch);copies.set(k,c)
      }
      c.ids=list.map(b=>b.id);c.batch.count=c.shade.count=list.length
      list.forEach((b,i)=>{c.batch.setMatrixAt(i,G.Matrix.TranslationToRef(b.x,b.y,0,baseMatrix));bodyOf(lots.get(b.id).model).visible=false})
      c.batch.instanceMatrix.needsUpdate=true
    }
  }
  function lay(buildings,gates,rise){
    const next=JSON.stringify([buildings.map(b=>[b.id,b.x,b.y]),gates,rise])
    if(next===plan)return
    plan=next
    buildings.forEach((b,i)=>{
      plotIDs[i]=b.id;plates.setMatrixAt(i,G.Matrix.TranslationToRef(b.x,b.y,0,baseMatrix))
    })
    plates.count=plotIDs.length=buildings.length
    plates.visible=buildings.length>0
    plates.instanceMatrix.needsUpdate=true;plates.thinInstanceEnablePicking=true
    fabric.clear()
    const net=streets(buildings,gates,EDGE),p=new Parts(.16)
    harbor?.support(p,buildings,net,gates)
    // Kerbs lie under the carriageway, so crossings join without seams.
    const strip=([a,b,c,d],w,z,h,color)=>p.box((a+c)/2,(b+d)/2,z,Math.abs(a-c)+w,Math.abs(b-d)+w,h,color)
    for(const e of net.edges)strip(e,.86,.004,.05,concrete)
    for(const e of net.edges)strip(e,.64,.014,.05,asphalt)
    net.edges.forEach(([a,b,c,d],i)=>{
      const flat=b===d,x=(a+c)/2,y=(b+d)/2
      p.box(x,y,.042,flat?.24:.02,flat?.02:.24,.006,0x8e8f88)
      if(i%2){const s=i%4>1?1:-1,u=flat?x:x+s*.4,v=flat?y+s*.4:y;p.box(u,v,.17,.022,.022,.3,steel);p.box(u-(flat?0:s*.05),v-(flat?s*.05:0),.32,.06,.06,.014,white)}
    })
    for(const [,,x,y] of gates){ // Railway halt, in line with its track.
      const a=Math.atan2(y,x);p.box(x*.985,y*.985,.12,1.5,.42,.1,concrete,a);p.box(x*.985,y*.985,.62,1.4,.5,.05,0x2354050,a)
      for(const k of [-1,1])p.box(x*.985+k*.55*Math.cos(a),y*.985+k*.55*Math.sin(a),.38,.05,.05,.46,steel)
      p.box(x*.985,y*.985,.585,1.3,.03,.02,amber,a)
    }
    const homes=port?[]:houses(buildings,net,EDGE,rise)
    if(harbor)for(const home of homes)harbor.slab(p,home.x,home.y)
    if(homes.length){
      const h=new Parts(.9);homes.forEach(o=>tower(h,o.x,o.y,o.h,o.w,o.seed,o.w*(.8+hash(o.x,o.y,5)*.4)))
      const m=h.mesh(cityMaterial);castShadow(m);fabric.add(m)
    }
    if(port&&buildings.length){ // Freight yards stand in for housing.
      const h=new Parts(.8)
      for(let x=-9;x<=9;x++)for(let y=-9;y<=9;y++){
        const k=x+','+y
        if(Math.hypot(x,y)>EDGE-1||net.cells.has(k)||net.solid.has(k)||hash(x,y)>.2||!buildings.some(b=>Math.hypot(b.x-x,b.y-y)<4.2))continue
        harbor?.slab(p,x,y)
        for(let i=0;i<4;i++)h.box(x+(i%2-.5)*.4,y,.13+(i>>1)*.17,.36,.17+hash(x,y,i)*.02,.16,[rust,steel,brass,0x3d5560][Math.floor(hash(x,y,i+3)*4)])
      }
      if(h.positions.length){const m=h.mesh(cityMaterial);castShadow(m);fabric.add(m)}
    }
    if(p.positions.length)fabric.add(p.mesh(cityMaterial))
    const far=Math.floor(EDGE),most=EDGE>REACH?380:260,trees=forest(most),o=new G.Pose();let n=0
    if(!port)for(let x=-far;x<=far;x++)for(let y=-far;y<=far;y++){
      const k=x+','+y
      if(Math.hypot(x,y)>EDGE-.5||harbor?.wet(x,y)||net.cells.has(k)||net.solid.has(k)||homes.some(h=>h.x===x&&h.y===y))continue
      const near=buildings.some(b=>Math.hypot(b.x-x,b.y-y)<3.6)
      for(let i=0;i<(near?2:1)&&n<most;i++)if(hash(x,y,i+7)<(near?.62:.2)){
        const s=.42+hash(x,y,i+9)*.36;o.position.set(x+(hash(x,y,i+11)-.5)*.5,y+(hash(x,y,i+13)-.5)*.5,0);o.scaling.set(s,s,s);o.angles(0,0,i+x);o.compose();trees.setMatrixAt(n++,o.matrix)
      }
    }
    trees.count=n
    if(n)fabric.add(trees,treeShadows(trees))
    // Traffic follows real street segments.
    cars=net.edges.filter((_,i)=>i%3===0).slice(0,22).map(([a,b,c,d],i)=>({a,b,c,d,phase:hash(a,b,i)}))
    road.count=cars.length;air.count=port?0:Math.min(14,buildings.length*2)
    for(let i=0;i<air.count;i++)cars.push({fly:i,phase:hash(i,3)*30})
  }
  function pick(ray){
    const hit=G.hitTest(ray,[...lots.values()].map(l=>l.group).concat(plates,[...copies.values()].map(c=>c.batch)))
    if(hit?.pickedMesh===plates)return plotIDs[hit.thinInstanceIndex]
    for(const c of copies.values())if(hit?.pickedMesh===c.batch)return c.ids[hit.thinInstanceIndex]
    for(let o=hit?.pickedMesh;o;o=o.parent)if(o.metadata.building)return o.metadata.building
    return 0
  }
  // down lists wrecked buildings, which only happens on a battleground.
  function update({buildings,jobs,gates,ships,now,aims,rise=0,moving=true},spot,t,down){
    lay(buildings,gates,rise)
    beacon.visible=!buildings.length
    cursor.visible=!!spot
    if(spot){cursor.position.set(spot.x,spot.y,.02*Math.sin(t*4)+.02)}
    for(const [id,lot] of lots)if(!buildings.some(b=>b.id===id)){lot.group.dispose();lots.delete(id)}
    for(const b of buildings){
      let lot=lots.get(b.id)
      if(lot&&lot.kind!==b.kind){lot.group.dispose();lot=null} // It became a landmark.
      if(!lot){
        lot={kind:b.kind,group:new G.Group()}
        lot.group.position.set(b.x,b.y,0);lot.group.metadata.building=b.id
        root.add(lot.group);lots.set(b.id,lot)
      }
      lot.group.position.set(b.x,b.y,0) // Buildings can be moved.
      const job=jobs.find(j=>j.type==='build'&&j.target===b.id),lv=b.level+Number(!!job)
      const k=job?G.clamp((now-job.start)/(job.end-job.start),0,1):1
      if(job&&!lot.crane){lot.crane=construction();lot.group.add(lot.crane)}
      if(job)lot.crane.metadata.work(t,k)
      else if(lot.crane){lot.crane.dispose();lot.crane=null}
      if(!lv)continue
      if(lot.level!==lv){
        if(lot.model){lot.model.dispose()}
        lot.model=model(b.kind,lv);lot.level=lv;lot.group.add(lot.model)
      }
      const m=lot.model
      if(down?.has(b.id)){m.visible=false;if(!lot.ruin){lot.ruin=rubble(b.id);lot.group.add(lot.ruin)}}
      m.position.z=-(1-k)*(b.level?.68:1.7)
      // Gun heads follow their target and otherwise sweep the sky slowly.
      if(m.metadata.rotor)m.metadata.rotor.rotation.z=b.kind===9?aims?.[b.id]??.7*Math.sin(t*.3+b.id):t*.5
    }
    pool(buildings,jobs,down)
    road.visible=moving&&road.count>0;air.visible=moving&&air.count>0
    if(moving){
      let ground=0
      for(const c of cars){
        if(c.fly!==undefined){
          const r=3+c.fly%4*1.7,s=c.fly%2?1:-1,a=s*t*.5/Math.sqrt(r)+c.phase
          trafficSeat.position.set(r*Math.cos(a),r*Math.sin(a),1.9+c.fly%5*.5);trafficSeat.angles(0,0,a+s*Math.PI/2)
          trafficSeat.compose();air.setMatrixAt(c.fly,trafficSeat.matrix)
        }else{
          const u=(t*.45+c.phase)%2,k=u<1?u:2-u,dx=c.c-c.a,dy=c.d-c.b,s=u<1?1:-1
          trafficSeat.position.set(c.a+dx*k+dy*s*.15,c.b+dy*k-dx*s*.15,.02);trafficSeat.angles(0,0,Math.atan2(dy*s,dx*s))
          trafficSeat.compose();road.setMatrixAt(ground++,trafficSeat.matrix)
        }
      }
      if(road.visible)road.instanceMatrix.needsUpdate=true
      if(air.visible)air.instanceMatrix.needsUpdate=true
    }
    // Idle ships follow an elliptical holding pattern above the port.
    const pads=buildings.filter(b=>b.kind===4&&b.level),building=jobs.filter(j=>j.type==='ship')
    const wanted=[...ships.map(k=>({k,p:1})),...building.map(j=>({k:j.target,p:Math.max(.03,(now-j.start)/(j.end-j.start))}))]
    while(docks.length>wanted.length)docks.pop().m.dispose()
    wanted.forEach(({k,p},i)=>{
      if(docks[i]?.k!==k){if(docks[i])docks[i].m.dispose();docks[i]={k,m:craft(fleetModels[k])};root.add(docks[i].m)}
      const m=docks[i].m,pad=p<1?pads[(ships.length+i)%pads.length]:i<pads.length?pads[i]:null
      if(pad){m.position.set(pad.x-.1,pad.y,.24+.38*Math.min(1,p));m.angles(0,0,0);m.scaling.set(.72*Math.max(.08,p),.72,.72)}
      else{
        const a=i*2.4+t*.147,c=Math.cos(a),s=Math.sin(a)
        m.position.set(7*c,6*s,2.6+i*.4+.14*Math.sin(a*2))
        m.angles(-.12,-.043*Math.cos(a*2),Math.atan2(6*c,-7*s))
        m.scaling.setAll(.4)
      }
    })
  }
  function dispose(){
    for(const dock of docks)dock.m.dispose()

    root.clear();lots.clear();copies.clear();docks=[];cars=[]
  }
  return {root,pick,update,dispose}
}
