import * as T from 'three'
import {Parts, seeded, glow, cyan, azure, white, amber, yellow, blue, armor, iron, dark, gray, ice, tau} from '../machinery.js'
import {sites} from './colony.js'

// Machinery uses Z up. District coordinates are mapped to the camera's XZ plane.
function tower(p,x,y,h,w,c=cyan){
  p.box(x,y,h/2,w,w,h,iron)
  for(let a of [-1,1])for(let b of [-1,1])p.box(x+a*w*.49,y+b*w*.49,h/2,.055,.055,h,armor)
  for(let i=.13;i<h-.06;i+=.145){
    p.box(x,y,i,w+.02,w+.02,.042,i%1>.7?gray:c)
    p.box(x,y,i+.044,w+.05,w+.05,.048,gray)
  }
  p.box(x,y,h,w+.085,w+.085,.12,ice)
  p.box(x,y,h+.12,w*.62,w*.62,.15,gray)
  p.box(x,y,h+.203,w*.5,w*.5,.025,c)
}
function district(id,level,model){
  const g=new T.Group(),p=new Parts(.9),rotor=new Parts()
  const h=1+level*.53
  for(let a of [-1,1]){
    p.box(0,a*1.42,.08,2.92,.12,.14,armor)
    p.box(0,a*1.42,.16,2.74,.055,.04,cyan)
    for(let j=0;j<5;j++)p.box(j*.49-1,a*1.29,.095,.38,.12,.14,gray)
  }
  if(id===0){
    for(let a of [-1,1])for(let b of [-1,1]){
      p.box(a*.94,b*.82,.31,.77,.79,.46,iron)
      for(let j=0;j<6;j++)p.box(a*.94-.31+j*.126,b*.82,.57,.105,.76,.07,j%2?blue:azure)
    }
    for(let i=0;i<level+2;i++){
      p.tube(0,0,.25+i*.35,.52,.29,armor,'z',16)
      p.tube(0,0,.42+i*.35,.47,.07,cyan,'z',16)
    }
    for(let j=0;j<6;j++){
      const a=tau*j/6
      rotor.arc(.82,.083,h-.16,.12,a,a+.92,white)
      rotor.arc(.82,.1,h-.26,.08,a,a+.92,blue)
      rotor.arc(.69,.14,h+.15,.09,a,a+.6,cyan)
    }
    p.tube(0,0,h*.56,.22,h*1.12,azure,'z')
    glow(g,[0,0,h*1.12],0x24daff,2.7)
  }else if(id===1||id===5){
    for(let a of [-1,1])for(let b of [-1,1])tower(p,a*.88,b*.86,h*(.72+.17*a+.08*b),.67,b>0?cyan:amber)
    tower(p,0,0,h*(id===5?1.8:1.24),.86)
    if(id===5)for(let j=0;j<3;j++)rotor.arc(1,.04,h*1.62,.06,j*2.094,j*2.094+1.68,cyan)
  }else if(id===2){
    p.box(0,0,.47,2.5,2,.85,armor)
    for(let j=0;j<9;j++)p.box(j*.26-1,0,.95,.17,1.97,.13,gray)
    for(let a of [-1,1]){
      p.tube(a*.9,.57,h/2,.28,h,iron,'z')
      for(let j=0;j<5;j++)p.tube(a*.9,.57,h-j*.14,.3,.057,j%2?amber:yellow,'z')
    }
    rotor.box(0,0,1.23,.3,1.52,.12,yellow)
  }else if(id===3){
    for(let a of [-1,1])for(let b of [-1,1]){
      const x=a*.68,y=b*.68
      p.tube(x,y,.18,.65,.25,gray,'z',20)
      p.tube(x,y,.33,.62,.06,cyan,'z',20)
      for(let j=0;j<6;j++)p.tube(x,y,.41+j*.105,.61*Math.sqrt(1-(j/6)**2),.109,j%2?0x26cc94:0x178784,'z',18)
    }
    tower(p,0,0,h*.77,.38,cyan)
  }else if(id===4){
    p.tube(0,0,.17,1.41,.22,gray,'z',32)
    p.arc(1.24,.038,.29,.025,0,tau,amber,64)
    const vessel=model.clone()
    vessel.position.z=.67;vessel.scale.setScalar(.84)
    g.add(vessel)
    for(let a of [-1,1])tower(p,a*1.23,1,h*.68,.23,amber)
  }else{
    tower(p,0,0,h*1.55,.84)
    for(let a of [-1,1])for(let b of [-1,1])p.strut([a,b,.1],[a*.3,b*.3,h],.2,armor)
    p.tube(0,0,h*2,.028,h*2,white,'z')
    for(let j=0;j<3;j++)rotor.arc(.73,.13,h*1.4+j*.22,.07,0,tau,azure,32)
  }
  for(let j=1;j<level;j++)for(let a of [-1,1])tower(p,a*1.31,j===1?-.95:0,h*.69,.26,amber)
  g.add(p.mesh())
  if(rotor.positions.length){const r=rotor.mesh();g.add(r);g.userData.rotor=r}
  return g
}
function construction(){
  const g=new T.Group(),p=new Parts(),arm=new Parts()
  for(let a of [-1,1])for(let b of [-1,1])p.box(a*.1,b*.1,1.66,.05,.05,3.32,yellow)
  for(let i=0;i<13;i++){
    p.box(0,0,i*.25,.24,.24,.035,iron)
    p.strut([-.1,-.1,i*.25],[.1,-.1,i*.25+.25],.03,amber)
  }
  arm.box(.61,0,3.33,2.72,.16,.14,yellow)
  arm.box(-.56,0,3.33,.53,.39,.41,gray)
  arm.strut([0,0,3.85],[1.96,0,3.41],.03,white)
  arm.box(0,0,3.61,.06,.06,.52,iron)
  arm.box(1.58,0,2.99,.15,.15,.63,gray)
  const boom=arm.mesh(),beam=new Parts()
  beam.box(0,0,-.5,.027,.027,1,cyan)
  const weld=beam.mesh()
  weld.position.set(1.58,0,2.7)
  const flash=glow(boom,[1.58,0,.1],0x57efff,1.55)
  boom.add(weld);g.add(p.mesh(),boom)
  g.position.set(-1.37,-1.22,0)
  g.userData.work=(t,k)=>{
    boom.rotation.z=.73+.64*Math.sin(t*1.64)
    flash.position.z=.16+2.37*k
    flash.material.opacity=1.4+.55*Math.cos(39*t)
    weld.scale.z=2.7-flash.position.z
  }
  return g
}
export function createCity(model){
 const scene=new T.Scene(),root=new T.Group()
 root.rotation.x=-Math.PI/2
 scene.add(root)
 scene.background=new T.Color(0x071633)
 const land=new Parts(.16),rnd=seeded(42)
 land.box(0,0,-.32,95,95,.54,0x724c44)
 for(let i=0;i<970;i++){
   const a=rnd()*tau,r=8+rnd()*28,h=(r-7)*rnd()*.46
   land.box(r*Math.cos(a),r*Math.sin(a),-.12,.3+h,.4+h,h*1.3,i%3?0x89574b:0x514558,a,.26,.32)
 }
 for(let i=-6;i<=6;i+=4){
   for(let a of [0,Math.PI/2]){
     const x=a?i:0,y=a?0:i
     land.box(x,y,-.024,15,.58,.06,dark,a)
     for(let j=-7;j<=7;j++)land.box(x+(a?0:j),y+(a?j:0),.011,.46,.031,.014,amber,a)
   }
 }
 root.add(land.mesh())
 const pads=sites.map(({x,z},id)=>{
   const base=new T.Group(),p=new Parts()
   base.position.set(x,-z,0);root.add(base)
   p.box(0,0,0,3.31,3.31,.11,iron)
   p.box(0,0,.06,3,3,.025,dark)
   for(let j=0;j<4;j++)p.arc(.94,.04,.08,.01,j*1.57,j*1.57+1.27,gray)
   for(let a of [-1,1])for(let b of [-1,1])p.box(1.51*a,1.51*b,.12,.13,.13,.14,amber)
   const pad=p.mesh(),crane=construction()
   pad.userData.site=id
   base.add(pad,crane)
   return {base,crane,models:[]}
 })
 const outline=new Parts()
 for(let j=0;j<4;j++){
   const a=j*Math.PI/2
   outline.box(Math.sin(a)*1.7,Math.cos(a)*1.7,.13,3.38,.046,.035,cyan,a)
 }
 const cursor=outline.mesh();root.add(cursor)
 const transport=new Parts()
 transport.box(0,0,.13,.46,.23,.16,ice)
 transport.box(.18,0,.18,.16,.24,.15,blue)
 transport.box(.26,0,.15,.04,.22,.055,white)
 const truck=transport.mesh(),van=truck.clone()
 const shuttle=model.clone()
 shuttle.scale.setScalar(.33)
 root.add(truck,van,shuttle)
 const trees=new Parts()
 for(let i=0;i<195;i++) {
   const a=rnd()*tau,r=6.65+rnd()*1.55
   trees.tube(r*Math.cos(a),r*Math.sin(a),.17,.17,.38+rnd()*.6,i%2?0x219174:0x38b885,'z',6)
 }
 const park=trees.mesh();root.add(park)
 const ground=new T.Plane(new T.Vector3(0,1,0),0),ray=new T.Raycaster()
 function pick(camera,e){
   ray.setFromCamera(new T.Vector2(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight),camera)
   const hit=ray.intersectObjects(pads.flatMap(p=>[p.base.children[0],...p.models.filter(m=>m?.visible)]))[0]
   if(hit){
     let o=hit.object
     while(o.parent!==root)o=o.parent
     return pads.findIndex(p=>p.base===o)
   }
   return ray.ray.intersectPlane(ground,new T.Vector3())
 }
 function update(state,id,t){
   cursor.position.set(sites[id].x,-sites[id].z,0)
   park.visible=state.levels[3]>0
   const travel=t*1.6%16
   truck.position.set(travel<8?travel-4:12-travel,-2,0)
   truck.rotation.z=travel<8?0:Math.PI
   van.visible=!!state.levels[1]
   van.position.set(-2,5.5-t*2.1%11,.03)
   van.rotation.z=-Math.PI/2
   shuttle.visible=!!state.levels[4]
   shuttle.position.set(6*Math.cos(t*.53),5*Math.sin(t*.53),3.4+.85*Math.sin(t))
   shuttle.rotation.z=t*.53+Math.PI/2
   pads.forEach(({base,models,crane},i)=>{
     const job=state.jobs.find(j=>j.id===i),lv=state.levels[i]+Number(!!job)
     const k=job?T.MathUtils.clamp((state.last-job.start)/(job.end-job.start),0,1):1
     crane.visible=!!job
     if(job)crane.userData.work(t,k)
     if(!lv)return
     if(!models[lv]){
       models[lv]=district(i,lv,model)
       base.add(models[lv])
     }
     models.forEach((m,n)=>m.visible=n===lv)
     const m=models[lv]
     m.position.z=-(1-k)*(state.levels[i]?.68:1.7)
     if(m.userData.rotor)m.userData.rotor.rotation.z=t*1.3
   })
 }
 return {scene,pick,update}
}
