import * as G from './render/index.js'
import {engineEffects} from './craft.js'
import {symbols,crest,icon} from './glyphs.js'

const presets=[
  ['复位',[-1.09,-1.06,1.49]], ['舰首',[1,0,0]], ['侧面',[0,-1,0]],
  ['舰尾',[-1,0,0]], ['俯视',[0,0,1],[0,1,0]], ['舰底',[0,0,-1],[0,-1,0]]
]
const clamp=G.clamp

// Render the actual fleet mesh in isolation. Rotate the hull around its own
// origin instead of constraining a camera to two angles at the poles.
export function createInspection(renderer,model,onExit){
 const canvas=renderer.canvas
 const world=new G.Stage(),camera=new G.Lens(35,1,.05,20)
 camera.position.z=6
 const ship=model.duplicate(),hull=ship.children[0],geometry=hull.shape
 const engines=new G.Group()
 engineEffects(engines)
 const surface=hull.surface
 const backing=new G.Flat({color:0x022347,side:G.Both,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:2})
 const lines=new G.Body(geometry,new G.Flat({color:0x6ce7ff,wireframe:true}))
 lines.visible=false
 ship.add(engines,lines)
 world.add(ship)
 const panel=document.getElementById('inspection')
 const get=id=>panel.querySelector('#'+id)
 if(!document.getElementById('alloy'))document.body.insertAdjacentHTML('afterbegin',symbols)
 get('emblem').innerHTML=crest
 get('meshCount').textContent=(geometry.count/3).toLocaleString('en-US')
 get('leave').hidden=!onExit
 const pointers=new Map()
 const pan=new G.Vector2(),pivot=new G.Vector2()
 const turn=new G.Quaternion(),axis=new G.V3()
 const change=renderer.dirty
 renderer.dirty=()=>active?refresh():change?.()
 let zoom=1, unit=1, active=false,frame=0,spinning=false,last=0
 let extent=1,area=1,viewIndex=0
 const buttons=presets.map(([name],i)=>{
    const btn=document.createElement('button')
    btn.textContent=name
    btn.onclick=()=>preset(i)
    get('angles').append(btn)
    return btn
 })
 function selected(index){
   viewIndex=index
   buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
 }
 function preset(index){
    spin(false)
    const [,eye,up=[0,0,1]]=presets[index]
    G.sightRotation(ship.orientation,new G.V3(...eye),new G.V3(),new G.V3(...up)).conjugateInPlace()
    fit(index)
    selected(index)
    refresh()
 }
 // Project just the hull for the preset framing. The engine trails may
 // extend beyond the hull. Manual transforms never trigger re-framing.
 function fit(index){
    const vertices=geometry.attributes.position,p=new G.V3()
    let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity
    for(let i=0;i<vertices.count;i++){
       p.fromBufferAttribute(vertices,i).applyQuaternion(ship.orientation)
       const k=camera.position.z/(camera.position.z-p.z)
       l=Math.min(l,p.x*k);r=Math.max(r,p.x*k)
       b=Math.min(b,p.y*k);t=Math.max(t,p.y*k)
    }
    zoom=index===0?1:Math.min(3.5,.78*innerWidth/((r-l)*unit),.78*area/((t-b)*unit))
    pan.set(-(l+r)*.5,(b+t)*.5).scaleInPlace(unit*zoom)
 }
 function spin(v){
    spinning=v
    last=0
    get('spin').setAttribute('aria-pressed',String(v))
    get('spin').textContent=v?'暂停':'自动旋转'
    if(v){selected(-1);refresh()}
 }
 function wireframe(){
    lines.visible=!lines.visible
    hull.surface=lines.visible?backing:surface
    engines.visible=!lines.visible
    get('meshMode').setAttribute('aria-pressed',String(lines.visible))
    get('meshMode').innerHTML=icon(lines.visible?'cube':'scan')+(lines.visible?'实体':'线框')
    refresh()
 }
 function resize(){
    if(!active)return
    const top=get('viewHead').getBoundingClientRect().bottom
    const bottom=get('viewFoot').getBoundingClientRect().top
    area=Math.max(120,bottom-top)
    pivot.set(innerWidth/2,(top+bottom)/2)
    extent=Math.min(innerWidth,area*1.42)
    unit=Math.min(extent*.328,area*.389)
    if(viewIndex>=0)fit(viewIndex)
    refresh()
 }
 function refresh(){
    if(active&&!frame)frame=requestAnimationFrame(draw)
 }
 function draw(now){
    frame=0
    if(!active||document.hidden)return
    if(spinning){
       if(last&&now-last<32){refresh();return}
       if(last)ship.rotateZ(Math.min(now-last,100)*.00067)
       last=now
    }
    const w=innerWidth,h=innerHeight
    const scale=zoom*unit
    // At high zoom keep enough travel to center the prow and outboard engines.
    const extra=Math.max(0,zoom-1)*unit*1.35
    pan.x=clamp(pan.x,-w*.46-extra,w*.46+extra)
    pan.y=clamp(pan.y,-area*.47-extra,area*.47+extra)
    camera.zoom=2*camera.position.z*Math.tan(camera.degrees*Math.PI/360)*scale/h
    camera.offset(w,h,w*.5-pivot.x-pan.x,h*.5-pivot.y-pan.y)
    renderer.draw(world,camera)
    get('multiplier').textContent=zoom.toFixed(2)+'×'
    if(spinning)refresh()
 }
 function magnify(ratio,x=pivot.x,y=pivot.y){
    selected(-1)
    const next=clamp(zoom*ratio,.45,5)
    pan.x+=(x-pivot.x-pan.x)*(1-next/zoom)
    pan.y+=(y-pivot.y-pan.y)*(1-next/zoom)
    zoom=next
    refresh()
 }
 const point=e=>new G.Vector2(e.clientX,e.clientY)
 function begin(e){
    if(!active||pointers.size>=2)return
    spin(false)
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,point(e))
    canvas.classList.add('grabbing')
 }
 function move(e){
    if(!active||!pointers.has(e.pointerId))return
    const prev=pointers.get(e.pointerId),next=point(e),delta=next.clone().subtractInPlace(prev)
    if(pointers.size===2){
       const other=[...pointers.entries()].find(([key])=>key!==e.pointerId)[1]
       const a=prev.clone().subtractInPlace(other),b=next.clone().subtractInPlace(other)
       const center=G.Vector2.Lerp(other,prev,.5)
       if(a.length()>5&&b.length()>5){
          magnify(b.length()/a.length(),center.x,center.y)
          G.Quaternion.RotationAxisToRef(axis.set(0,0,1),Math.atan2(a.y,a.x)-Math.atan2(b.y,b.x),turn)
          turn.multiplyToRef(ship.orientation,ship.orientation).normalize()
          if(Math.abs(Math.atan2(a.y,a.x)-Math.atan2(b.y,b.x))>.001)selected(-1)
       }
       pan.addInPlace(delta.scaleInPlace(.5))
    }else if((e.buttons&6)||e.shiftKey){
       selected(-1)
       pan.addInPlace(delta)
    }else if(delta.lengthSquared()>0){
       G.Quaternion.RotationAxisToRef(axis.set(delta.y,delta.x,0).normalize(),delta.length()*Math.PI*1.32/extent,turn)
       turn.multiplyToRef(ship.orientation,ship.orientation).normalize()
       selected(-1)
    }
    pointers.set(e.pointerId,next)
    refresh()
 }
 function end(e){
    pointers.delete(e.pointerId)
    if(!pointers.size)canvas.classList.remove('grabbing')
 }
 function leave(){
    if(!active||!onExit)return
    spin(false);active=false
    pointers.clear();canvas.classList.remove('grabbing')
    panel.hidden=true
    document.body.classList.remove('inspecting')
    onExit()
 }
 function show(){
    active=true
    document.body.classList.add('inspecting')
    panel.hidden=false
    if(lines.visible)wireframe()
    viewIndex=-1;resize();preset(0)
 }
 canvas.addEventListener('pointerdown',begin)
 canvas.addEventListener('pointermove',move)
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,end)
 canvas.addEventListener('wheel',e=>{
   if(!active)return
   e.preventDefault()
   magnify(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-160,160)*.0017),e.clientX,e.clientY)
 },{passive:false})
 canvas.addEventListener('contextmenu',e=>{if(active)e.preventDefault()})
 canvas.addEventListener('dblclick',()=>{if(active)preset(0)})
 canvas.addEventListener('webglcontextrestored',refresh)
 addEventListener('resize',resize)
 document.addEventListener('visibilitychange',refresh)
 addEventListener('keydown',e=>{if(active&&e.key==='Escape')leave()})
 get('enlarge').innerHTML=icon('plus')
 get('reduce').innerHTML=icon('minus')
 get('enlarge').onclick=()=>magnify(1.25)
 get('reduce').onclick=()=>magnify(.8)
 get('spin').onclick=()=>spin(!spinning)
 get('meshMode').onclick=wireframe
 get('meshMode').innerHTML=icon('scan')+'线框'
 get('leave').onclick=leave
 return {show,get active(){return active}}
}
