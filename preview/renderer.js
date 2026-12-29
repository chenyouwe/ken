import {createCity} from './game/city.js'
import {battlefield} from './game/battlefield.js'
import {sites} from './game/colony.js'
import * as T from 'three'
import {createInspection} from './inspection.js'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {cosmos,deepField} from './cosmos.js'
import {displayShip} from './craft.js'
import {elevator,shipyard} from './orbital.js'

export function createView(canvas,onView,{createShip,createBackdrop}){
 let renderer
 try{
   renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
 }catch(error){
   document.getElementById('unavailable').hidden=false
   document.getElementById('hud').hidden=true
   canvas.hidden=true
   throw error
 }
 const gl=renderer.getContext()
 let pending=null
 canvas.addEventListener('webglcontextrestored',()=>{pending=null;dirty=true})
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(38,1,.008,85)
 const controls=new OrbitControls(camera,canvas)
 const {globe,starfield,time,growth,spin}=cosmos(scene)
 const {system,traffic}=elevator()
 const model=createShip()
 const hero=createBackdrop(model)
 scene.add(hero)
 let title=false, savedPage=0,city,battle,mode=null,planet=null
 let tap,down
 canvas.addEventListener('pointerdown',e=>{down=e.isPrimary?[e.clientX,e.clientY]:null})
 canvas.addEventListener('pointerup',e=>{
   if(!down||!tap||title||inspection?.active||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return
   down=null
   if(mode?.type==='city'){
     const hit=city.pick(camera,e)
     if(typeof hit==='number')tap(hit)
     else if(hit)focusPoint(hit.x,hit.z,false)
   }else if(!mode&&page===0)tap()
 })
 function focusPoint(x,z,near){
   const delta=new T.Vector3(x,near?1.28:.6,z).sub(controls.target)
   camera.position.add(delta)
   controls.target.add(delta)
   if(near)camera.position.copy(controls.target).add(new T.Vector3(2,3.55,5.35).multiplyScalar(viewHeight/(half*2.28)))
   controls.update();dirty=true
 }
 function surface(data){
   mode=data;finishFlight()
   controls.enabled=!title&&mode?.type!=='battle'
   controls.maxPolarAngle=mode?1.49:Math.PI
   controls.minDistance=mode?1.2:.1
   controls.maxDistance=55
   if(!data){setView(0);return}
   const fighting=data.type==='battle'
   if(fighting)battle??=battlefield(model)
   else city??=createCity(model)
   controls.target.set(0,.6,0)
   const distance=viewHeight/half
   camera.position.copy(controls.target).add(fighting?new T.Vector3(0,5.1,2.6).multiplyScalar(Math.max(distance*.95,2.94)):
     new T.Vector3(2.05,4.3,5.04).multiplyScalar(Math.max(distance,3.02)))
   controls.update();dirty=true
 }

 const {root,laser,sparks}=shipyard(model)
 const {carrier,dial,ship,ghost}=displayShip(model)
 system.add(root);globe.add(system);scene.add(carrier);carrier.rotation.x=-Math.PI/2
 system.updateMatrixWorld(true)
 const dockCenter=root.localToWorld(new T.Vector3(0,0,.43))
 const station=system.localToWorld(new T.Vector3(.04,-1.35,.145))
 const lightNode=new T.Vector3(-.47,.39,.8).normalize()
 const behind=new T.Vector3(),screen=new T.Vector3(),target=new T.Vector3()
 const engine=new T.Vector3(), diff=new T.Vector3()
 let flight=null, inspection
 let page=0,low=false,wide=false,dirty=true,auto=true,half=1,viewWidth,viewHeight
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 controls.screenSpacePanning=true
 controls.addEventListener('start',()=>{
   auto=false
   // Hand off at the current pose when the player grabs the lens mid-flight.
   if(flight){target.copy(controls.target);flight=null;dirty=true}
 })
 controls.addEventListener('end',()=>auto=true)
 controls.addEventListener('change',()=>{dirty=true})
 function finishFlight(){
   if(!flight)return
   camera.position.copy(flight.end)
   controls.target.copy(target)
   flight=null
   dirty=true
 }
 function resize(){
   finishFlight()
   const w=innerWidth,h=innerHeight
   const was=half
   wide=w>h
   viewWidth=w;viewHeight=h
   const side=title?(wide?-w*.41:0):wide?Math.min(391,w*.45):0
   const vh=title?(wide?Math.min(h*.98,w*.64):Math.min(w*1.09,h*.53)):wide?h*.84:Math.min(w,h*.516)
   half= Math.min(vh,wide?w-side:w)*.5
   const cy=title?h*.49:wide?h*.526:h*.448
   camera.setViewOffset(w,h,side*.5, h*.5-cy,w,h)
   renderer.setPixelRatio(Math.min(devicePixelRatio,low?1:2,Math.sqrt((low?650000:1580000)/(w*h))))
   renderer.setSize(w,h)
   if(was!==1&&vh>0)camera.position.sub(controls.target).multiplyScalar(h/half*was/(resize.prev||h)).add(controls.target)
   resize.prev=h
   if(title){
     setView(0)
     hero.layout(camera,w,h)
   }
   controls.update()
   dirty=true
 }
 function setView(k){
   finishFlight()
   const previous=page, origin=camera.position.clone(), focus=controls.target.clone()
   page=k;auto=true
   const u=viewHeight/(2*half*Math.tan(camera.fov*Math.PI/360))
   const eye=camera.position
   carrier.visible=k===2;globe.visible=k!==2
   if(k===1){
      target.copy(dockCenter)
      const direction=new T.Vector3(.49,-.94,.88).normalize().applyQuaternion(system.quaternion)
      eye.copy(target).addScaledVector(direction,.259*u)
      controls.minDistance=.088;controls.maxDistance=5.8
   }else if(k===2){
      target.set(0,0,-.03)
      eye.set(-1.09,1.49,1.06).normalize().multiplyScalar(1.62*u)
      controls.minDistance=1.42;controls.maxDistance=16
   }else{
      target.set(0,0,0);eye.set(0,0,Math.hypot(1.265*u,1))
      controls.minDistance=1.43;controls.maxDistance=17
   }
   controls.target.copy(target)
   camera.lookAt(target);controls.update();dirty=true
   // Follow the same physical station in both views. Keep the lens outside
   // the planet. Skip the approach when coming from the far hemisphere.
   if(moving() && Math.min(previous,k)===0 && Math.max(previous,k)===1 &&
      origin.z>1.08 && origin.clone().normalize().dot(dockCenter)>.45){
     const end=eye.clone()
     const ratio=end.distanceTo(dockCenter)/origin.distanceTo(dockCenter)
     flight={origin,focus,end,ratio,start:performance.now()}
   }
 }
 function approach(now){
   if(!moving()||now-flight.start>=1320){finishFlight();return}
   const {origin,focus,end,ratio,start}=flight
   const t=Math.max(0,(now-start)/1320),u=t*t*(3-2*t)
   // Exponential dolly keeps angular speed smooth over the change of scale.
   const a=Math.abs(ratio-1)<.001?u:(Math.pow(ratio,u)-1)/(ratio-1)
   camera.position.lerpVectors(origin,end,a)
   controls.target.lerpVectors(focus,target,a)
 }
 function map(p,point,hideBack,below){
   if(!p)return
   screen.copy(point).project(camera)
   const x=(screen.x+1)*viewWidth/2, y=(1-screen.y)*viewHeight/2
   const bottom=wide?viewHeight-45:viewHeight-(viewHeight<690?173:viewHeight<=780?215:255)
   const hidden=!!flight||screen.z>1||screen.z<0||x<18||y<(wide?72:130)||x>viewWidth-18||y>bottom||
     (wide&&x>viewWidth-Math.min(428,viewWidth*.49)&&y>viewHeight-251)||
     (hideBack&&behind.copy(camera.position).sub(point).dot(point)<0)
   p.hidden=hidden
   if(hidden)return
   const left=x+(page===2?161:151)>viewWidth
   const edge=below?y+77:y-76
   const clipped=edge>bottom||edge<(wide?64:115)||
     (!below&&edge<(wide?174:Math.max(162,viewHeight*.247))&&(left?x-141:x+30)<145)||
     (wide&&x+150>viewWidth-Math.min(428,viewWidth*.49)&&edge>viewHeight-251)||
     (!wide&&x+150>viewWidth-48&&!left&&edge<viewHeight*.17+161)
   p.classList.toggle('left',left)
   p.classList.toggle('below',below)
   p.classList.toggle('pointOnly',clipped)
   p.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)'
 }
 const moving=()=>!motion.matches&&!low
 function paint(t){
   if(mode&&!title){
     const old=controls.target.clone()
     controls.target.clamp(new T.Vector3(-7,.15,-7),new T.Vector3(7,3.5,7))
     camera.position.add(controls.target).sub(old)
     controls.update()
     const clock=moving()?t:1
     if(mode.type==='battle')battle.update(mode,clock)
     else city.update(mode.state,mode.id,clock)
     renderer.render(mode.type==='battle'?battle.scene:city.scene,camera)
     dirty=false
     return
   }
   growth.value=title||!planet?1:Math.min(1,planet.levels.reduce((a,b)=>a+b,0)/9)
   system.visible=title||!planet||!!planet.levels[6]||page===1
   if(moving())spin.value=title?t*.09:planet?t*.035:0
   if(planet&&page===0&&!title){
     hero.visible=true
     const a=(moving()?t:0)*.51
     hero.position.set(1.25*Math.sin(a),.47*Math.sin(a)-.29,1.27*Math.cos(a))
     hero.scale.setScalar(.084)
     hero.rotation.z=.32
   }else if(!title)hero.visible=false
   if(flight)approach(t*1000)
   else controls.update()
   const radius=page===1?.285:page===2?.72:.58
   diff.copy(controls.target).sub(target)
   if(!flight&&diff.length()>radius){
     diff.setLength(diff.length()-radius);controls.target.sub(diff);camera.position.sub(diff)
   }
   if(page!==2&&camera.position.length()<1.06)camera.position.setLength(1.06)
   camera.lookAt(controls.target);camera.updateMatrixWorld()
   starfield.position.copy(camera.position)
   if(moving()){
     time.value=t
     laser.position.x=.16+.49*Math.sin(t*.73)
     sparks.rotation.x=.07*Math.sin(t*7)
     sparks.material.opacity=.66+.33*Math.sin(t*16)
     laser.children[0].material.opacity=1.7+.3*Math.sin(t*17)
     dial.rotation.z=t*.095
     ship.rotation.z=.08*Math.sin(t*.62)
     ship.position.z=.022*Math.sin(t*1.5)
     if(ghost.visible)ghost.material.uniforms.slice.value=1.24*Math.sin(t*1.6)
     traffic.rotation.z=t*.077
   }
   if(page===2 && ghost.visible)ship.localToWorld(engine.set(-1.185,-.378,.053))
   if(title)hero.animate(moving()?t:0)
   if(!title&&onView)onView({page,map,station,lightNode,engine,range:camera.position.distanceTo(controls.target)})
   renderer.render(scene,camera)
   if(renderer.capabilities.isWebGL2)pending=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
   dirty=false
 }
 let last=0
 function tick(now){
    requestAnimationFrame(tick)
    if(inspection?.active||document.hidden||gl.isContextLost())return
    if(!dirty&&!flight&&(!moving()||!auto||now-last<(page===0?80:40)))return
    // A slow GPU only needs the latest camera pose. Never queue frames
    // faster than it can finish the previous draw.
    if(pending){
      if(gl.clientWaitSync(pending,0,0)===gl.TIMEOUT_EXPIRED)return
      gl.deleteSync(pending);pending=null
    }
    last=now;paint(now/1000)
 }
 resize();setView(0)
 addEventListener('resize',resize)
 requestAnimationFrame(tick)
 setTimeout(deepField,50)
 return {
   surface,
   focus(id){const {x,z}=sites[id];focusPoint(x,z,true)},
   connect(state,fn){planet=state;tap=fn},
   refresh(){dirty=true},
   title(enabled){
     if(enabled===title)return
     if(enabled){savedPage=page;surface(null)}
     title=enabled
     hero.visible=enabled
     if(enabled)hero.rotation.z=0
     controls.enabled=!enabled
     resize()
     setView(enabled?0:savedPage)
     finishFlight()
   },
   setView,reset:()=>mode?surface(mode):setView(page),
   inspect(){
     if(page!==2)return
     controls.enabled=false
     document.getElementById('hud').hidden=true
     inspection??=createInspection(renderer,model,()=>{
       controls.enabled=true
       document.getElementById('hud').hidden=false
       document.getElementById('inspect').focus()
       dirty=true
     })
     inspection.show()
   },
   zoom(factor){finishFlight();camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);controls.update();dirty=true},
   economy(v){low=v;resize()},
   scan(v){ghost.visible=v;ship.children[0].visible=!v;dirty=true}
 }
}
