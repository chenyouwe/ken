import {createVisor} from './visor.js'
import {FIELD,VENT,WELL,heat,beasts} from './voyage.js'
import {sector} from './sectors.js'
import {FEEL,lean} from './feel.js'
import {inSpace,nextView,views} from './pilot.js'
import {objective} from './contracts.js'
import {skills} from './refit.js'
import {officer} from './officers.js'
import {tactics,available} from './tactics.js'
import {portrait} from './personnel.js'
// Steering and radar for a flight. From above, hold anywhere to fly that way,
// or use the arrow keys or WASD. In the cockpit the held point pulls the nose
// towards it, and speed is set separately. Fingers get sticks that appear
// under the thumb: one from above, two in the cockpit. There the left one
// moves the ship and the right one aims the nose.
const keys={ArrowUp:[0,1],KeyW:[0,1],ArrowDown:[0,-1],KeyS:[0,-1],ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0]}
const speeds=[['加速',1.25],['巡航',.6],['停船',0]]
// At rest a stick waits at its corner. A touch moves it under the thumb.
function thumbstick(id){
  const el=document.createElement('div');let x=0,y=0,ox=0,oy=0
  el.id=id;el.className='thumb';el.hidden=true;el.innerHTML='<i></i>';el.setAttribute('aria-hidden','true')
  const self={el,id:null,
    press(e){self.id=e.pointerId;x=ox=e.clientX;y=oy=e.clientY;paint()},
    drag(e){
      if(self.id!==e.pointerId)return
      x=e.clientX;y=e.clientY
      // Past its reach the base follows, so turning back answers at once.
      const dx=x-ox,dy=y-oy,l=Math.hypot(dx,dy),far=FEEL.reach*1.15
      if(l>far){const k=1-far/l;ox+=dx*k;oy+=dy*k}
      paint()
    },
    free(){self.id=null;paint()},
    read(curve){return self.id===null?{x:0,y:0}:lean(x-ox,y-oy,curve)}}
  function paint(){
    const on=self.id!==null,dx=x-ox,dy=y-oy,k=on?Math.min(1,FEEL.reach/Math.max(1,Math.hypot(dx,dy))):0
    el.classList.toggle('held',on);el.style.left=on?ox+'px':'';el.style.top=on?oy+'px':'';el.style.right=el.style.bottom=on?'auto':''
    el.firstChild.style.transform='translate('+dx*k+'px,'+dy*k+'px)'
  }
  return self
}
export function createBridge({canvas,view,active,toggle,upright,guideChanged}){
  const visor=createVisor(),levers=document.createElement('div'),swap=document.createElement('button')
  let inside=false,gear=2,touch=matchMedia('(pointer: coarse)').matches
  const sticks={move:thumbstick('stick'),aim:thumbstick('aimstick')}
  levers.id='levers';levers.hidden=true;levers.setAttribute('role','group');levers.ariaLabel='航速'
  levers.append(...speeds.map(([name],i)=>{const b=document.createElement('button');b.textContent=name;b.onclick=()=>shift(i);return b}))
  swap.id='swap';swap.hidden=true;swap.onclick=()=>toggle()
  const guide=document.createElement('button')
  let guided=false
  guide.id='headingAid';guide.hidden=true;guide.title='航向辅助 · G'
  function assist(on){
    guided=on
    guide.setAttribute('aria-pressed',String(on))
    guide.textContent=on?'辅助已开':'航向辅助'
  }
  guide.onclick=()=>{if(!guide.hidden&&active()){assist(!guided);guideChanged?.()}}
  const readout=document.createElement('div')
  readout.id='instruments';readout.hidden=true
  readout.innerHTML='<div class="flightTitle"><b></b><span></span></div><div class="gauge"><label>船体</label><i></i><b></b></div><div class="gauge shield"><label>护盾</label><i></i><b></b></div>'
  const threat=document.createElement('div')
  threat.className='contact';threat.hidden=true
  threat.innerHTML='<b></b><span></span><i></i><i></i>'
  readout.append(threat)
  const speed=readout.querySelector('span'),title=readout.querySelector('b'),hull=readout.children[1],shield=readout.children[2]
  const value=(element,text)=>{if(element.textContent!==text)element.textContent=text}
  const meter=(el,n,max)=>{
    el.style.setProperty('--level',Math.ceil(Math.min(1,n/max)*100)+'%')
    value(el.lastChild,String(Math.ceil(n)))
  }
  let braking=false,lastRadar=0,lastStats=0
  const stop=document.createElement('button')
  stop.id='brake';stop.title='脉冲制动 · 空格';stop.innerHTML='<b>制动</b>'
  function brake(){shift(2);braking=true}
  // A browser will often suppress a synthetic click when a thumb is
  // already dragging the canvas. Handle the second touch immediately.
  // Cancelling this touchstart also suppresses its compatibility click.
  function trigger(button,act){
    button.addEventListener('touchstart',e=>{
      if(e.cancelable)e.preventDefault()
      if(active()&&!button.disabled)act()
    },{passive:false})
    button.onclick=()=>{if(active()&&!button.disabled)act()}
  }
  trigger(stop,brake)
  // Skills of the refitted ship. A press waits for the next step of the flight.
  const panel=document.createElement('div'),queued=[]
  const queue=id=>{if(!queued.includes(id))queued.push(id)}
  panel.id='skills';panel.hidden=true;panel.setAttribute('role','group');panel.ariaLabel='飞船技能'
  panel.append(...skills.map((x,i)=>{const b=document.createElement('button');b.innerHTML='<b>'+x.name+'</b><i></i>';b.dataset.id=x.id;b.title=(i+1)+'　'+x.text;trigger(b,()=>queue(x.id));return b}))
  const order=document.createElement('button')
  order.id='tacticalOrder';order.hidden=true
  trigger(order,()=>queue('order'))
  panel.append(order,stop)
  document.querySelector('#hud').append(readout,panel,sticks.move.el,sticks.aim.el,levers,swap,guide)
  function shift(i){gear=Math.max(0,Math.min(2,i));[...levers.children].forEach((b,j)=>b.setAttribute('aria-pressed',j===gear))}
  shift(1)
  function touching(on){
    touch=on;sticks.move.el.hidden=!on||radar.hidden;sticks.aim.el.hidden=sticks.move.el.hidden||!inside
    levers.hidden=on||!inside||radar.hidden;document.body.classList.toggle('touch',on)
  }
  // Two thumbs need a wide screen. Phones that allow it turn by themselves.
  // The rest, such as an iPhone, stay playable upright and get a hint.
  let full=false
  async function wide(on){
    if(!on){if(full){full=false;try{screen.orientation.unlock()}catch{}if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}return}
    if(!touch)return
    try{if(!document.fullscreenElement){await document.documentElement.requestFullscreen({navigationUI:'hide'});full=true}
      if(inside)await screen.orientation.lock('landscape');else wide(false)}catch{}
    setTimeout(()=>{if(inside&&innerWidth<innerHeight)upright()},700)
  }
  function letGo(){braking=false;queued.length=0;held.clear();finger=null;sticks.move.free();sticks.aim.free()}
  const held=new Set(),radar=document.createElement('canvas'),pen=radar.getContext('2d'),SIZE=192
  let finger=null
  radar.id='radar';radar.width=radar.height=SIZE;radar.hidden=true;radar.setAttribute('aria-hidden','true')
  document.querySelector('#hud').append(radar)
  canvas.addEventListener('pointerdown',e=>{if(!active()||finger)return
    const thumb=e.pointerType!=='mouse'
    if(thumb!==touch){touching(thumb);if(inside)wide(thumb)}
    if(thumb){
      const s=inside&&e.clientX>innerWidth/2?sticks.aim:sticks.move
      // The newest finger wins, so a lost touch can never leave a stick stuck.
      s.press(e);try{canvas.setPointerCapture(e.pointerId)}catch{}
      return
    }
    finger={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)})
  canvas.addEventListener('pointermove',e=>{for(const s of [sticks.move,sticks.aim])s.drag(e);if(finger?.id===e.pointerId){finger.x=e.clientX;finger.y=e.clientY}})
  for(const name of ['pointerup','pointercancel'])canvas.addEventListener(name,e=>{for(const s of [sticks.move,sticks.aim])if(s.id===e.pointerId)s.free();if(finger?.id===e.pointerId)finger=null})
  // Safari and the browser inside WeChat may take a vertical swipe for a page
  // gesture and cancel the pointer halfway. So raw touches take a stick over
  // as soon as it is pressed: a cancelled pointer then no longer lets it go.
  // Refusing the default keeps the page itself still.
  const each=(e,fn)=>{for(const t of e.changedTouches??[])fn({pointerId:'t'+t.identifier,clientX:t.clientX,clientY:t.clientY})}
  const still=e=>{if(e.cancelable)e.preventDefault()}
  canvas.addEventListener('touchstart',e=>{still(e);if(!active())return
    if(!touch){touching(true);if(inside)wide(true)}
    finger=null;each(e,t=>(inside&&t.clientX>innerWidth/2?sticks.aim:sticks.move).press(t))},{passive:false})
  canvas.addEventListener('touchmove',e=>{still(e);each(e,t=>{sticks.move.drag(t);sticks.aim.drag(t)})},{passive:false})
  for(const name of ['touchend','touchcancel'])canvas.addEventListener(name,e=>{still(e);each(e,t=>{for(const s of [sticks.move,sticks.aim])if(s.id===t.pointerId)s.free()})},{passive:false})
  // WeChat pulls the whole page down unless the document refuses as well.
  document.addEventListener('touchmove',e=>{if(active()&&!e.target.closest?.('#drawer,.offers,.orders'))still(e)},{passive:false})
  document.addEventListener('gesturestart',e=>{if(active())e.preventDefault()})
  // Turning the phone moves every finger, so both sticks start again.
  matchMedia('(orientation: landscape)').addEventListener('change',letGo)
  addEventListener('keydown',e=>{if(!active())return
    if(e.code==='KeyV'&&!e.repeat)return toggle()
    if(e.code==='KeyG'&&!e.repeat)return guide.click()
    if(touch&&(keys[e.code]||e.code==='KeyQ'||e.code==='KeyE'))touching(false)
    if(e.code==='Space'){e.preventDefault();return brake()}
    if(e.code==='Digit4'&&!e.repeat){if(!order.hidden)order.click();return}
    if(/^Digit[123]$/.test(e.code)){if(!e.repeat)queue(skills[e.code[5]-1].id);return}
    if(inside&&(e.code==='KeyW'||e.code==='KeyS')){if(!e.repeat)shift(gear+(e.code==='KeyW'?-1:1));return}
    if(keys[e.code]||inside&&(e.code==='KeyQ'||e.code==='KeyE')){held.add(e.code);e.preventDefault()}})
  addEventListener('keyup',e=>held.delete(e.code))
  addEventListener('blur',letGo)
  return {
    get touch(){return touch},
    get guided(){return guided&&!guide.hidden},
    release:letGo,
    show(on,known=[],name='',id){
      document.body.classList.toggle('flying',on)
      readout.hidden=radar.hidden=swap.hidden=panel.hidden=!on
      assist(false);guide.hidden=true
      title.textContent=name;queued.length=0;lastRadar=lastStats=0;threat.hidden=true;shift(2)
      for(const b of panel.children)b.hidden=b!==stop&&!known.includes(b.dataset.id)
      if(on&&id&&tactics[id]){
        const member=officer(id),skill=tactics[id]
        order.hidden=false;order.disabled=id==='karim'
        order.innerHTML=portrait(member)+'<b>'+skill.name+'</b>'
        order.classList.remove('spent','deployed')
        order.title='4　'+member.name+' · '+skill.title+'　'+skill.detail
        order.ariaLabel=order.title+'每航次一次'
      }
      if(!on)this.view('above')
      letGo();touching(touch)
    },
    view(name){
      inside=inSpace(name)
      visor.show(!radar.hidden)
      letGo();touching(touch);wide(name==='cockpit')
      swap.textContent=views[nextView(name)]
      swap.ariaLabel='当前'+views[name]+'视角，切换到'+swap.textContent
    },
    input(){const o=this.steer();if(this.guided)o.guide=true;if(braking){o.brake=true;braking=false}if(queued.length)o.skill=queued.shift();return o},
    steer(){
      const throttle=speeds[gear][1]
      let x=0,y=0,strafe=(held.has('KeyE')?1:0)-(held.has('KeyQ')?1:0)
      for(const k of held)if(keys[k]){x+=keys[k][0];y+=keys[k][1]}
      if(x||y){const l=Math.hypot(x,y);return {x:x/l,y:y/l,throttle,strafe}}
      if(touch&&!finger&&!strafe){
        const go=sticks.move.read()
        if(!inside)return go
        const aim=sticks.aim.read(FEEL.curve)
        // Backing off is slower than flying ahead.
        return {...aim,throttle:go.y>0?go.y*1.1:go.y*.6,strafe:go.x,assist:true}
      }
      if(!finger)return {x:0,y:0,throttle,strafe}
      if(inside){
        const c=view.sight().center(),reach=Math.min(innerWidth,innerHeight)*.36,x=(finger.x-c.x)/reach,y=(c.y-finger.y)/reach,l=Math.hypot(x,y)
        // Small offsets aim finely. The full rate needs a clear pull.
        const k=l<.05?0:Math.min(1,l)**1.4/l
        return {x:x*k,y:y*k,throttle,strafe}
      }
      const at=view.helm(),dx=finger.x-at.x,dy=at.y-finger.y,l=Math.hypot(dx,dy)
      const k=l<14?0:Math.min(1,l/110)/l
      return {x:dx*k,y:dy*k}
    },
    draw(v,now){
      visor.draw(v,view.sight(),now)
      const final=v.over||v.duel&&v.cleared
      if(final||now-lastStats>=65){
        const s=v.ship
        guide.hidden=v.over||!inside||!v.contract||v.contract.complete||v.contract.id==='hunt'
        lastStats=now
        value(speed,Math.hypot(s.vx,s.vy,s.vz).toFixed(1)+' 航速')
        meter(hull,s.hull,100);hull.classList.toggle('danger',s.hull<30)
        shield.hidden=!v.kit.guard&&!s.guard
        if(!shield.hidden)meter(shield,s.guard,Math.max(s.guard,v.kit.guard))
        const boss=v.foes.find(f=>beasts[f.kind]?.boss&&f.awake)
        const mark=boss??v.foes.find(f=>f.id===v.target&&(f.kind==='gun'||f.kind==='ace'))??(v.duel?v.foes[0]:null)
        threat.hidden=!mark
        if(mark){
          const hp=Math.max(0,mark.hp/mark.max),guard=mark.full?mark.guard/mark.full:0
          value(threat.children[0],mark.title??beasts[mark.kind]?.name??(mark.main?'据点主炮':'据点副炮'))
          value(threat.children[1],mark.open>0?'破盾 ＋25%':mark.warn>0?'蓄力中':Math.ceil(hp*100)+'%')
          threat.style.setProperty('--hp',hp)
          threat.style.setProperty('--guard',guard)
          threat.classList.toggle('exposed',mark.open>0)
        }
        const closeMissile=v.missiles.some(m=>m.foe&&m.ship&&Math.hypot(m.x-s.x,m.y-s.y,m.z-s.z)<7)
        if(v.order&&!order.hidden){
          const o=v.order
          order.disabled=!available(v)
          order.classList.toggle('spent',o.spent&&o.left<=0)
          order.classList.toggle('deployed',o.left>0)
          value(order.lastChild,o.left>0?Math.ceil(o.left)+'s':o.spent?'已用':tactics[o.id].name)
        }
        for(const b of panel.children)if(!b.hidden&&b!==stop&&b!==order){
          const left=v.ready[b.dataset.id],skill=skills.find(x=>x.id===b.dataset.id)
          value(b.firstChild,left>0?Math.ceil(left)+'s':skill.name)
          b.classList.toggle('cool',left>0)
          b.classList.toggle('dodge',skill.id==='dash'&&!left&&!!(boss?.charge||closeMissile))
          b.lastChild.style.transform='scaleY('+(left/skill.wait).toFixed(2)+')'
        }
      }
      if(!final&&now-lastRadar<48)return
      lastRadar=now
      const c=SIZE/2,u=(c-8)/FIELD,dot=(o,color,r)=>{pen.fillStyle=color;pen.beginPath();pen.arc(c+o.x*u,c-o.y*u,r,0,7);pen.fill()
        // A stem shows how far above or below the ship something is.
        if(inside&&o.lift!==undefined&&r<9){const rise=(o.lift-v.ship.lift)*u*.9;if(Math.abs(rise)>3){pen.save();pen.translate(c+o.x*u,c-o.y*u);pen.rotate(Math.PI/2-v.ship.turn);pen.strokeStyle=color;pen.lineWidth=1.2;pen.beginPath();pen.moveTo(0,0);pen.lineTo(0,-rise);pen.stroke();pen.restore()}}}
      pen.setTransform(1,0,0,1,0,0);pen.clearRect(0,0,SIZE,SIZE)
      pen.fillStyle='#0b0f14b8';pen.strokeStyle='#dfe7ee55';pen.lineWidth=1.5
      pen.beginPath();pen.arc(c,c,c-4,0,7);pen.fill();pen.stroke()
      pen.strokeStyle='#dfe7ee1c';pen.beginPath();pen.arc(c,c,(c-4)/2,0,7);pen.stroke()
      // In the cockpit the map turns with the ship, nose up.
      if(inside){pen.translate(c,c);pen.rotate(v.ship.turn-Math.PI/2);pen.translate(-c,-c)}
      // In the dark the radar only reaches a little way.
      const s=v.ship,reach=sector(v.sector).sight??Infinity,near=o=>Math.hypot(o.x-s.x,o.y-s.y)<reach
      if(reach<Infinity){pen.strokeStyle='#b98aff66';pen.beginPath();pen.arc(c+s.x*u,c-s.y*u,reach*u,0,7);pen.stroke()}
      for(const e of v.vents)dot(e,heat(e,v.time)>VENT.warn?'#ff4a22aa':'#ff4a222e',VENT.radius*u)
      for(const w of v.wells)if(near(w))dot(w,'#8a6fff44',WELL.radius*u)
      for(const g of v.gems)if(near(g)&&g.kind!=='ore')dot(g,g.kind==='gold'?'#f0b35a':'#86cfdc',2.6)
      for(const g of v.gems)if(near(g)&&g.kind==='ore')dot(g,'#7dff9a',3.6)
      for(const m of v.mates)if(m.hp>0)dot(m,'#8fe9ff',3.6)
      for(const m of v.missiles)if(m.foe)dot(m,'#ff5a3a',2.4)
      for(const f of v.foes)if(near(f)&&!f.hidden){const b=beasts[f.kind];dot(f,b?.calm?(f.done?'#4d6f8f':'#7fb8ff'):b?.boss?'#ff3b2a':f.kind==='gun'||f.kind==='ace'?'#ff7a4a':f.kind==='jelly'?'#b08cff':'#ff6fb5',b?.calm?6:b?.boss?7:f.kind==='gun'||f.kind==='ace'?5:3.4)}
      const goal=objective(v)
      if(goal&&(!goal.kind||near(goal))){
        pen.strokeStyle='#5ffff4';pen.lineWidth=2.5
        pen.beginPath();pen.arc(c+goal.x*u,c-goal.y*u,9,0,7);pen.stroke()
      }
      pen.save();pen.translate(c+s.x*u,c-s.y*u);pen.rotate(-s.turn);pen.fillStyle='#fff';pen.beginPath();pen.moveTo(9,0);pen.lineTo(-6,6);pen.lineTo(-6,-6);pen.fill();pen.restore()
    }}
}
