import * as T from 'three'
import {Parts,polar,glow,line,ring,seeded,tau,ice,armor,gray,iron,dark,blue,yellow,cyan,amber,azure,white} from './machinery.js'

// The ring broke sixty years before the landing. A third of it is missing
// until the story closes it, so that stretch is built as a part of its own.
const GAP=[70,125],turnOf=i=>i*tau/156-Math.PI/2
export function elevator(){
 const system=new T.Group(),whole=new Parts(12),mended=new Parts(12),span=new T.Group();let p=whole
 const traffic=new T.Group(),rnd=seeded(163)
 system.rotation.order='ZXY'
 system.rotation.z=.418;system.rotation.x=-1.255
 const r=1.35
 function bar(a,d,z,w,b,h,m){p.box(...polar(r+d,a,z),b,w,h,m,a)}
 for(const [part,into,from,to] of [[whole,system,turnOf(GAP[1]),turnOf(GAP[0])+tau],[mended,span,turnOf(GAP[0]),turnOf(GAP[1])]]){
  part.arc(r,.086,-.021,.045,from,to,dark,200)
  for(let j of [-1,1]){
    part.arc(r+j*.048,.004,-.012,.006,from,to,cyan,150)
    part.arc(r+j*.063,.008,-.023,.019,from,to,gray,150)
    ring(into,r+j*.092,.019,0x57daff,.71,from,to)
    ring(into,r+j*.113,.019,0x3989ff,.52,from,to)
  }
 }
 // Torn ends: bent girders and loose plates drifting off the break.
 const torn=new Parts(12)
 for(const [i,s] of [[GAP[0],1],[GAP[1],-1]])for(let k=0;k<16;k++){const a=turnOf(i)+s*(.005+.16*rnd()*rnd()),l=.02+.05*rnd();torn.box(...polar(r+(rnd()-.5)*.12,a,(rnd()-.5)*.07),l,.006+.02*rnd(),.006,k%4?gray:amber,a+rnd()*2,rnd()*2)}
 const scrap=torn.mesh();system.add(scrap)
 halo(span,r,.012,0xffd27a,.9,0,tau);halo(span,r,.09,0xffb347,.22,0,tau)
 for(let i=0;i<156;i++){
   const a=turnOf(i),missing=i>=GAP[0]&&i<GAP[1];p=missing?mended:whole
   bar(a,0,.022,.049,.084,.009,i%3?gray:armor)
   bar(a,.047,.015,.048,.007,.019,i%6?armor:blue)
   bar(a,.052,-.018,.037,.006,.012,iron)
   bar(a,.052,.009,.036,.003,.005,i%5?white:amber)
   bar(a,.019,.03,.037,.009,.005,i%3?dark:blue)
   if(i%3===0)bar(a,-.004,.037,.034,.047,.013,ice)
   if(i%6===0){
      for(let j of [-1,1]){
       bar(a,.024*j,0,.018,.114,.066,iron)
       bar(a,.076*j,.014,.036,.027,.034,armor)
       bar(a,.091*j,.018,.026,.004,.007,i%12?amber:cyan)
      }
      bar(a,-.018,.05,.044,.032,.06,gray)
      bar(a,-.018,.073,.036,.033,.005,cyan)
   }
   if(i%13===0){
    for(let j=0;j<13;j++){
       const h=.04+.16*rnd()**3
       let t=a+(.5-rnd())*.048,d=(rnd()-.5)*.062
       bar(t,d,.03+h*.5,.008,.009,h,j%2?armor:gray)
       bar(t,d,.031+h,.008,.009,.005,amber)
    }
    glow(missing?span:system,polar(r+.05,a,.048),0x259aff,.23,.23,1.6)
   }
 }
 system.add(whole.mesh(),span,traffic);span.add(mended.mesh())
 for(let i=0;i<11;i++){
   const a=tau*i/11
   const h=glow(traffic,polar(r+.113,a,.02),0x62eaff,.095,.095,2)
   line(traffic,[polar(r+.113,a-.047,.02),[h.position.x,h.position.y,h.position.z]],0x74efff)
 }
 return {system,traffic,close(done){span.visible=traffic.visible=done;scrap.visible=!done}}
}

