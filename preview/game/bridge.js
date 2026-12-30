import {createVisor} from './visor.js'
import {FIELD,VENT,WELL,heat,beasts} from './voyage.js'
import {sector} from './sectors.js'
import {FEEL,lean} from './feel.js'
import {skills} from './refit.js'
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
export function createBridge({canvas,view,active,toggle,upright}){
  const visor=createVisor(),levers=document.createElement('div'),swap=document.createElement('button')
  let inside=false,gear=1,touch=matchMedia('(pointer: coarse)').matches
  const sticks={move:thumbstick('stick'),aim:thumbstick('aimstick')}
  levers.id='levers';levers.hidden=true;levers.setAttribute('role','group');levers.ariaLabel='航速'
  levers.append(...speeds.map(([name],i)=>{const b=document.createElement('button');b.textContent=name;b.onclick=()=>shift(i);return b}))
  swap.id='swap';swap.hidden=true;swap.onclick=()=>toggle()
  // Skills of the refitted ship. A press waits for the next step of the flight.
  const panel=document.createElement('div');let queued=null
  panel.id='skills';panel.hidden=true;panel.setAttribute('role','group');panel.ariaLabel='飞船技能'
  panel.append(...skills.map((x,i)=>{const b=document.createElement('button');b.innerHTML='<b>'+x.name+'</b><i></i>';b.dataset.id=x.id;b.title=(i+1)+'　'+x.text;b.onclick=()=>{queued=x.id;canvas.focus?.()};return b}))
  document.querySelector('#hud').append(panel,sticks.move.el,sticks.aim.el,levers,swap)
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
  function letGo(){held.clear();finger=null;sticks.move.free();sticks.aim.free()}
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
    if(/^Digit[123]$/.test(e.code)){queued=skills[e.code[5]-1].id;return}
    if(inside&&(e.code==='KeyW'||e.code==='KeyS')){if(!e.repeat)shift(gear+(e.code==='KeyW'?-1:1));return}
    if(keys[e.code]||inside&&(e.code==='KeyQ'||e.code==='KeyE')){held.add(e.code);e.preventDefault()}})
  addEventListener('keyup',e=>held.delete(e.code))
  addEventListener('blur',letGo)
  return {
    get touch(){return touch},
    show(on,known=[]){radar.hidden=swap.hidden=!on;queued=null;panel.hidden=!on||!known.length;[...panel.children].forEach(b=>b.hidden=!known.includes(b.dataset.id));if(!on)this.view('above');letGo();touching(touch)},
    view(name){
      inside=name==='cockpit';visor.show(inside);shift(1);letGo();touching(touch);wide(inside)
      swap.textContent=inside?'俯视':'第一人称';swap.ariaLabel='切换到'+swap.textContent+'视角'
    },
    input(){const o=this.steer();if(queued){o.skill=queued;queued=null}return o},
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
      if(inside)visor.draw(v,view.sight(),now)
      for(const b of panel.children)if(!b.hidden){const left=v.ready[b.dataset.id],w=skills.find(x=>x.id===b.dataset.id).wait;b.classList.toggle('cool',left>0);b.lastChild.style.transform='scaleY('+(left/w).toFixed(2)+')'}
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
      pen.save();pen.translate(c+s.x*u,c-s.y*u);pen.rotate(-s.turn);pen.fillStyle='#fff';pen.beginPath();pen.moveTo(9,0);pen.lineTo(-6,6);pen.lineTo(-6,-6);pen.fill();pen.restore()
    }}
}
