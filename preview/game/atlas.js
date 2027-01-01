import * as G from '../render/index.js'
import {beasts,sector} from './sectors.js'
import {illuminate} from './illumination.js'

// Bounding radius, centre of the specimen, yaw and camera elevation.
// The flight's sky, meshes, materials and animation state are reused. Only
// the inspection camera and the single representative animal are private.
const poses={
  whale:[4.75,-2.82,.11,-.24,.29],leviathan:[6.1,-3.28,.38,-.32,.31],
  wyrm:[6.1,-3.28,.38,-.34,.27],jelly:[2.15,-.14,-.53,-.46,.11],
  lantern:[2.62,-.1,-.61,-.23,.11],mite:[1.24,0,.02,-.82,.43],
  icebee:[1.39,-.17,.06,-.97,.43],manta:[3.95,-.81,.02,-1.23,.55],
  phoenix:[3.94,-1.21,.12,-.77,.54],phantom:[2.39,-.48,.02,-1.12,.49],
  newt:[2.34,-.53,.11,-.64,.44],colossus:[4.24,0,0,-Math.PI/2,.19],
  eye:[4.19,0,0,-Math.PI/2,.11]
}
export function createAtlas(device,{stage,sky,fauna},invalidate){
  const lens=new G.Lens(39,1,.05,450),target=new G.V3(),clip=new G.Visibility()
  lens.upVector.set(0,0,1)
  const ui=document.createElement('dialog')
  ui.id='specimens'
  ui.setAttribute('aria-labelledby','speciesName')
  ui.innerHTML=`<div class="atlasBar"><b>星际图鉴</b><span id="speciesNo"></span>
    <button class="atlasExit" aria-label="关闭星际图鉴">×</button></div>
    <div class="observe" aria-label="拖动旋转，双指缩放"></div>
    <div class="atlasZoom"><button data-scale="1" aria-label="放大">＋</button>
    <button data-scale="-1" aria-label="缩小">−</button><button data-scale="0" aria-label="恢复视角">⟲</button></div>
    <section class="record"><div class="origin"><span></span><em></em></div>
    <h2 id="speciesName"></h2><p></p><div class="atlasActions">
    <button data-step="-1" aria-label="上一种">‹</button><span>拖动旋转 · 双指缩放</span>
    <button data-step="1" aria-label="下一种">›</button></div></section>`
  document.body.append(ui)
  const get=q=>ui.querySelector(q)
  const pad=get('.observe'),touches=new Map(),clock=matchMedia('(prefers-reduced-motion: reduce)')
  const v={foes:[],ship:{x:0,y:0,z:0}}
  let list=[],index=0,last=0,time=0,radius=1,yaw=0,pitch=0,zoom=1
  const restore=()=>{yaw=0;pitch=poses[list[index]][4];zoom=1;invalidate()}
  const scale=k=>{zoom=G.clamp(zoom*k,.64,2.78);invalidate()}
  function select(i){
    index=(i+list.length)%list.length
    const kind=list[index],b=beasts[kind],[r,cx,cz,turn]=poses[kind]
    radius=r
    get('#speciesName').textContent=b.name
    get('#speciesNo').textContent=String(index+1).padStart(2,'0')+' / '+String(list.length).padStart(2,'0')
    get('.origin span').textContent=sector(b.home).name
    get('.origin em').textContent=b.calm?'温和 · 伴飞':b.boss?'星区首领':'敌对'
    get('.record p').textContent=b.text
    v.foes=[{id:1,x:0,y:0,z:0,kind,phase:1.74,turn,hp:b.hp,max:b.hp,done:true}]
    target.set(cx*Math.cos(turn),cx*Math.sin(turn),cz)
    illuminate(b.home);sky.settle(b.home);fauna.clear()
    last=time=0;restore()
  }
  function hide(){
    if(!ui.open)return
    touches.clear();ui.close()
    document.body.classList.remove('catalogue')
    fauna.clear();illuminate();invalidate()
  }
  get('.atlasExit').onclick=hide
  for(const b of ui.querySelectorAll('[data-step]'))b.onclick=()=>select(index+Number(b.dataset.step))
  for(const b of ui.querySelectorAll('[data-scale]'))b.onclick=()=>Number(b.dataset.scale)?scale(1.23**Number(b.dataset.scale)):restore()
  ui.oncancel=e=>{e.preventDefault();hide()}
  ui.onkeydown=e=>{
    e.stopPropagation()
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();select(index+(e.key==='ArrowRight'?1:-1))}
    if(e.key==='+'||e.key==='=')scale(1.14)
    if(e.key==='-')scale(.88)
    if(e.key==='0')restore()
  }
  pad.onpointerdown=e=>{
    pad.setPointerCapture(e.pointerId)
    touches.set(e.pointerId,e)
  }
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>touches.delete(e.pointerId)
  pad.onpointermove=e=>{
    const from=touches.get(e.pointerId)
    if(!from)return
    if(touches.size===1){
      yaw-=(e.clientX-from.clientX)*.011
      pitch=G.clamp(pitch+(e.clientY-from.clientY)*.009,-1.28,1.28)
      invalidate()
    }else{
      const other=Array.from(touches.values()).find(p=>p.pointerId!==e.pointerId)
      const distance=p=>Math.max(12,Math.hypot(other.clientX-p.clientX,other.clientY-p.clientY))
      scale(distance(e)/distance(from))
    }
    touches.set(e.pointerId,e)
  }
  pad.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.0014))}
  pad.ondblclick=restore
  return {
    get active(){return ui.open},
    show(ids,first){
      if(!ids.length)return
      list=ids
      for(const b of ui.querySelectorAll('[data-step]'))b.disabled=ids.length<2
      document.body.classList.add('catalogue')
      if(!ui.open)ui.showModal()
      select(Math.max(0,ids.indexOf(first)))
    },
    draw(now,w,h,low){
      const dt=last?Math.min(.08,(now-last)*.001):.016
      last=now
      if(!clock.matches)time+=dt
      const wide=w>h
      lens.offset(w,h,wide?Math.min(w*.175,201):0,wide?-.022*h:Math.min(.105*h,100))
      const area=wide?Math.min(w*.53,h*.73):Math.min(w*.87,h*.54)
      const d=radius*Math.hypot(1,h*lens.lens.m[5]/area)/zoom
      const c=Math.cos(pitch)*d
      lens.position.set(Math.sin(yaw)*c,-Math.cos(yaw)*c,d*Math.sin(pitch)).addInPlace(target)
      lens.aim(target);clip.setCamera(lens)
      sky.update(lens,1,time,0,low,true)
      fauna.update(v,lens,1,clock.matches?0:dt,false,clock.matches,clip,true)
      device.draw(stage,lens)
    }
  }
}