function halo(parent,r,w,color,opacity,from,to){
 const m=new T.Mesh(new T.RingGeometry(r-w/2,r+w/2,200,1,from,to-from),new T.MeshBasicMaterial({color,transparent:true,opacity,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}))
 parent.add(m);return m
}
export function shipyard(model){
 const root=new T.Group(),p=new Parts(1.68),rnd=seeded(5674),shuttle=model.clone()
 root.scale.setScalar(.111)
 root.position.set(0,-1.35,.077)
 root.add(shuttle)
 shuttle.position.z=.48
 p.box(0,0,-.13,3.71,1.79,.23,dark)
 p.box(0,0,-.277,3.08,1.18,.18,iron)
 for(let j=-14;j<=14;j++){
  p.box(j*.125,0,0,.117,1.59,.035,j%2?iron:gray)
  p.box(j*.125,0,.021,.093,.55,.021,dark)
  p.box(j*.125,0,.036,.015,.41,.008,j%3?azure:white)
 }
 for(let side of [-1,1]){
   const bar=(x,y,z,w,b,h,c)=>p.box(x,y*side,z,w,b,h,c)
   for(let i=0;i<6;i++)bar(0,.535+i*.038,.023,3.67,.022,.026,i%2?gray:dark)
   for(let y of [.405,.7,.86]){
    bar(0,y,.045,3.67,.026,.029,iron)
    bar(0,y,.066,3.67,.008,.01,y===.7?amber:cyan)
   }
   for(let j=-8;j<=8;j++){
     let x=j*.213
     bar(x,.85,.002,.197,.31,.158,gray)
     bar(x,1.021,-.006,.182,.052,.194,iron)
     bar(x,1.053,-.009,.162,.026,.061,dark)
     bar(x,1.07,-.006,.114,.008,.018,j%4?white:amber)
     bar(x,.934,.088,.17,.127,.052,j%4?armor:yellow)
     for(let k=0;k<5;k++)bar(x+k*.029-.06,.843,.116,.017,.081,.016,j%3?iron:yellow)
     for(let k=0;k<6;k++)bar(x+(rnd()-.5)*.17,.98+rnd()*.073,.104,.022,.04,.018+rnd()*.065,k%3?iron:gray)
     bar(x,.42,.075,.15,.039,.024,amber)
   }
   for(let j of [-1,0,1]){
     const x=1.52*j
     bar(x,.9,.26,.225,.283,.33,dark)
     bar(x,.9,.43,.242,.286,.064,armor)
     for(let k of [-1,1]){
       bar(x+k*.083,.9,.324,.038,.31,.31,gray)
       bar(x+k*.083,1.061,.34,.011,.005,.221,cyan)
     }
     bar(x,.9,.5,.14,.197,.108,iron)
     bar(x,.9,.557,.136,.192,.012,j?amber:white)
     if(side===1){
       bar(x,1,.86,.14,.13,.85,iron)
       bar(x,.924,.863,.065,.019,.56,cyan)
       bar(x,.915,1.26,.242,.53,.112,armor)
       bar(x,.918,1.328,.17,.42,.023,yellow)
       bar(x,.91,1.52,.022,.026,.38,gray)
       bar(x,.91,1.723,.029,.027,.029,amber)
       glow(root,[x,.91,1.73],0xff7111,.28)
       p.strut([x,1,.7],[x,.47,1.22],.055,gray)
       bar(x,.48,1.26,.124,.34,.094,dark)
       bar(x,.329,1.171,.076,.055,.139,iron)
       bar(x,.329,1.093,.062,.053,.026,cyan)
     }
   }
 }
 // A segmented orbital gantry, with the front left open to show the hull.
 const rail=new Parts(1.1)
 for(let j=0;j<32;j++){
   const a=j*tau/32
   rail.arc(.963,.064,-.06,.12,a+.012,a+.18,j%4?gray:ice)
   rail.arc(.91,.012,-.066,.13,a+.016,a+.177,j%8?cyan:amber)
   rail.arc(1.013,.024,-.03,.06,a,a+.19,iron)
   if(j%4===0)rail.arc(1.05,.057,-.078,.156,a,a+.114,yellow)
 }
 const gantry=rail.mesh()
 gantry.rotation.y=Math.PI/2;gantry.position.set(-1.336,0,.38)
 root.add(gantry,p.mesh())
 const laser=new T.Group();root.add(laser)
 const effect=new Parts()
 for(let d of [-1,1]){
   const target=[0,d*.107,.636]
   effect.strut([.02,d*.706,.101],target,.012,white)
   effect.strut([.34,d*.702,.101],target,.005,azure)
   glow(laser,target,0x00afff,.67,.67,1.85)
   glow(laser,target,0x7affff,1,.021)
 }
 laser.add(effect.mesh())
 const particles=[]
 for(let j=0;j<90;j++) particles.push((rnd()-.45)*.23,(j%2?1:-1)*(.07+rnd()*.19),.636+rnd()**2*.22)
 const sparks=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(particles,3)),new T.PointsMaterial({color:0xffcc77,size:.014,transparent:true,opacity:.94,depthWrite:false,blending:T.AdditiveBlending}))
 laser.add(sparks)
 laser.position.x=.11
 glow(root,[-1.34,0,.59],0x008aff,1.21,1.42)
 for(let x of [-1.55,0,1.55])glow(root,[x,-1.09,.12],0xff7514,.69,.3,.96)
 return {root,laser,sparks}
}
