// Sliders for flight feel, shown only on the tryout page.
import {FEEL} from '../game/feel.js'
const key='lux.tryout.feel.2',normal={...FEEL}
const rows=[['reach','摇杆行程',30,100,2],['dead','摇杆死区',0,.3,.01],['curve','中心细腻度',1,2.5,.1],['ease','转向跟手',4,24,1],['assist','瞄准辅助',0,1,.05],['turn','转向速度',.4,2,.05],['climb','俯仰速度',.4,2,.05],['speed','飞行速度',.5,1.6,.05],['harm','受到伤害',0,2,.1],['foe','敌人速度',.4,1.6,.05],['power','我方火力',.5,3,.1]]
try{const kept=JSON.parse(localStorage.getItem(key))??{};for(const [k] of rows)if(Number.isFinite(kept[k]))FEEL[k]=kept[k]}catch{}
const box=document.createElement('div')
box.id='feel'
box.innerHTML=`<style>
#feel{position:fixed;z-index:50;left:8px;top:calc(50% - 22px);font:13px/1.3 sans-serif;color:#edf3f8;touch-action:manipulation}
#feel button{min-height:44px;padding:0 14px;background:#0b0f14d9;border:1px solid #dfe7ee66;border-radius:4px;color:inherit;font:inherit}
#feel section{position:fixed;left:8px;right:8px;bottom:8px;max-width:420px;max-height:62dvh;overflow:auto;padding:12px;background:#0b0f14ec;border:1px solid #dfe7ee55;border-radius:6px}
#feel label{display:grid;grid-template-columns:76px 1fr 40px;gap:10px;align-items:center;min-height:36px}
#feel input{width:100%;accent-color:#f0b35a}#feel output{text-align:right;font-variant-numeric:tabular-nums}
#feel .do{display:flex;gap:8px;margin-top:8px}#feel .do button{flex:1;padding:0 6px}#feel p{margin:8px 0 0;min-height:1.3em}
</style><button id="feelopen">手感</button><section hidden>${rows.map(([k,name,min,max,step])=>`<label>${name}<input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}"><output></output></label>`).join('')}<div class="do"><button data-do="reset">恢复</button><button data-do="send">提交数值</button><button data-do="close">继续飞</button></div><p role="status"></p></section>`
document.body.append(box)
const $=q=>box.querySelector(q),sheet=$('section')
function paint(){for(const i of box.querySelectorAll('input')){i.value=FEEL[i.dataset.k];i.nextElementSibling.textContent=+FEEL[i.dataset.k].toFixed(2)}}
function keep(){localStorage.setItem(key,JSON.stringify(FEEL))}
box.addEventListener('input',e=>{const k=e.target.dataset.k;if(k){FEEL[k]=+e.target.value;$('p').textContent='';paint();keep()}})
$('#feelopen').onclick=()=>{sheet.hidden=!sheet.hidden}
box.addEventListener('click',async e=>{
  const act=e.target.dataset.do
  if(act==='close')sheet.hidden=true
  if(act==='reset'){Object.assign(FEEL,normal);paint();keep()}
  if(act==='send'){
    try{const r=await fetch('/feel',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(FEEL)});if(!r.ok)throw 0;$('p').textContent='已提交到电脑'}
    catch{$('p').textContent='提交失败，请截图这个面板'}
  }
})
paint()
// Only a flight has a feel to tune, so the button stays out of other screens.
const radar=document.querySelector('#radar'),show=()=>{box.hidden=radar.hidden;if(radar.hidden)sheet.hidden=true}
// The flight waits while the sliders are open.
new MutationObserver(()=>document.body.classList.toggle('hold',!sheet.hidden)).observe(sheet,{attributes:true,attributeFilter:['hidden']})
new MutationObserver(show).observe(radar,{attributes:true,attributeFilter:['hidden']});show()
const seen=[{end:'open',side:/MicroMessenger/i.test(navigator.userAgent)?'wechat':'browser',w:innerWidth,h:innerHeight}],fingers=new Map(),canvas=document.querySelector('canvas')
const note=(e,end)=>{const f=fingers.get(e.pointerId);if(!f)return;fingers.delete(e.pointerId)
  seen.push({end,side:f.x>innerWidth/2?'R':'L',x:f.x|0,y:f.y|0,dx:f.dx|0,dy:f.dy|0,ms:performance.now()-f.t|0,moves:f.n,w:innerWidth,h:innerHeight,inside:document.body.classList.contains('inside')})}
canvas.addEventListener('pointerdown',e=>fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,dx:0,dy:0,n:0,t:performance.now()}))
canvas.addEventListener('pointermove',e=>{const f=fingers.get(e.pointerId);if(f){f.n++;const dx=e.clientX-f.x,dy=e.clientY-f.y;if(Math.abs(dx)>Math.abs(f.dx))f.dx=dx;if(Math.abs(dy)>Math.abs(f.dy))f.dy=dy}})
for(const n of ['pointerup','pointercancel'])canvas.addEventListener(n,e=>note(e,n.slice(7)))
// Raw touches next to pointers: a cancel in one but not the other tells who took the swipe.
for(const n of ['touchend','touchcancel'])canvas.addEventListener(n,e=>{for(const t of e.changedTouches)seen.push({end:n,side:t.clientX>innerWidth/2?'R':'L',x:t.clientX|0,y:t.clientY|0,stick:document.querySelector('#stick').className})})
setInterval(()=>{if(seen.length)fetch('/touches',{method:'POST',body:JSON.stringify(seen.splice(0,12))}).catch(()=>{})},2000)
