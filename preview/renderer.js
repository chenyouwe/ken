import {createBase,district,craft} from './game/city.js'
import {EDGE} from './game/layout.js'
import {cityTiers} from './game/fusion.js'
import {overview,lights} from './game/overview.js'
import {createHarbor} from './game/harbor.js'
import {createSkyline} from './game/skyline.js'
import {frameBudget,frameMeter} from './game/frameBudget.js'
import {createAtlas} from './game/atlas.js'
import {createSpace} from './game/space.js'
import {createRaiders} from './game/raiders.js'
import {createBattleground} from './game/battleground.js'
import {createFleetStage} from './game/fleetStage.js'
import {monument} from './game/landmarks.js'
import {createFusing} from './game/fusing.js'
import {createRail,route} from './game/rails.js'
import {freighter,cruiser,carrier as mothership} from './game/vessels.js'
import {createPlanet,angle,TOWN} from './game/terrain.js'
import {createGround,orient} from './game/ground.js'
import {createRig} from './game/rig.js'
import {setLight,aimShadow,SUN,light} from './game/materials.js'
import * as G from './render/index.js'
import {createInspection} from './inspection.js'
import {cosmos,deepField} from './cosmos.js'
import {displayShip} from './craft.js'
import {elevator,shipyard} from './orbital.js'
import {lamp,glow} from './machinery.js'

export function createView(canvas,onView,{createShip,createBackdrop}){
 let renderer
 try{
   renderer=G.createDevice(canvas)
 }catch(error){
   document.getElementById('unavailable').hidden=false
   document.getElementById('hud').hidden=true
   canvas.hidden=true
   throw error
 }
 const gl=renderer.gl,budget=frameBudget(),meter=frameMeter()
 let pending=null
 canvas.addEventListener('webglcontextrestored',()=>{pending=null;meter.reset();budget.restart();dirty=true})
 const scene=new G.Stage(), camera=new G.Lens(38,1,.008,85)
 const controls=G.orbitControls(camera,canvas)
 const {planetMesh,globe,starfield,time,spin,surface:soil,uniforms,streaks,corona}=cosmos(scene)
 // Wait for the terrain shader, including the first cold start on a phone.
 // Controls remain usable while the GPU compiles the surface in parallel.
 const menu=document.getElementById('launch')
 if(menu){
   menu.classList.add('preparing')
   planetMesh.onAfterRenderObservable.addOnce(()=>menu.classList.remove('preparing'))
 }
 const {system,traffic,close:closeRing}=elevator()
 const model=createShip()
 const hero=createBackdrop(model)
 scene.add(hero)
 let title=false, savedPage=0,space,field,armada,raiders,attack=null,mode=null,planet=null,spot=null,lit=null,golden=null,framing=false,marker=null
 const fleetModels=[model,freighter(),cruiser(),mothership()],bases=new Map(),rails=new Map()
 let tap,world,ground,rig
 const exploring=()=>!!rig&&!title&&!mode&&page===0&&!inspection?.active&&!atlas?.active
 const span=(a,b)=>angle(a,b)/TOWN
 // One tap resolves to the most specific thing under the finger.
 function select(x,y){
   // Enemy craft are small and fast, so a near miss still counts.
   if(attack&&raiders?.root.visible){
     let best=null,near=44
     for(const f of raiders.live(attack.raid)){
       raiders.root.localToWorld(screen.set(...f.at)).ndc(camera)
       const d=Math.hypot((screen.x+1)*viewWidth/2-x,(1-screen.y)*viewHeight/2-y)
       if(screen.z<1&&d<near){near=d;best=f.id}
     }
     if(best)return tap({type:'foe',id:best})
   }
   const ray=rig.ray(x,y),close=rig.dist<.3
   if(close)for(const b of bases.values()){
     const id=b.view.root.visible&&b.view.pick(ray)
     if(id)return tap({type:'building',id})
   }
   const relic=rig.dist<.5&&G.hitTest(ray,ground.relics)
   const at=rig.pick(x,y)
   if(relic&&(!at||relic.distance<camera.position.distanceTo(at.clone().scaleInPlace(ground.radius(at)))+.01))
     return tap({type:'relic',id:relic.pickedMesh.metadata.relic})
   if(!at)return tap(null)
   const point=at.asArray()
   if(!close){
     // Cities are drawn larger from afar, so the nearest one wins the tap.
     let best=null,gap=Infinity
     for(const b of bases.values()){const d=angle(point,b.shown??b.town.at);if(d<Math.max(b.town.edge*TOWN*(b.swell??1),rig.dist*.035)&&d<gap){gap=d;best=b}}
     if(best)return tap({type:'base',id:best.id})
   }
   for(const b of bases.values()){
     if(close&&span(point,b.town.at)<b.town.edge+.3){
       if(!b.view.root.visible)return tap({type:'base',id:b.id})
       const v=at.scaleInPlace(ground.radius(at)).subtractInPlace(b.view.root.position).applyQuaternion(b.view.root.orientation.clone().invert()).scaleInPlace(1/TOWN)
       return tap({type:'lot',base:b.id,x:v.x,y:v.y})
     }
   }
   tap({type:'ground',at:point})
 }
 // Bring terraces, stations and tracks in line with the saved world.
  // A city that has grown is rebuilt once, with its tracks.
 const edgeOf=b=>b.type==='city'?cityTiers[b.tier??0].edge:EDGE
 function sync(){
   for(const b of planet.bases){
     const old=bases.get(b.id)
     if(!old||old.town.edge===edgeOf(b))continue
     // Raiders live inside the base they attack.
     if(raiders?.root.parent===old.view.root)globe.add(raiders.root)
     old.view.dispose();old.view.root.dispose();old.skyline.root.dispose();old.glow.dispose();bases.delete(b.id)
     for(const r of planet.rails)if((r.a===b.id||r.b===b.id)&&rails.has(r.id)){rails.get(r.id).dispose();rails.delete(r.id)}
   }
   for(const b of planet.bases)if(!bases.has(b.id)&&b.at){
     const edge=edgeOf(b),town=world.settle(b.at,b.zone,edge),harbor=createHarbor(world,town)
     const view=createBase(b.type,fleetModels,{model:monument,harbor,edge})
     orient(view.root,town.at,town.radius);view.root.scaling.setAll(TOWN);globe.add(view.root)
     // The space elevator reaches farther than any city tower. Its bounds
     // include the cable even if the launch pad is just below the screen.
     const port=b.type==='port',bounds=new G.Bounds(new G.V3(...town.at).scaleInPlace(town.radius+TOWN*(port?10:3)),TOWN*(port?16:edge+3.1))
     const skyline=createSkyline(port,harbor,edge)
     orient(skyline.root,town.at,town.radius);skyline.root.scaling.setAll(TOWN)
     skyline.root.visible=false;globe.add(skyline.root)
     const shine=glow(globe,[town.at[0],town.at[1],town.at[2]],port?0x8fdcff:0xffd08a,.1)
     shine.visible=false
     bases.set(b.id,{id:b.id,view,skyline,town,bounds,glow:shine,reach:bounds.radius,gates:[],fusing:createFusing(view.root)})
   }
   const towns=[...bases.values()].map(b=>b.town)
   const lines=planet.rails.map(r=>{
     const a=new G.V3(...bases.get(r.a).town.at),b=new G.V3(...bases.get(r.b).town.at)
     return [a.asArray(),b.asArray(),a.clone().cross(b).normalize().asArray()]
   })
   ground.settle(towns,lines)
   for(const r of planet.rails)if(!rails.has(r.id)){
     const track=createRail(route(bases.get(r.a).town.at,bases.get(r.b).town.at,ground.radius,[bases.get(r.a).town.edge,bases.get(r.b).town.edge]))
     globe.add(track.root);rails.set(r.id,track)
   }
   for(const b of bases.values())b.gates=planet.rails.filter(r=>r.a===b.id||r.b===b.id).map(r=>{
     const other=new G.V3(...bases.get(r.a===b.id?r.b:r.a).town.at).applyQuaternion(b.view.root.orientation.clone().invert()),l=Math.hypot(other.x,other.y),x=other.x/l*(b.town.edge-.2),y=other.y/l*(b.town.edge-.2)
     return [Math.round(x),Math.round(y),x,y]
   })
   dirty=true
 }
 const frustum=new G.Visibility()
 function drawWorld(t){
   let near=null,gap=.3
   frustum.setCamera(camera)
   const eye=rig.at.asArray()
   for(const b of bases.values()){b.away=angle(eye,b.town.at);if(b.away<gap){gap=b.away;near=b}}
   const all=[...bases.values()],tierOf=b=>planet.bases.find(x=>x.id===b.id)?.tier??0
   overview(all.map(b=>({at:b.town.at,edge:b.town.edge})),rig.dist,rig.home).forEach((o,i)=>{all[i].swell=o.swell;all[i].shown=o.at})
   for(const b of all){
     const d=b.away,level=tierOf(b)+1
     b.bounds.radius=b.reach*b.swell
     // Past the horizon the planet hides a base anyway.
     const visible=d<Math.min(1.5,Math.min(.25+rig.dist*1.4,Math.acos(1/(1+rig.dist))+.07*b.swell))&&frustum.intersectsSphere(b.bounds)
     b.fusing.update(performance.now()/1000)
     // At the same threshold used for tapping an entire base, batch all its
     // static silhouettes. Keep detailed lots during raids and fusion.
     // Only the city under the lens needs every window. Its neighbours near
     // the horizon keep their silhouettes, however many buildings they have.
     const far=(rig.dist>=.3||b!==near&&d>.085)&&attack?.base!==b.id&&!b.fusing.busy()
     b.view.root.visible=visible&&!far
     b.skyline.root.visible=visible&&far
     const shine=lights(level,rig.dist);b.glow.visible=visible&&far&&shine.power>.01
     if(b.glow.visible){
       const wide=b.town.edge*TOWN*b.swell*shine.wide
       b.glow.position.set(...b.shown).scaleInPlace(b.town.radius+.05);b.glow.scaling.set(wide,wide,1);b.glow.surface.opacity=shine.power
     }
     if(far){
       orient(b.skyline.root,b.shown,b.town.radius+.002*(b.swell-1));b.skyline.root.scaling.setAll(TOWN*b.swell);b.skyline.swell(b.swell)
     }
     if(!visible)continue
     const buildings=planet.buildings.filter(x=>x.base===b.id&&!b.fusing.hidden.has(x.id))
     const ships=planet.ships.filter(x=>x.base===b.id&&(x.kind!==1||!planet.jobs.some(j=>j.type==='freight'))).map(x=>x.kind)
     const rise=[0,.35,.9,1.4,1.8][level-1]
     if(far){
       b.skyline.update({rise,buildings,ships,gates:b.gates})
       continue
     }
     b.fusing.mark(!framing&&golden?.base===b.id?golden.spots:[],t)
     b.view.update({moving:rig.dist<(low?.084:.16),rise,buildings,ships,jobs:planet.jobs.filter(j=>j.base===b.id),
       gates:b.gates,now:planet.last,aims:attack?.base===b.id?attack.raid.aims:null},!framing&&spot?.base===b.id?spot:null,t)
   }
   if(attack&&bases.has(attack.base)){
     raiders??=createRaiders()
     const home=bases.get(attack.base).view.root
     if(raiders.root.parent!==home)home.add(raiders.root)
     raiders.root.visible=true;raiders.update(attack.raid,planet.buildings,t)
   }else if(raiders)raiders.root.visible=false
   for(const r of planet.rails){
     const job=planet.jobs.find(j=>j.type==='rail'&&j.target===r.id)
     rails.get(r.id)?.update(r.done,job?(planet.last-job.start)/(job.end-job.start):0,t)
   }
   // One daylight setting serves the whole view. Aim it at the closest base.
   const at=near?near.town.at:rig.at.asArray()
   if(!lit||angle(lit.at,at)>(near?1e-6:.04)){
     lit={at};setLight(at);if(near)aimShadow(near.view.root.orientation)
   }
   light.clock.value=t
 }
 // Photograph a real model for the build menu.
 const photos=new Map()
 function thumbnail(type,kind){
   const key=type+kind
   if(photos.has(key))return photos.get(key)
   const url=photograph(type,kind)
   photos.set(key,url)
   return url
 }
 async function photograph(type,kind){
   const w=184,h=132,stage=new G.Stage(),lens=new G.Lens(30,w/h,.001,1)
   const subject=type==='ship'?craft(fleetModels[kind]):type==='build'?monument(kind,1):districtGroup(type)
   subject.scaling.setAll(TOWN);stage.add(subject)
   const box=G.extents(subject)
   // The tether runs to orbit. Frame what stands on the ground.
   box.max.z=Math.min(box.max.z,TOWN*3.4)
   const middle=box.min.add(box.max).scaleInPlace(.5),size=Math.min(box.max.distanceTo(box.min),TOWN*6.4)
   lens.upVector.set(0,0,1);lens.position.copyFrom(middle).addInPlace(new G.V3(.62,-1,.72).normalize().scaleInPlace(size*1.62));lens.aim(middle);lens.getViewMatrix(true)
   await renderer.ready(stage)
   const keep=[light.lamp.value.clone(),light.up.value.clone()]
   light.up.value.set(0,0,1);light.lamp.value.set(-.5,-.55,.67).normalize()
   const pixels=renderer.photo(stage,lens,w,h)
   light.lamp.value.copyFrom(keep[0]);light.up.value.copyFrom(keep[1])
   const sheet=document.createElement('canvas');sheet.width=w;sheet.height=h
   const pen=sheet.getContext('2d'),image=pen.createImageData(w,h)
   for(let y=0;y<h;y++)image.data.set(pixels.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4)
   pen.putImageData(image,0,0)
   dirty=true
   return sheet.toDataURL()
 }
 // Base cards show a small, typical settlement.
 function districtGroup(type){
   const g=new G.Group()
   for(const [kind,x,y] of type==='city'?[[1,-1.8,0],[5,1.8,.4]]:[[4,-1.6,0],[6,1.9,.4]]){const d=district(kind,1);d.position.set(x,y,0);g.add(d)}
   return g
 }
 // Open space replaces the planet view while a flight lasts.
 function surface(data){
   if(mode?.voyage&&!data)space?.clear()
   if(mode?.siege&&!data)field.clear()
   if(mode?.fleet&&!data)armada.clear()
   mode=data;finishFlight();budget.restart();meter.reset()
   controls.enabled=!title&&!mode&&!rig
   if(!data){lit=null;setView(0);return}
   if(data.fleet){armada??=createFleetStage([createShip({compact:true}),...fleetModels.slice(1)]);armada.resize(viewWidth,viewHeight);armada.reset(data);dirty=true;return}
   if(data.siege){field??=createBattleground(fleetModels);field.resize(viewWidth,viewHeight);field.reset(data);dirty=true;return}
   space??=createSpace(model,renderer,createShip({compact:true}))
   space.reset(data);space.resize(viewWidth,viewHeight);dirty=true
 }

 const yard=shipyard(model),{root}=yard
 const {carrier,dial,ship,ghost}=displayShip(model)
 system.add(root);globe.add(system);scene.add(carrier);carrier.rotation.x=-Math.PI/2
 const dockCenter=root.localToWorld(new G.V3(0,0,.43))
 const station=system.localToWorld(new G.V3(.04,-1.35,.145))
 const lightNode=new G.V3(-.47,.39,.8).normalize()
 const behind=new G.V3(),screen=new G.V3(),target=new G.V3()
 const engine=new G.V3(), diff=new G.V3()
 let flight=null,inspection,atlas
 let page=0,low=false,wide=false,dirty=true,auto=true,half=1,viewWidth,viewHeight
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 renderer.dirty=()=>{dirty=true}
 controls.start=()=>{
   auto=false
   // Hand off at the current pose when the player grabs the lens mid-flight.
   if(flight){target.copyFrom(controls.target);flight=null;dirty=true}
 }
 controls.end=()=>auto=true
 controls.change=()=>{dirty=true}
 function finishFlight(){
   if(!flight)return
   camera.position.copyFrom(flight.end)
   controls.target.copyFrom(target)
   flight=null
   dirty=true
 }
 function composeFrame(w,h){
   if(framing&&!title)return camera.offset(w,h,0,0)
   const side=title?(wide?-w*.41:0):wide?Math.min(391,w*.45):0
   const cy=title?h*.49:wide?h*.526:h*.448
   camera.offset(w,h,side*.5,h*.5-cy)
 }
 function resize(){
   finishFlight();meter.reset();budget.restart()
   const w=innerWidth,h=innerHeight
   const was=half
   wide=w>h
   viewWidth=w;viewHeight=h
   space?.resize(w,h);field?.resize(w,h);armada?.resize(w,h)
   const side=title?(wide?-w*.41:0):wide?Math.min(391,w*.45):0
   const vh=title?(wide?Math.min(h*.98,w*.64):Math.min(w*1.09,h*.53)):wide?h*.84:Math.min(w,h*.516)
   half= Math.min(vh,wide?w-side:w)*.5
   composeFrame(w,h)
   const ratio=budget.ratio(w,h,devicePixelRatio)
   // Set the size and ratio together, avoiding two back-buffer allocations.
   renderer.resize(w,h,ratio)
   canvas.style.width=w+'px';canvas.style.height=h+'px'
   if(was!==1&&vh>0)camera.position.subtractInPlace(controls.target).scaleInPlace(h/half*was/(resize.prev||h)).addInPlace(controls.target)
   resize.prev=h
   if(title){
     setView(0)
     hero.layout(camera,w,h)
   }
   rig?.frame(h,Math.hypot(1.42*h/(2*half*Math.tan(camera.degrees*Math.PI/360)),1)-1)
   controls.update()
   dirty=true
 }
 // Orbit controls expect a fixed vertical and the original clipping plane.
 function lens(){
   camera.upVector.set(0,1,0);camera.minZ=.008;camera.projectLens()
 }
 function setView(k){
   finishFlight();lens()
   const previous=page, origin=camera.position.clone(), focus=controls.target.clone()
   page=k;auto=true
   controls.enabled=!title&&!(rig&&k===0)
   const u=viewHeight/(2*half*Math.tan(camera.degrees*Math.PI/360))
   const eye=camera.position
   carrier.visible=k===2;globe.visible=k!==2
   if(k===1){
      target.copyFrom(dockCenter)
      const direction=new G.V3(.49,-.94,.88).normalize().applyQuaternion(system.orientation)
      eye.copyFrom(target).addScaledVector(direction,.259*u)
      controls.minDistance=.088;controls.maxDistance=5.8
   }else if(k===2){
      target.set(0,0,-.03)
      eye.set(-1.09,1.49,1.06).normalize().scaleInPlace(1.62*u)
      controls.minDistance=1.42;controls.maxDistance=16
   }else{
      target.set(0,0,0);eye.set(0,0,Math.hypot(1.265*u,1))
      controls.minDistance=1.43;controls.maxDistance=17
   }
   controls.target.copyFrom(target)
   camera.aim(target);controls.update();dirty=true
   // Follow the same physical station in both views. Keep the lens outside
   // the planet. Skip the approach when coming from the far hemisphere.
   if(!rig && moving() && Math.min(previous,k)===0 && Math.max(previous,k)===1 &&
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
 // Callers may pass a plain {x,y,z}, which the engine's vectors cannot copy.
 const spotAt=new G.V3()
 function locate(target,hideBack=true){
   const point=spotAt.set(target.x,target.y,target.z)
   screen.copyFrom(point).ndc(camera)
   const x=(screen.x+1)*viewWidth/2, y=(1-screen.y)*viewHeight/2
   const bottom=wide?viewHeight-45:viewHeight-(viewHeight<690?173:viewHeight<=780?215:255)
   const hidden=!!flight||screen.z>1||screen.z<0||x<18||y<(wide?72:130)||x>viewWidth-18||y>bottom||
     (wide&&x>viewWidth-Math.min(428,viewWidth*.49)&&y>viewHeight-251)||
     (hideBack&&behind.copyFrom(camera.position).subtractInPlace(point).dot(point)<0)
   if(!hidden)return {x,y,bottom}
 }
 function map(p,point,hideBack,below){
   if(!p)return
   const at=locate(point,hideBack)
   p.hidden=!at
   if(!at)return
   const {x,y,bottom}=at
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
   if(mode?.fleet&&!title){
     armada.update(mode,t,renderer.canvas.height,low||budget.scale<.76);renderer.draw(armada.scene,armada.camera);lamp.value=0;dirty=false
     return
   }
   if(mode?.siege&&!title){
     field.update(mode,t);renderer.draw(field.scene,field.camera);lamp.value=0;dirty=false
     return
   }
   if(mode&&!title){
     space.update(mode,t,low||budget.scale<.76)
     renderer.draw(space.scene,space.camera)
     lamp.value=0
     dirty=false
     return
   }
   // Lights, ships and the ring appear once the player has built them.
   const trafficCount=planet?planet.ships.length-Number(planet.jobs.some(j=>j.type==='freight')):3
   // The painted sunrise only fits the fixed title and dock views.
   corona.visible=!exploring()
   closeRing(!planet||!!planet.front?.ring)
   const free=exploring()
   // Once the close terrain patch fills the screen the ring would cut
   // across the camera and obscure lots. Show it again in orbital view.
   system.visible=title||!planet||page===1||!!planet.levels[6]&&(!free||rig.dist>=1.08)
   streaks.visible=trafficCount>0&&page===0&&(!free||rig.dist>=1.08)
   if(streaks.visible)streaks.move(moving()?t:0,trafficCount,canvas.height)
   if(ground)ground.root.visible=!title&&page===0
   if(!free){
     for(const b of bases.values())b.view.root.visible=b.skyline.root.visible=false
     for(const r of rails.values())r.root.visible=false
   }
   else for(const r of rails.values())r.root.visible=rig.dist<1.6
   // Terrain, relics and the city share coordinates, so the globe holds still.
   spin.value=title&&moving()?t*.09:0
   hero.visible=title
   let gliding=false
   if(free){
     gliding=rig.advance(t*1000)
     uniforms.near.value=1-G.smoothstep(rig.dist,.12,.95)
     ground.follow(rig.at,rig.dist,low);ground.scaleMark(rig.dist)
     rig.apply()
     drawWorld(moving()?t:1)
   }else{
     uniforms.near.value=0
     if(flight)approach(t*1000)
     else controls.update()
   }
   const radius=page===1?.285:page===2?.72:.58
   diff.copyFrom(controls.target).subtractInPlace(target)
   if(!free&&!flight&&diff.length()>radius){
     diff.setLength(diff.length()-radius);controls.target.subtractInPlace(diff);camera.position.subtractInPlace(diff)
   }
   if(!free){
     if(page!==2&&camera.position.length()<1.06)camera.position.setLength(1.06)
     camera.aim(controls.target);camera.getViewMatrix(true)
   }
   starfield.position.copyFrom(camera.position)
   if(system.visible)yard.update(page===1||!free&&camera.position.distanceToSquared(dockCenter)<2.8,moving()?t:0)
   if(moving()){
     time.value=t
     dial.rotation.z=t*.095
     ship.rotation.z=.08*Math.sin(t*.62)
     ship.position.z=.022*Math.sin(t*1.5)
     if(ghost.visible)ghost.surface.uniforms.slice.value=1.24*Math.sin(t*1.6)
     traffic.rotation.z=t*.077
   }
   if(page===2 && ghost.visible)ship.localToWorld(engine.set(-1.185,-.378,.053))
   if(title)hero.animate(moving()?t:0)
   if(!title&&onView)onView({page,map,locate,station,lightNode,engine,range:free?rig.dist:camera.position.distanceTo(controls.target)})
   renderer.draw(scene,camera)
   dirty=gliding||free&&[...bases.values()].some(b=>b.fusing.busy())
 }
 let last=0
 function tick(now){
    requestAnimationFrame(tick)
    if(inspection?.active||document.hidden||gl.isContextLost())return
    if(atlas?.active){
      if(!dirty&&(motion.matches||now-last<(low?48:31)))return
    }else if(mode&&(!dirty||now-last<(low?31.5:14)))return
    else if(!dirty&&!flight&&(!moving()||!auto||now-last<(page===0?80:40)))return
    // A slow GPU only needs the latest camera pose. Never queue frames
    // faster than it can finish the previous draw.
    if(pending){
      if(gl.clientWaitSync(pending,0,0)===gl.TIMEOUT_EXPIRED)return
      gl.deleteSync(pending);pending=null
    }
    // Long pauses separate samples. Sustained slow frames still need
    // downscaling, even below 8 fps on a hot device.
    if(mode&&meter.live&&budget.sample(Math.min(120,now-last))){
      renderer.resize(viewWidth,viewHeight,budget.ratio(viewWidth,viewHeight,devicePixelRatio))
    }
    last=now
    if(atlas?.active){dirty=false;atlas.draw(now,viewWidth,viewHeight,low)}
    else paint(now/1000)
    if(mode)meter.frame(now,renderer.stats)
    if(renderer.engine.webGLVersion===2)pending=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
 }
 resize();setView(0)
 addEventListener('resize',resize)
 requestAnimationFrame(tick)
 const backdrop=document.getElementById('deepSky')
 if(backdrop){
   document.body.style.backgroundImage='linear-gradient(#02112c2e,#04081790),url('+backdrop.src+')'
   document.body.style.backgroundSize='cover';document.body.style.backgroundPosition='center'
   document.body.style.backgroundBlendMode='normal'
 }else setTimeout(deepField,50)
 return {
   surface,
   attack(value){attack=value;dirty=true},
   // Where the ship is on screen, so steering can start from it.
   helm:()=>space.where(),
   sight:()=>space.sight,
   ground:(x,y)=>field.ground(x,y),
   // How far a city reaches on screen, in pixels, for labels beside it.
   seat:id=>{const a=bases.get(id)?.shown;return a&&{x:a[0],y:a[1],z:a[2]}},
   extent:id=>{const b=bases.get(id);return b?b.town.edge*TOWN*(b.swell??1)*viewHeight/(2*Math.tan(camera.degrees*Math.PI/360)*Math.max(.05,rig.dist)):0},
   // The base under the lens when it is close enough to build in.
   near(){
     if(!rig||rig.dist>=.3)return null
     const {x,y,z}=rig.at
     let id=null,closest=Math.cos(.07)
     for(const b of bases.values()){
       const p=b.town.at,d=x*p[0]+y*p[1]+z*p[2]
       if(d>closest){closest=d;id=b.id}
     }
     return id
   },
   // Golden plots of one base, or null.
   gild(value){golden=value;dirty=true},
   // Plays a chain of fusions and returns how many seconds it takes.
   fuse(id,chain){const b=bases.get(id);dirty=true;return b&&exploring()&&moving()&&rig.dist<.6?b.fusing.play(chain[0].id,chain):0},
   glory(id,delay){if(moving())bases.get(id)?.fusing.glory(delay);dirty=true},
   // The planet, camera rig and city exist only for the campaign.
   connect(state,fn){
     planet=state;tap=fn
     world=createPlanet(state.seed)
     uniforms.offset.value.set(...world.offset);uniforms.levels.value.set(...world.levels)
     uniforms.sunward.value.copyFrom(SUN);setLight(world.landing())
     ground=createGround(globe,soil,world)
     rig=createRig(camera,canvas,{radius:ground.radius,active:exploring,animated:moving,tap:select,
       changed(){dirty=true}})
     resize()
     return world
   },
   sync,thumbnail,
   catalogue(ids,first){
     if(mode||!ids.length)return
     space??=createSpace(model,renderer,createShip({compact:true}))
     atlas??=createAtlas(renderer,space.habitat,()=>{dirty=true})
     atlas.show(ids,first)
   },
   spot(value){spot=value;dirty=true},
   mark(site){marker=site;ground.mark(framing?null:site);dirty=true},
   frameOnly(hidden){
     if(framing===hidden)return
     framing=hidden
     composeFrame(viewWidth,viewHeight)
     ground?.mark(hidden?null:marker)
     dirty=true
   },
   fly(at,dist){rig.fly(at,dist)},
   survey(at){
     const extent=(EDGE+1.65)*TOWN
     const span=Math.min(.88*half,wide?.293*viewHeight:half)
     rig.fly(at,extent*viewHeight/(2*span*Math.tan(camera.degrees*Math.PI/360)))
   },
   focus(id,x=0,y=0,far=false){
     const b=bases.get(id)
     if(!b)return
     const local=new G.V3(x*TOWN,y*TOWN,0).applyQuaternion(b.view.root.orientation)
     rig.fly(new G.V3(...b.town.at).scaleInPlace(b.town.radius).addInPlace(local).asArray(),(far?(planet.buildings.filter(x=>x.base===id).length>3?20:15)*b.town.edge/EDGE:6.7)*TOWN*viewHeight/(half*2.28))
   },
   orbit(){rig.fly(rig.at.asArray(),rig.home)},
   refresh(){dirty=true},
   title(enabled){
     if(enabled===title)return
     if(enabled){savedPage=page;surface(null)}
     title=enabled
     hero.visible=enabled
     controls.enabled=!enabled
     resize()
     setView(enabled?0:savedPage)
     finishFlight()
   },
   setView,reset:()=>setView(page),
   inspect(){
     if(page!==2)return
     controls.enabled=false
     document.getElementById('hud').hidden=true
     inspection??=createInspection(renderer,model,()=>{
       controls.enabled=!(rig&&page===0)
       document.getElementById('hud').hidden=false
       document.getElementById('inspect').focus()
       dirty=true
     })
     inspection.show()
   },
   zoom(factor){if(exploring())return rig.zoom(factor);finishFlight();camera.position.subtractInPlace(controls.target).scaleInPlace(factor).addInPlace(controls.target);controls.update();dirty=true},
   interrupt(){if(meter.live){meter.pause();budget.restart()}},
   frameStats:meter.read,
   quality(name){budget.select(name);low=budget.grade==='eco';resize()},
   economy(v){low=v;budget.select(v?'eco':'auto');resize()},
   scan(v){ghost.visible=v;ship.children[0].visible=!v;dirty=true}
 }
}
