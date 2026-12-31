import {createColony,sites,siteOf,ships,baseTypes,cityLevels,storageKey,PORT,LIFT,SPACING} from './colony.js'
import {snap} from './layout.js'
import {landmarks,isLandmark,cityTiers,around,bond,worth,soldier} from './fusion.js'
import {createBuilder} from './builder.js'
import {campaigns,campaign,FIRST} from './campaigns.js'
import {createRaid,stepRaid,remaining,roster,craft,TURRET} from './invasion.js'
import {createVoyage,stepVoyage,beasts,VOYAGE,VENT,WELL,heat} from './voyage.js'
import {sectors,sector} from './sectors.js'
import {createBridge} from './bridge.js'
import {createSound} from './sound.js'
import {WORLD,angle,step} from './terrain.js'
import {createSociety} from './society.js'
import {createMailbox} from './mailbox.js'
import {createAwards} from './awards.js'
import {createToast} from './toast.js'
import {createCommand} from './command.js'
import {chapters} from './story.js'
import {units,supports,stepSiege,deploy,call,retreat,autopilot,LIMIT} from './siege.js'
import {FULLDUELS} from './rivals.js'
import {amount} from './format.js'
import {date,today} from './calendar.js'
import {symbols,icon,ledger} from '../glyphs.js'

const CITY=.075
export function createCampaign({civilization,createView}){
 const $=s=>document.querySelector(s)
 document.body.insertAdjacentHTML('afterbegin',symbols)
 document.body.classList.add('campaign')
 let saved=null,persistent=true
 try{saved=JSON.parse(localStorage.getItem(storageKey))}catch{persistent=false}
 const colony=createColony(saved,Date.now(),1+Math.floor(Math.random()*2147480000)),s=colony.state
 // The choice is kept apart from the colony, so the landmark city shares it.
 let hush=null;try{hush=localStorage.getItem('lux.mute')}catch{/* This visit only. */}
 const sound=createSound({on:hush===null?!s.mute:hush!=='1'})
 sound.listen()
 sound.flip=()=>{sound.set(!sound.on);try{localStorage.setItem('lux.mute',sound.on?'0':'1')}catch{/* This visit only. */}return sound.on}
 let hasPlayed=!!saved,active=false,low=false,screen='world',onReturn
 // What the player tapped. Controls appear for a selection and leave with it.
 let picked=null,range=9
 // raid is an attack on the city map. flight is a ship out in open space.
 let lastSave=0,lastFrame='',raid=null,flight=null,assault=null,lastPulse=0
 const notice=document.createElement('output')
 notice.id='completion'
 notice.hidden=true
 $('#hud').append(notice)
 // Messages queue up, so none hides another.
 const messages=[],cheers=[]
 let cheering=false,calm=0
 let speaking=false
 function speak(){
   // A new landmark has the stage to itself for a moment.
   if(cheering&&messages.length){speaking=true;notice.hidden=true;setTimeout(speak,300);return}
   speaking=messages.length>0
   notice.hidden=!speaking
   if(!speaking)return
   notice.textContent=messages.shift()
   setTimeout(speak,messages.length?1500:2600)
 }
 function announce(text){
   messages.push(text)
   if(!speaking)speak()
 }
 function payouts(){
   const list=colony.takeFinished()
   for(const [type,label,tab] of [['task','任务完成','tasks'],['feat','成就达成','goals']]){
     const some=list.filter(x=>x.type===type),gold=amount(some.reduce((n,x)=>n+x.gold,0))
     if(some.length)toast.push({tab,label,ready:type==='task',name:some.length>1?some.length+' 个'+(type==='task'?'任务':'成就'):some[0].name,note:type==='task'?'可领取':'+'+gold+' 金币'})
   }
   if(list.length){awards.refresh();sound.touch(list.some(x=>x.type==='feat')?'coin':'note')}
   toast.pulse()
 }
 const markers=new Map()
 const view=createView($('canvas'),frame=>{
   const crossed=(range<CITY*4)!==(frame.range<CITY*4)
   range=frame.range
   for(const {el,at} of markers.values())if(screen==='world'&&range>.42)frame.map(el,at,true,false);else el.hidden=true
   if(crossed&&active&&screen==='world')caption()
 },civilization)
 const planet=view.connect(s,hit=>{if(active&&screen==='world'){choose(hit);sound.touch(picked?'pick':'back')}})
 // Saves from before free exploration already own a city without a place.
 for(const b of s.bases)b.at??=planet.landing()
 // Terrain was regenerated. Move a stranded city to the nearest firm ground.
 if(s.world!==WORLD){
   for(const b of s.bases)if(!planet.survey(b.at).build)b.at=planet.landing(b.at,true)
   s.world=WORLD
 }
 function place(){
   view.sync()
   for(const b of s.bases)if(!markers.has(b.id)){
     const el=document.createElement('div'),button=document.createElement('button')
     el.className='loc marker';el.hidden=true;button.innerHTML='<i></i>'+b.name
     button.onclick=()=>choose({type:'base',id:b.id})
     el.append(button);$('#reticles').append(el)
     markers.set(b.id,{el,at:{x:b.at[0],y:b.at[1],z:b.at[2]}})
   }
 }
 place()
 $('#sigil').innerHTML=civilization.emblem
 $('#brand b').textContent=civilization.name
 $('#mail').innerHTML=icon('mail')
 $('#settings').innerHTML=icon('tune')
 $('#settings').onclick=settings
 $('#mail').classList.remove('alert')
 $('#mail').insertAdjacentHTML('beforebegin','<button id="awards" class="metal" aria-label="任务与成就">'+icon('award')+'<em id="due" class="count" hidden></em></button>')
 $('#awards').onclick=()=>awards.open()
 $('#mail').ariaLabel='信箱'
 $('#mail').insertAdjacentHTML('beforeend','<em id="unread" class="count" hidden></em>')
 $('#mail').onclick=()=>mailbox.list()
 $('#dispatch').onclick=()=>screen!=='world'?show('world'):s.bases.length?command.hub():choose({type:'landing'})
 $('#dismiss').onclick=close
 $('#drawer').onclick=e=>{if(e.target===$('#drawer'))close()}
 function close(){$('#drawer').hidden=true}
 function dialog(title,actions,description=''){
   $('#subject').textContent=title
   $('#drawer').hidden=false
   $('#sheet').scrollTop=0
   $('#details').innerHTML=description?'<div class="copy">'+description+'</div>':''
   for(const [text,action,disabled] of actions){
     const button=document.createElement('button')
     button.textContent=text
     button.disabled=!!disabled
     button.onclick=()=>{close();action()}
     $('#details').append(button)
   }
 }
 const society=createSociety({colony,dialog,store})
 const awards=createAwards({colony,dialog,changed(){sound.touch('coin');store();draw()},seen(tab){toast.clear(tab)}})
 // Reminders never cover a flight, a raid or an open page.
 const toast=createToast({host:$('#hud'),icon:icon('award'),free:()=>active&&!flight&&!raid&&!assault&&$('#drawer').hidden,open:tab=>{awards.open(tab)}})
 const front=colony.front
 const command=createCommand({colony,dialog,announce,changed(){store();draw()},travel:{
   sail:()=>destinations(),bases:()=>directory(),alerts:()=>colony.available().length+Number(colony.battleDue()),openAlerts:alerts,goal,siege:storm,drill:()=>storm(null),duel,ring(){show('world');view.orbit();choose(null);announce('轨道环已合上');command.story()},close(){close();draw()}
 }})
 const mailbox=createMailbox({colony,dialog,store,travel(place){
   if(screen!=='world')show('world')
   if(place==='people')return society.people()
   // Open the build bar on a free plot of the roomiest city.
   const city=s.bases.filter(b=>b.type==='city').map(b=>({b,plot:roomy(b.id)})).sort((a,b)=>!!b.plot-!!a.plot)[0]
   if(!city)return
   view.focus(city.b.id,city.plot?.x??0,city.plot?.y??0,true)
   choose(city.plot?{type:'lot',base:city.b.id,...city.plot,want:{farm:8,home:1,work:2,care:3}[place]}:null)
   if(!city.plot)announce('城里没有空地了，可以升级建筑或建立新城市')
 }})
 const roomy=id=>[[0,0],[4,0],[-4,0],[0,4],[0,-4],[6,0],[-6,0],[0,7],[0,-7]].map(([x,y])=>snap(colony.inside(id),x,y,3.5)).find(Boolean)
 const builder=createBuilder({colony,view,act})
 function settings(){
   const actions=[[sound.on?'关闭音效':'开启音效',()=>announce(sound.flip()?'音效已开启':'音效已关闭')],[low?'开启动态画面':'切换省电模式',()=>{low=!low;view.economy(low);document.body.classList.toggle('eco',low)}]]
   if(active&&!flight&&!assault)actions.push(['返回标题页',onReturn])
   dialog('画面与操作',actions,'<p>单指拖动星球，双指缩放，双指扭转改变方向，双指上下移动调整俯仰。电脑用左键拖动、滚轮缩放、右键转向。点空地选择建造，点建筑升级或拆除。右上角取景框可隐藏面板。'+(persistent?'进度保存在本浏览器。':'当前环境仅支持本次会话。')+'</p>')
 }
 function report(){
   const [a,b]=colony.rates().map(v=>Math.round(v*600))
   const next=s.bases.length?['查看基地',directory]:['选择落点',()=>choose({type:'landing'})]
   dialog('文明简报',[next],
    '<p>每天挂机收入 '+a+' 金币、'+b+' 能源，1 天为现实 10 分钟。离线按一半计算，最多累计 8 小时。</p><p>金币主要来自每日任务、成就和出航探索。建造完工会带来新居民。居民越多，能源产得越快。</p><p>造出逐光号就能飞往外太空，采集晶矿，寻找星际生物和敌方据点。偶尔有敌机来犯，防空炮塔会自动迎击，不影响建设。</p>')
   if(colony.canGovern())warEntries()
 }
 // Alerts wait here for as long as the player likes. They never interrupt.
 function warEntries(){
   const box=document.createElement('div')
   box.className='copy'
   box.innerHTML='<div class="ledger">'+campaigns.filter(c=>s.story[c.id]).map(c=>'<span>'+c.name+'</span><b>'+(s.story[c.id]==='won'?'已获胜':'已放弃')+'</b>').join('')+'</div>'
   $('#details').append(box)
   for(const c of colony.available()){
     const b=document.createElement('button')
     b.textContent=warLabel(c)
     b.onclick=()=>{close();briefing(c.id)}
     box.after(b)
   }
 }
 const warLabel=c=>(c.kind==='raid'?'警报　':'可出征　')+c.name+(s.wars[c.id]?'　可重试':'')+'　查看战报　›'
 const line=v=>v.join('　/　')
 const loot=c=>amount(c.gold)+' 金币'
 const postLabel=t=>'敌方据点　'+colony.operation(t.id).name+'　可得 '+loot(colony.operation(t.id))+'　›'
 function cost(id){
   const c=colony.operation(id)
   if(c.plunder)return '失败只损失出击能源，可以再打。'+(s.policy.manual?'首次出击增加 5 点战争压力。':'')
   if(!s.policy.manual)return '默认均衡下不影响产出。'
   if(s.wars[id])return '压力已计入，重试不再增加。'
   const o=colony.outlook(id)
   return '稳定性 '+o.before.toFixed(1)+' → '+o.after.toFixed(1)+'，每天挂机收入少 '+Math.round(o.gold)+' 金币、'+Math.round(o.power)+' 能源，'+
     (o.minutes===null?'压力归零后仍差 '+o.gap.toFixed(1)+' 点。':o.minutes?'约 '+o.minutes+' 个和平分钟恢复。':'仍可正常生产。')
 }
 const lineup=list=>Object.entries(list).map(([type,n])=>craft[type].name+' '+n).join('、')
 function briefing(id){
   if(id===FIRST)return dialog('敌机来袭',[['迎战　›',()=>defend(FIRST)],['‹　暂时搁置',()=>{}]],
     '<p>一小队敌机正在城外集结。什么时候迎战由你决定，失败没有损失。</p><div class="ledger"><span>来敌</span><b>'+lineup(roster(FIRST))+'</b><span>防空炮塔</span><b>'+turrets()+' 座</b></div>')
   const c=colony.operation(id),fought=!!s.wars[id],home=c.kind==='raid'
   const row=(a,b)=>'<span>'+a+'</span><b>'+b+'</b>'
   dialog(c.name,[
     [home?'迎战　›':'出航　›',()=>home?defend(id):launch(id)],
     ...(fought&&!c.plunder?[['放弃战役',()=>concede(id)]]:[]),
     ['‹　暂时搁置',()=>{}]
   ],'<p>'+c.text+'</p><div class="ledger">'+(home?row('来敌',lineup(roster(id)))+row('防空炮塔',turrets()+' 座'):
       row('炮台耐久',line(c.hp.map(v=>v*5)))+row('炮台火力',line(c.fire))+row('逐光号火力',colony.firepower()))+
     row(home?'迎战费用':'出航费用',c.cost&&(c.plunder||!fought)?c.cost+' 能源':'无')+row(c.plunder?'可掠夺':'胜利奖励',loot(c))+'</div><p>'+cost(id)+'</p>')
 }
 const home=()=>s.bases[0],guard=()=>colony.inside(home().id).map(soldier)
 const turrets=()=>guard().filter(b=>b.kind===TURRET&&b.level).length
 function concede(id){
   const counts=s.policy.manual&&s.wars[id].counts
   dialog('放弃 '+campaign(id).name+'？',[['确认放弃',()=>{colony.abandon(id);store();show('world');announce('已放弃　'+campaign(id).name)}],['‹　返回',()=>briefing(id)]],
     '<p>没有奖励，这场战役不会再出现。'+(counts?'战争压力增加 5 点。':'')+(id==='harbor'?'两场远征也将无法开启。':id==='night'||id==='outpost'?'远征·母港也将无法开启。':'')+'</p>')
 }
 const baseOf=id=>colony.base(id)
 // Optional battles, gathered in one place.
 function alerts(){
   const past=campaigns.filter(c=>s.story[c.id])
   dialog('来袭与远征',[...(colony.battleDue()?[['警报　敌机来袭　›',()=>briefing(FIRST)]]:[]),...colony.available().map(c=>[warLabel(c),()=>briefing(c.id)]),['‹　指挥中心',command.hub]],
     '<p>都是可选的战斗，可以一直搁置，不影响建设和主线。</p>'+(past.length?'<div class="ledger">'+past.map(c=>'<span>'+c.name+'</span><b>'+(s.story[c.id]==='won'?'已获胜':'已放弃')+'</b>').join('')+'</div>':''))
 }
 function directory(){
   const count=b=>{const n=colony.inside(b.id).length;return n?n+' 座建筑':'空地'}
   dialog('基地与舰队',[...(colony.battleDue()?[['警报　敌机来袭　›',()=>briefing(FIRST)]]:[]),...colony.available().map(c=>[warLabel(c),()=>briefing(c.id)]),...colony.targets().map(t=>[postLabel(t),()=>briefing(t.id)]),
     ...s.bases.map(b=>[b.name+'　'+baseTypes[b.type].name+' · '+count(b),()=>choose({type:'base',id:b.id})]),
     ...(s.ships.length?[['舰队　'+s.ships.map(x=>ships[x.kind].name).join('、'),()=>show('fleet')]]:[]),
     ...(s.levels[LIFT]?[['轨道船坞　前往',()=>show('dock')]]:[]),['‹　指挥中心',command.hub]],
   (()=>{
     const up=colony.climb(),n=colony.cities(),max=colony.cityLimit(),next=cityLevels[Math.max(n,max)]
     return '<p>文明 Lv.'+up.now+'　'+(up.kinds?'建成一种新设施升一级（'+up.have+' / 7）':'发展点 '+up.have+' / '+up.need+'，达到后升到 Lv.'+(up.now+1))+'。</p><p>城市 '+n+' / '+max+(n<max?'　可以再建一座。':next?'　Lv.'+next+' 可以建立下一座。':'　已达上限。')+'飞船基地最多一座。</p><p>点城市或基地里的空地可以直接建造，点野外平地可以建立新城市或飞船基地。</p>'
   })())
 }
 // Where the ship can go. Free exploration is always on offer.
 function destinations(){
   const full=Math.max(0,colony.fullHolds()-colony.flown()),r=colony.route(),extra=sectors.reduce((n,x)=>n+colony.spare(x.id)*x.ore.price,0),kept=sectors.filter(x=>s.ores[x.id])
   dialog('出航',[...sectors.slice(0,s.charted).map(x=>{const no=colony.sailing(x.id);return [x.name+'　'+(no||x.cost+' 能源')+'　›',()=>approach(x)]}),
     ...(r?[['开通航线　'+r.next.name+'　'+r.from.ore.name+' '+r.have+' / '+r.need,()=>{if(colony.chart()){store();announce('新航线已开通　'+r.next.name)}destinations()},!r.ready]]:[]),
     ...(extra?[['出售多余矿物　+'+amount(extra)+' 金币',()=>{const gold=colony.sellOre();store();draw();announce('矿物已售出　+'+amount(gold)+' 金币')}]]:[]),
     ...colony.targets().map(t=>[postLabel(t),()=>briefing(t.id)]),
     ...colony.available().filter(c=>c.kind==='expedition').map(c=>[warLabel(c),()=>briefing(c.id)])],
   '<p>'+(bridge.touch?'用摇杆控制方向':'按住屏幕或用方向键控制方向')+'，武器自动开火。航行中可以随时切换俯视和第一人称。随时可以返航，带回全部收获。船体损毁会被拖回母星，只保留一半。</p><p>'+(full?'今天还有 '+full+' 次满载航行。':'今天的满载航行已用完，金币和能源按四分之一计算，矿物不受影响。')+(kept.length?'</p><p>矿物库存　'+kept.map(x=>x.ore.name+' '+s.ores[x.id]).join('　'):'')+'</p>')
   $('#details').insertAdjacentHTML('beforeend',codex())
 }
 function approach(x){
   const no=colony.sailing(x.id),power=colony.firepower(),row=(a,b)=>'<span>'+a+'</span><b>'+b+'</b>'
   dialog(x.name,[[no||'出航　›',()=>launch(null,x.id),!!no],['‹　返回',destinations]],'<p>'+x.text+'</p><div class="ledger">'+row('出航费用',x.cost+' 能源')+
     row('建议火力',x.power+(power<x.power?'　当前 '+power+'，偏低':'　当前 '+power))+row('专属矿物',x.ore.name)+row('图鉴',Object.keys(beasts).filter(k=>beasts[k].home===x.id&&s.codex[k]).length+' / '+Object.values(beasts).filter(b=>b.home===x.id).length)+'</div>'+
     (power<x.power?'<p>升级星港船台或建造磐石级可以提高火力。</p>':''))
 }
 const known=()=>Object.keys(beasts).filter(k=>s.codex[k]).length
 function codex(){
   return sectors.slice(0,s.charted).map(x=>'<h3>星际图鉴　'+x.name+'</h3><ul class="feats">'+
     Object.entries(beasts).filter(([,b])=>b.home===x.id).map(([id,b])=>s.codex[id]?'<li><b>'+b.name+'</b><span>已记录</span><small>'+b.text+'</small></li>':'<li><b>未知生物</b><span>首次记录 +'+amount(b.gift)+' 金币</span></li>').join('')+'</ul>').join('')
 }
 // Why a stretch of open country cannot take a new base, if it cannot.
 function obstacle(at){
   const found=planet.survey(at)
   if(found.reason)return found.reason
   if(s.bases.some(b=>angle(b.at,at)<SPACING))return '离现有城区太近'
   const blocks=s.rails.some(r=>{
     const a=baseOf(r.a).at,b=baseOf(r.b).at,x=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],l=Math.hypot(...x)
     return Math.abs((at[0]*x[0]+at[1]*x[1]+at[2]*x[2])/l)<.062&&angle(at,a)+angle(at,b)<angle(a,b)+.1
   })
   return blocks?'铁路从这里经过':''
 }
 // ---- Landmarks. The building being moved, if any, and the golden plots.
 let carry=null,gilt='',spots=[]
 function gild(){
   const id=raid||screen!=='world'?null:carry?.base??picked?.base??(picked?.type==='building'?colony.building(picked.id)?.base:picked?null:view.near())
   const list=id?colony.inside(id):[],key=id&&[id,carry?.id,carry?0:colony.buildOffers(id).map(o=>+!o.reason).join(''),...list.map(b=>[b.id,b.kind,b.level,b.x,b.y].join())].join(';')
   if(key!==gilt){gilt=key;spots=id?colony.hints(id,carry):[];view.gild(id?{base:id,spots}:null)}
 }
 const titleOf=kind=>landmarks[kind].secret&&!s.marks[kind]?'未知地标':landmarks[kind].name
 const chainName=chain=>chain.map(titleOf).join(' → ')
 function cheer(title,note){cheers.push([title,note]);if(!cheering)nextCheer()}
 function nextCheer(){
   document.querySelector('.cheer')?.remove();const c=cheers.shift();cheering=!!c;if(!c)return
   const el=document.createElement('div');el.className='cheer';el.setAttribute('role','status');el.innerHTML='<b></b><small></small>';el.children[0].textContent=c[0];el.children[1].textContent=c[1];$('#hud').append(el)
   setTimeout(nextCheer,cheers.length?1500:2300)
 }
 // Fusions and city steps: move the model, then sound and name each one.
 function celebrate(){
   const news=colony.takeNews();if(!news.length)return
   let wait=0;const chains=new Map();calm=Date.now()+7000
   for(const e of news)if(e.type==='fuse')chains.set(e.id,[...chains.get(e.id)??[],e])
   for(const chain of chains.values()){
     const time=view.fuse(chain[0].base,chain),beat=time?1360:0
     if(picked?.type==='building'&&chain.some(e=>e.used.some(u=>u.id===picked.id)))picked={type:'building',id:chain[0].id}
     chain.forEach((e,n)=>{
       if(time)setTimeout(()=>sound.touch('gather'),150+n*beat)
       setTimeout(()=>{sound.touch('fuse',n,e.kind===27);navigator.vibrate?.(30);cheer(landmarks[e.kind].name,(e.first?'首次建成　':'')+landmarks[e.kind].text)},(time?720:0)+n*beat)
     })
     wait=Math.max(wait,time*1000)
   }
   // Only the highest step of a city is worth a cheer.
   const steps=new Map(news.filter(e=>e.type==='tier').map(e=>[e.base,e]))
   for(const e of steps.values()){
     const t=cityTiers[e.tier];view.glory(e.base,wait/1000)
     setTimeout(()=>{sound.touch('tier');cheer(baseOf(e.base).name+'　升为'+t.name,'人口上限 +'+t.beds+'，每天 +'+t.gold+' 金币')},wait+200)
   }
   gilt='';store();draw()
 }
 function recipes(){
   const rows=Object.keys(landmarks).map(Number).map(k=>{const m=landmarks[k],n=s.marks[k],hide=m.secret&&!n,parts={};for(const p of m.parts)parts[p]=(parts[p]??0)+1
     return '<li><b>'+titleOf(k)+'</b><span>'+(n?'已合成 '+n+' 次':'未建成')+'</span><small>'+(hide?siteOf(m.parts[0]).name+' ＋ ？ ＋ ？　试着凑出来':Object.entries(parts).map(([p,c])=>siteOf(+p).name+(c>1?' ×'+c:'')).join(' ＋ ')+'<br>'+m.text)+'</small></li>'}).join('')
   const towns=s.bases.filter(b=>b.type==='city').map(b=>{const n=colony.glory(b.id),up=cityTiers[(b.tier??0)+1];return '<span>'+b.name+'　'+cityTiers[b.tier??0].name+'</span><b>繁荣 '+n+(up?'　'+up.name+' '+up.need:'')+'</b>'}).join('')
   dialog('地标配方',[['继续建造',()=>{}]],'<p>三座建筑挨在一起并符合配方，完工后就会合成地标。地标建在最后那座的位置，另外两块地空出来，原有的产出和人口都保留。城里金色的空地，再建一座就能凑成。</p><div class="ledger">'+towns+'</div><ul class="feats recipes">'+rows+'</ul>')
 }
 function choose(hit){
   if(carry&&hit?.type==='lot'&&hit.base===carry.base){
     const near=spots.find(p=>Math.hypot(p.x-hit.x,p.y-hit.y)<2),plot=near??snap(colony.inside(hit.base).filter(b=>b.id!==carry.id),hit.x,hit.y),id=carry.id
     colony.tick(Date.now())
     if(!plot||!colony.move(id,plot.x,plot.y)){sound.touch('deny');return}
     carry=null;gilt='';sound.touch('move');store();choose({type:'building',id});celebrate();payouts()
     return
   }
   carry=null
   if(hit?.type==='foe'){if(raid)raid.focus=hit.id;return}
   if(hit?.type==='base'){
     const b=baseOf(hit.id)
     view.focus(b.id,0,0,true)
     hit=colony.inside(b.id).length?null:{type:'lot',base:b.id,x:0,y:0}
   }
   if(hit?.type==='lot'){
     // A tap on a golden plot means exactly that plot and that building.
     if(gilt?.split(';')[0]!==String(hit.base)){picked=hit;gild()}
     const gold=hit.want===undefined&&spots.find(p=>Math.hypot(p.x-hit.x,p.y-hit.y)<2)
     const plot=gold?{x:gold.x,y:gold.y}:snap(colony.inside(hit.base),hit.x,hit.y)
     hit={type:'lot',base:hit.base,plot,want:hit.want??gold?.kind??(raid&&hit.base===home().id&&!turrets()?TURRET:undefined)}
   }
   if(hit?.type==='building'&&!colony.building(hit.id))hit=null
   if(hit?.type==='ground')hit={...hit,...planet.survey(hit.at),reason:obstacle(hit.at)}
   picked=hit??(s.bases.length?null:{type:'landing'})
   const b=picked?.type==='building'&&colony.building(picked.id)
   view.spot(b?{base:b.base,x:b.x,y:b.y}:picked?.plot?{base:picked.base,...picked.plot}:null)
   view.mark(picked?.type==='ground'?picked.at:null)
   $('#hud').classList.remove('hidden')
   draw()
 }
 // Orders from the build bar.
 function act(kind,value){
   colony.tick(Date.now())
   if(kind==='found'){
     const b=colony.found(value,picked.at)
     if(!b){sound.touch('deny');return draw()}
     sound.touch('place');place();announce(b.name+'　已建立')
     choose({type:'base',id:b.id})
   }else if(kind==='build'){
     const b=picked.plot&&colony.build(value,picked.base,picked.plot.x,picked.plot.y)
     if(!b){sound.touch('deny');return draw()}
     sound.touch('place');choose({type:'building',id:b.id})
   }else if(kind==='ship'){
     if(!colony.launch(value,picked.base)){sound.touch('deny');return draw()}
     sound.touch('upgrade');announce(ships[value].name+'　开始建造');draw()
   }else if(kind==='rail'){
     const from=picked.base,r=colony.connect(from,value)
     if(!r){sound.touch('deny');return draw()}
     sound.touch('place');place();announce('铁路开工　'+baseOf(from).name+' — '+baseOf(value).name);draw()
   }
   store()
 }
 function store(){
   if(!hasPlayed)return
   try{localStorage.setItem(storageKey,JSON.stringify(s))}catch{persistent=false}
 }
 function show(next){
   if(flight||assault)return
   close()
   screen=next
   for(const {el} of markers.values())el.hidden=true
   $('#hud').classList.remove('hidden')
   if(next==='world')view.setView(0)
   if(next==='fleet')view.setView(2)
   if(next==='dock')view.setView(1)
   $('#tools').hidden=false
   draw()
 }
 // ---- The small side story: enemy craft over the city, on the same map.
 function defend(id){
   if(raid||flight||assault)return
   if(id===FIRST)colony.beginWar(FIRST,'raid',true)
   else if(id!=='scout'){const no=colony.declare(id);if(no)return announce(no);store()}
   if(screen!=='world')show('world')
   raid=createRaid(id,guard())
   // The player is already looking at the city, so the scout starts close by.
   if(id==='scout')for(const f of raid.foes){f.x*=.45;f.y*=.45}
   carry=null;view.attack({base:home().id,raid})
   view.focus(home().id,0,0,true)
   choose(null)
 }
 function endRaid(){
   const {id,result}=raid,win=result==='win'
   raid=null;view.attack(null)
   if(id==='scout')announce('侦察机已击落　+'+amount(colony.repelScout())+' 金币')
   else if(id===FIRST){colony.endWar(FIRST);if(win)s.won=true;announce(win?'敌机已被击退':'敌机突破了防线，多建几座防空炮塔再试')}
   else{const c=campaign(id);colony.conclude(id,win);announce(win?c.name+'　获胜　+'+amount(c.reward[0])+' 金币':'敌机突破了防线，升级或增建防空炮塔后可以重试')}
   store();draw()
 }
 function armCity(){
   const plot=roomy(home().id)
   if(!plot)return announce('城里没有空地了，先拆除一座建筑')
   view.focus(home().id,plot.x,plot.y,true)
   choose({type:'lot',base:home().id,...plot,want:TURRET})
 }
 function raidCard(){
   const scout=raid.id==='scout',building=s.jobs.some(j=>j.type==='build'&&colony.building(j.target)?.kind===TURRET)
   if(scout)return card('曙光城　/　空域警报','侦察机入侵',turrets()?'炮塔正在追踪目标。':building?'炮塔即将完工，完工后自动开火。':'它正在城区上空侦察。造一座防空炮塔就能把它打下来，第一座免费。',
     turrets()||building?'':'建造炮塔',armCity,null)
   card('曙光城　/　防空',raid.id===FIRST?'敌机来袭':campaign(raid.id).name,'炮塔自动开火。点一架敌机可以集中火力，伤害提高一半。','增建炮塔',armCity,raid.shield)
 }
 // ---- Open space.
 function launch(id,area='belt'){
   if(raid)return announce('先处理城区上空的敌机')
   const op=id&&colony.operation(id),no=id?colony.declare(id):colony.sail(area)
   if(no)return announce(no)
   const calm=!op&&area==='belt'&&!s.voyages.any,scale=colony.depart()*(1+.5*(colony.arms()-1))
   s.voyages.any=1;store();close()
   flight={id,op,voyage:createVoyage({seed:1+Math.floor(Math.random()*2e9),power:colony.firepower(),op,scale,calm,sector:area,kit:front.kit(),mates:front.mates(colony.firepower())}),events:[],told:null}
   board()
 }
 // Into space, whatever the errand.
 function board(){
   screen='space';picked=null
   for(const {el} of markers.values())el.hidden=true
   $('#tools').hidden=true;$('#hud').classList.remove('hidden')
   sound.start();view.surface(flight);bridge.show(true,front.kit().skills);look(s.view??'above')
 }
 function duel(id){
   if(raid)return announce('先处理城区上空的敌机')
   const d=front.challenge(id)
   if(typeof d==='string')return announce(d)
   store();close()
   flight={id:null,op:null,duel:d,voyage:createVoyage({seed:1+Math.floor(Math.random()*2e9),power:colony.firepower(),sector:d.arena,duel:d.ships,kit:front.kit(),mates:front.mates(colony.firepower())}),events:[],told:null}
   board()
 }
 function homeward(){
   if(!flight)return
   const {voyage,id,duel:d}=flight,over=voyage.over
   if(d){
     const r=front.settleDuel(d,voyage.cleared)
     flight=null;sound.stop();bridge.show(false);document.body.classList.remove('inside');view.surface(null);screen='world';store()
     show('world');return command.duelResult(d,r)
   }
   if(id&&!voyage.cleared)colony.conclude(id,false)
   const got=colony.land(voyage)
   flight=null;sound.stop();bridge.show(false);document.body.classList.remove('inside');view.surface(null);screen='world';store()
   show('world')
   const row=(a,b)=>'<span>'+a+'</span><b>'+b+'</b>'
   dialog(over?'飞船被拖回母星':'航行归来',[['再次出航　›',destinations],['‹　返回母星',()=>{}]],
     (over?'<p>船体损毁，收获保留了一半。</p>':'')+'<div class="ledger">'+row('金币','+'+amount(got.gold))+row('能源','+'+amount(got.power))+(got.ore?row(sector(voyage.sector).ore.name,'+'+got.ore):'')+
     got.fresh.map(k=>row('首次记录　'+beasts[k].name,'+'+amount(beasts[k].gift))).join('')+'</div>')
 }
 function spaceCard(){
   if(flight.duel)return duelCard()
   const {voyage:v,op}=flight,prey=v.foes.find(f=>f.id===v.target)
   const song=v.foes.find(f=>beasts[f.kind]?.calm&&!f.done&&f.seen>0),beast=song??(prey?.kind!=='gun'&&prey)
   const area=sector(v.sector),{ship}=v,inside=v.view==='cockpit',close=(list,r)=>list.some(o=>Math.hypot(o.x-ship.x,o.y-ship.y)<r)
   const danger=close(v.wells,WELL.radius)?'黑洞正在拉扯飞船，全力飞离！':close(v.vents.filter(e=>heat(e,v.time)>VENT.warn),VENT.radius+1)?'热柱即将喷发，离开红圈！':''
   const text=v.over?'船体损毁，等待拖回母星。':danger?danger:song?inside?'减速跟在它旁边，正在记录。':'保持在光圈内，正在记录。':beast?beasts[beast.kind].text:prey?inside?'对准目标自动开火，边飞边打可以躲开炮弹。':'炮台正在瞄准你，横向移动可以躲开炮弹。':
     op&&!v.cleared?inside?'跟着橙色箭头找到据点，把炮台套进准星。':'雷达上的橙点是敌方炮台，全部摧毁即可获胜。':v.time<12?op||v.sector==='belt'?bridge.touch?(inside?'左手摇杆前后左右移动，右手摇杆转动机头。':'推动摇杆，飞船就朝那边飞。'):inside?'按住屏幕，机头就转向那边。航速在旁边调整，Q 和 E 左右平移。':'按住屏幕任意位置，飞船就朝那边飞。':area.text:'雷达上，绿点是'+area.ore.name+'，金色和青色是晶矿，蓝色大点是温和的生物。'
   card('收获　'+amount(v.cargo.gold)+' 金币　'+amount(v.cargo.power)+' 能源　'+area.ore.name+' '+v.cargo.ore,song?beasts[song.kind].name:beast?beasts[beast.kind].name:prey?(prey.main?'主炮':'副炮'):op?op.name+(v.cleared?'　已攻克':''):area.name,text,'返航',homeward,v.ship.hull)
 }
 function duelCard(){
   const {voyage:v,duel:d}=flight,left=v.foes.filter(f=>f.kind==='ace'),f=left.find(f=>f.id===v.target)??left[0],homing=v.missiles.some(m=>m.foe&&m.ship)
   card('星舰对战　敌舰 '+left.length+' / '+d.ships.length+(v.mates.length?'　僚舰 '+v.mates.filter(m=>m.hp>0).length:''),v.cleared?'胜利':v.over?'落败':f?.title??'',v.over||v.cleared?'正在返航。':homing?'导弹锁定了你，急转弯或用冲刺甩开。':f&&f.guard>0?'先打掉护盾。绕着它飞，别直线靠近。':'护盾已破，抓紧进攻。','撤离',homeward,f?100*f.hp/f.max:0)
 }
 // The story leads. Each goal knows where it is reached.
 function goal(g,c){
   const plot=(id,want)=>{const p=roomy(id);view.focus(id,p?.x??0,p?.y??0,true);choose(p?{type:'lot',base:id,...p,want}:null);if(!p)announce('这里没有空地了，可以升级建筑或另建城市')}
   const city=s.bases.filter(b=>b.type==='city').find(b=>roomy(b.id))??home(),dock=s.buildings.filter(b=>b.kind===PORT&&b.level).sort((a,b)=>b.level-a.level)[0]
   const [kind,id]=(g?.stat??'').split(':')
   close()
   if(kind==='story')return chapters.find(x=>x.duel===id)?command.duelBrief(id):command.briefing(id)
   if(kind==='modules')return command.refit()
   if(kind==='research'||kind==='routes')return command.lab()
   if(kind==='sieges'||kind==='stars')return command.rivals()
   if(kind==='rank')return command.duels()
   if(kind==='ring')return command.ring()
   if(kind==='scouted'||kind==='docks'||kind==='classes')return choose(null)
   if(kind==='people')return plot(city.id,1)
   if(kind==='built')return plot(city.id)
   if(kind==='cities'){announce('在城外选一块平地建立新城市');return portSite()}
   if(kind==='rails'){if(s.bases.length<2)return announce('需要两处基地');view.focus(home().id,0,0,true);return choose({type:'dock',base:home().id})}
   if(kind==='cruisers'||kind==='carrier'){
     const need=kind==='carrier'?3:2
     if(!dock)return plot(s.bases.find(b=>b.type==='port')?.id??home().id,PORT)
     view.focus(dock.base,dock.x,dock.y,true)
     if(dock.level<need){announce('先把星港船台升到 '+need+' 级');return choose({type:'building',id:dock.id})}
     return choose({type:'dock',base:dock.base})
   }
   if(kind==='wins'&&colony.targets()[0])return briefing(colony.targets()[0].id)
   destinations()
 }
 const hints={modules:'矿物在出航时采集。',ore:'绿色的晶体是矿物，返航时带回。',codex:'靠近温和的生物，或击败有敌意的。',flights:'随时可以返航，带回全部收获。',research:'研究按现实时间进行，离线也会继续。',wins:'每四小时发现一处据点。',bosses:'首领睡在星区深处，靠近会惊醒。',charted:'用上一个星区的矿物开通。',people:'多建栖居舱群，人口会自己增长。',cities:'新城市需要文明等级和金币。',cruisers:'需要二级星港船台。',carrier:'需要三级星港船台。',rails:'在基地的建造栏里选「铁路」。'}
 function storyCard(){
   const c=front.chapter()
   if(!c)return card('主线已完成','群星之间','对手、段位、城市和图鉴都还在继续。','指挥中心',command.hub,null)
   const tag='主线　第 '+(c.index+1)+' 章　'+c.title
   if(!c.open){const up=colony.climb();return card(tag,'文明 Lv.'+c.level+' 后继续',up.kinds?'每建成一种新设施升一级。':'发展点 '+up.have+' / '+up.need+'。建造、研究、改装、进攻和对战都能提升。','怎么升级',command.climb,up.share*100)}
   if(c.done)return card(tag,'目标完成','有新的消息。','查看',command.finish,100)
   const g=c.goals.find(g=>g.have<g.goal)
   card(tag,g.name,(g.goal>1?amount(g.have)+' / '+amount(g.goal)+'。':'')+(hints[g.stat]??''),'前往',()=>goal(g,c),100*c.goals.reduce((n,g)=>n+g.have/g.goal,0)/c.goals.length,false,['剧情',command.story])
 }
 // What to do next, whenever nothing is selected.
 function goalCard(){
   const now=front.chapter()
   if(now&&now.done||now?.index===1&&s.buildings.some(b=>b.kind===TURRET))return storyCard()
   const port=s.bases.find(b=>b.type==='port'),dock=s.levels[PORT],n=colony.inside(home().id).length
   if(s.ships.some(x=>x.kind===0))return storyCard()
   const steps=[n>=3,!!port,!!dock,false],i=steps.indexOf(false),need=i===1?colony.foundOffers().find(o=>o.type==='port'):i===3?colony.shipOffers(s.buildings.find(b=>b.kind===PORT&&b.level).base).find(o=>o.kind===0):null
   const job=s.jobs.some(j=>i===3?j.type==='ship':i===2&&colony.building(j.target)?.kind===PORT)
   const lack=need?.reason==='金币不足'?'还差 '+amount(Math.ceil(need.gold-s.gold))+' 金币，'+(colony.collectable()?'有任务奖励可以领取。':'建造和升级会达成成就。'):''
   if(lack&&!job&&colony.collectable())return card('造出第一艘飞船　'+(i+1)+' / 4',['','建立飞船基地','','建造逐光号'][i],lack,'领取奖励',()=>awards.open(),i*25)
   card('造出第一艘飞船　'+(i+1)+' / 4',['建造 3 座建筑','建立飞船基地','建造星港船台','建造逐光号'][i],
     job?'正在施工。':lack||['已建 '+n+' 座。聚光电站能为飞船供能。','在城外的平地上建立，'+amount(need?.gold??0)+' 金币。','船台是造船的地方。','造好就能飞往外太空探索。'][i],
     job?'':['选择空地','选址','前往基地','建造飞船'][i],[()=>{const p=roomy(home().id);view.focus(home().id,p.x,p.y,true);choose({type:'lot',base:home().id,...p})},portSite,
       ()=>{view.focus(port.id,0,0,true);choose({type:'lot',base:port.id,...roomy(port.id)??{x:0,y:0}})},()=>{const b=s.buildings.find(b=>b.kind===PORT&&b.level).base;view.focus(b,0,0,true);choose({type:'dock',base:b})}][i],i*25,false,['剧情',command.story])
 }
 // The closest open, buildable ground outside the city.
 function portSite(){
   const from=home().at
   for(const far of [.2,.26,.34,.45,.6,.8])for(let i=0;i<16;i++){
     const a=i*Math.PI/8,at=step(from,Math.cos(a)*far,Math.sin(a)*far)
     if(planet.survey(at).build&&!obstacle(at)){view.fly(at,.16);return choose({type:'ground',at})}
   }
   announce('附近没有合适的平地，请在星球上另选一处')
 }
 // ---- An assault on a base, or a drill at home.
 function storm(id){
   if(raid||flight||assault)return announce('先结束眼前的战斗')
   const siege=id?front.besiege(id):front.drill()
   if(typeof siege==='string')return announce(siege)
   const r=id&&front.target(id)
   siege.fresh=[];store();close()
   assault={id,siege,drill:!id,name:id?r.name:'防守演习',pick:Object.keys(siege.left).find(k=>siege.left[k]),bearing:Math.random()*6.28,told:false}
   screen='siege';picked=null;for(const {el} of markers.values())el.hidden=true
   $('#tools').hidden=true;$('#hud').classList.remove('hidden');document.body.classList.add('storm')
   sound.start();view.surface(assault);draw()
 }
 function endStorm(){
   if(!assault)return
   const {id,siege,drill}=assault,r=drill?null:front.settleSiege(id,siege)
   assault=null;sound.stop();document.body.classList.remove('storm');view.surface(null);screen='world';store()
   show('world');command.siegeResult(r,drill&&siege)
 }
 // One bar holds every order: craft to land, support to call, and a way out.
 function siegeCard(){
   const g=assault.siege,a=$('article'),left=Math.max(0,Math.ceil(LIMIT-g.time)),kinds=Object.entries(units).filter(([k])=>k in g.left),helps=Object.entries(supports).filter(([k])=>g.support[k]||assault['had'+k])
   for(const [k] of helps)assault['had'+k]=true
   const key='siege'+assault.name+kinds.map(k=>k[0]).join()+helps.map(k=>k[0]).join()+assault.drill
   if(a.dataset.key!==key){
     $('#plate').hidden=false;a.classList.add('build');a.dataset.key=key
     a.innerHTML='<header class="fight"><b class="stars"></b><span class="share"></span><span class="left"></span><button class="quit">'+(assault.drill?'结束演习':'撤退')+'</button></header><div class="orders">'+(assault.drill?'':
       kinds.map(([k,u])=>'<button data-unit="'+k+'"><b>'+u.name+'</b><i></i></button>').join('')+helps.map(([k,u])=>'<button class="help" data-unit="'+k+'"><b>'+u.name+'</b><i></i></button>').join(''))+'</div><p class="tip"></p>'
     a.querySelector('.quit').onclick=()=>{if(!g.started&&!assault.drill)g.result='loss';else retreat(g)}
     a.querySelectorAll('[data-unit]').forEach(b=>b.onclick=()=>{assault.pick=b.dataset.unit;siegeCard()})
   }
   const set=(q,v)=>{const e=a.querySelector(q);if(e.textContent!==v)e.textContent=v}
   set('.stars','★'.repeat(g.stars)+'☆'.repeat(3-g.stars));set('.share','摧毁 '+Math.round(g.share*100)+'%');set('.left',g.started?left+' 秒':'准备')
   a.querySelectorAll('[data-unit]').forEach(b=>{const k=b.dataset.unit,n=g.left[k]??g.support[k]??0;b.disabled=!n;b.setAttribute('aria-pressed',assault.pick===k);const i=b.lastChild;if(i.textContent!=='×'+n)i.textContent='×'+n})
   const help=supports[assault.pick]
   set('.tip',assault.drill?'电脑正在进攻你的第一座城市。':help?help.text+'。点基地里的目标。':g.started?units[assault.pick]?.text+'。按住可以连续投放。':'点光圈的任意方向投放编队，第一架落地后开始计时。')
 }
 let hold=null,lastDrop=0
 function order(e){
   const g=assault?.siege;if(!g||assault.drill||g.result||!$('#drawer').hidden)return
   const at=view.ground(e.clientX,e.clientY);if(!at)return
   if(supports[assault.pick]){if(e.type==='pointerdown'&&!call(g,assault.pick,at.x,at.y)&&!g.started)announce('先投放一架再呼叫支援')}
   else{deploy(g,assault.pick,at.x,at.y);lastDrop=performance.now()}
   const kinds=[...Object.keys(g.left)]
   if(!(g.left[assault.pick]??g.support[assault.pick]))assault.pick=kinds.find(k=>g.left[k])??Object.keys(g.support).find(k=>g.support[k])??assault.pick
   siegeCard()
 }
 $('canvas').addEventListener('pointerdown',e=>{if(!assault)return;hold=e.pointerId;order(e)})
 $('canvas').addEventListener('pointermove',e=>{if(assault&&hold===e.pointerId&&!supports[assault.pick]&&performance.now()-lastDrop>130)order(e)})
 for(const n of ['pointerup','pointercancel'])$('canvas').addEventListener(n,()=>{hold=null})
 const bridge=createBridge({canvas:$('canvas'),view,active:()=>active&&!!flight&&$('#drawer').hidden,toggle(){look(s.view==='cockpit'?'above':'cockpit')},upright(){announce('横过手机，双手操作更清楚')}})
 // The choice of view is remembered for the next flight.
 function look(name){
   s.view=name;if(!flight)return
   flight.voyage.view=name;bridge.view(name);document.body.classList.toggle('inside',name==='cockpit');store();draw()
 }
 // Raids and flights move in real time. Dialogs hold them still.
 function pulse(now){
   requestAnimationFrame(pulse)
   // Slow frames take several small steps, so the pace never depends on the device.
   const span=Math.min(.4,(now-lastPulse)/1000),steps=Math.ceil(span/.04),dt=span/steps;lastPulse=now
   if(!active||!$('#drawer').hidden||document.body.classList.contains('hold'))return sound.idle()
   if(assault){
     const g=assault.siege
     for(let i=0;i<steps;i++){if(assault.drill)autopilot(g,assault.bearing);stepSiege(g,dt);g.fresh.push(...g.events);sound.field(g.events);g.events=[]}
     view.refresh();siegeCard()
     if(g.result&&!assault.told){assault.told=true;setTimeout(endStorm,1100)}
     return
   }
   if(flight){
     const v=flight.voyage
     if(v.over)return sound.idle()
     const input=bridge.input(),news=[]
     for(let i=0;i<steps;i++){stepVoyage(v,input,dt);news.push(...v.events);v.events=[]}
     sound.fly(v,news);flight.events.push(...news);bridge.draw(v,now);view.refresh()
     for(const e of news){
       if(e.type==='found'&&!s.codex[e.kind])announce('发现新生物　'+beasts[e.kind].name)
       if(e.type==='song')announce('记录完成　+'+amount(e.gold)+' 金币')
       if(e.type==='cleared'&&flight.duel){draw();setTimeout(homeward,1500)}
       else if(e.type==='cleared'){colony.conclude(flight.id,true);store();announce(flight.op.name+'　已攻克　+'+loot(flight.op))}
     }
     if(v.over){draw();setTimeout(homeward,1300)}
   }else if(raid&&screen==='world'){
     for(let i=0;i<steps;i++)stepRaid(raid,guard(),dt)
     view.refresh()
     if(raid.result)endRaid()
   }
 }
 requestAnimationFrame(pulse)
 function toggle(){ $('#hud').classList.toggle('hidden') }
 for(const [name,title,fn] of [['eye','隐藏或显示',toggle],['aim','全景',()=>{if(screen==='world'){view.orbit();if(s.bases.length)choose(null)}else view.reset()}],['plus','放大',()=>view.zoom(.7)],['minus','缩小',()=>view.zoom(1.42)]]){
   const b=document.createElement('button')
   b.className='metal';b.id=name;b.ariaLabel=title;b.innerHTML=icon(name);b.onclick=fn
   $('#tools').append(b)
 }
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'){close();$('#hud').classList.remove('hidden')}
 })
function card(tag,name,description,button,action,progress,disabled=false,...extras){
   $('#plate').hidden=false;$('article').classList.remove('build')
   const key=[name,button,disabled,screen,picked?.id,...extras.map(e=>e?.[0])].join('/')
   if($('article').dataset.key!==key){
     $('article').dataset.key=key
     $('article').innerHTML='<div class="info"><div><small></small><h2>'+name+'</h2></div>'+(button?'<button class="primary">'+button+'</button>':'')+'</div><div class="hint"></div>'+extras.filter(Boolean).map(e=>'<button class="extra">'+e[0]+'　›</button>').join('')+'<div class="progress"><i></i></div>'
     if(button)$('article .primary').disabled=disabled
   }
   $('article small').textContent=tag
   $('article .hint').textContent=description
   $('.progress').hidden=progress===null
   $('.progress i').style.width=progress+'%'
   if(button)$('article .primary').onclick=action
   document.querySelectorAll('article .extra').forEach((b,i)=>b.onclick=extras.filter(Boolean)[i][1])
 }
 // The base being looked at, for the page title.
 const here=()=>{const id=picked?.base??(picked?.type==='building'?colony.building(picked.id)?.base:view.near());return colony.base(id)}
 function caption(){
   const near=range<CITY*4&&screen==='world',count=colony.built()
   $('#caption small').textContent=s.epoch==null||screen==='space'||screen==='siege'?'':date(today(s.epoch,s.last))
   $('#caption h1').textContent=screen==='world'?(near&&here()?.name||civilization.home):({fleet:'逐光号',dock:'轨道船坞',siege:assault?.name,space:flight?.duel?.name??flight?.op?.name??sector(flight?.voyage.sector??'belt').name})[screen]
   $('.legend').textContent=screen==='siege'?'':screen==='space'?'船体 '+Math.ceil(flight.voyage.ship.hull)+'%'+(flight.voyage.kit.guard?' · 护盾 '+Math.ceil(flight.voyage.ship.guard):''):raid?'敌机 '+remaining(raid)+' 架'+(raid.id==='scout'?'':' · 护盾 '+raid.shield+'%'):!s.bases.length?'未开发世界 · 等待选址':near&&here()?.type==='city'&&here().tier?rank(here()):count===0?'落点已确认 · 等待开工':s.bases.length>1?s.bases.length+' 处基地'+(s.rails.length?' · '+s.rails.length+' 条铁路':''):count<5?'前哨基地':'联邦都市'
 }
 function draw(){
   view.refresh();gild()
   const level=colony.level(),count=colony.built()
   $('#brand small').textContent='LV.'+level
   $('.meter').style.setProperty('--completed',(level<8?(level-1)/7:colony.climb().share)*100+'%')
   const values=[s.people+'/'+colony.beds(),Math.floor(s.gold),Math.floor(s.power),Math.floor(colony.larder())]
   if(!$('#resources').children.length)$('#resources').innerHTML=['人口','金币','能源','食物'].map((v,i)=>'<button aria-label="'+v+'">'+ledger[i]+'<span></span></button>').join('')
   document.querySelectorAll('#resources button').forEach((b,i)=>{
     b.lastChild.textContent=i?amount(values[i]):values[i]
     b.onclick=[society.people,report,report,society.food][i]
   })
   caption();$('nav').hidden=true;$('#dispatch').hidden=screen==='space'||screen==='siege'
   const waiting=colony.unread()
   $('#unread').hidden=!waiting;$('#unread').textContent=waiting
   const due=colony.collectable()
   $('#due').hidden=!due;$('#due').textContent=due;$('#awards').ariaLabel='任务与成就'+(due?'，'+due+' 个奖励可领取':'')
   const alert=colony.available()[0]
   $('#dispatch').textContent=screen!=='world'?'‹　返回母星':!s.bases.length?'选择第一座城市的落点　›':(alert?(alert.kind==='raid'?'警报　':'可出征　')+alert.name:'指挥中心')+'　　'+(s.jobs.length?'施工 '+s.jobs.length+' 项':'点空地建造')+'　›'
   if(screen==='space')spaceCard()
   else if(screen==='siege')siegeCard()
   else if(screen==='fleet'){
     card('联邦舰队　/　'+s.ships.length+' 艘','逐光号',s.ships.map(x=>ships[x.kind].role+' '+ships[x.kind].name).join('、'),'自由检视',view.inspect,null,false,!colony.sailing()&&['出航探索',()=>{show('world');destinations()}])
   }else if(screen==='dock'){
     card('轨道工业　/　已开启','轨道船坞','查看升降机所在的基地。','前往基地',()=>{show('world');choose({type:'base',id:s.buildings.find(b=>b.kind===LIFT)?.base??s.bases[0].id})},null)
   }else if(picked?.type==='landing'){
     card('曙光城　/　选址','选择落点','拖动并放大母星，点选一片平坦陆地。也可以直接使用推荐落点。','推荐落点',()=>{
       const at=planet.landing()
       view.fly(at,.16);choose({type:'ground',at})
     },null)
   }else if(picked?.type==='ground'){
     const {kind,height,reason}=picked,metres=height?'海拔 '+Math.round(height*160000)+' 米':'海平面'
     const offers=reason?[]:colony.foundOffers()
     if(offers.length)builder.open({key:'ground'+picked.at,title:kind,note:metres+'　地势平坦，可以建立新的基地',tabs:[{id:'found',name:'建立基地',offers}]},plate)
     else card('地表　/　'+metres,kind,(reason||'基地数量已达上限')+'。',s.bases.length?null:'推荐落点',s.bases.length?null:()=>choose({type:'landing'}),null)
   }else if(picked?.type==='lot'||picked?.type==='dock')buildBar()
   else if(picked?.type==='relic'){
     const r=planet.relics[picked.id]
     card('地表　/　遗迹',r.name,r.text,'靠近',()=>view.fly(r.at,.034),null)
   }else if(picked?.type==='building')buildingCard()
   else if(raid)raidCard()
   else if(s.bases.length)goalCard()
   else $('#plate').hidden=true
 }
const plate=()=>{$('#plate').hidden=false;const a=$('article');a.classList.add('build');a.dataset.key='build';return a}
 const rank=b=>{const up=cityTiers[(b.tier??0)+1];return cityTiers[b.tier??0].name+' · 繁荣 '+colony.glory(b.id)+(up?' / '+up.need:'')}
 function buildBar(){
   const b=baseOf(picked.base),lot=picked.type==='lot'
   const tabs=[]
   if(lot&&picked.plot)tabs.push({id:'build',name:b.type==='city'?'城市建筑':'基地设施',// A building asked for in a letter comes first.
     offers:colony.buildOffers(b.id).map(o=>{if(b.type!=='city')return o;const p=colony.preview(o.kind,b.id,picked.plot.x,picked.plot.y);return {...o,gain:p.gain,fuses:chainName(p.chain)}}).sort((x,y)=>(y.kind===picked.want)-(x.kind===picked.want)||!!y.fuses-!!x.fuses)})
   tabs.push({id:'ship',name:'飞船',offers:colony.shipOffers(b.id)},{id:'rail',name:'铁路',offers:colony.railOffers(b.id)})
   const shown=tabs.filter(t=>t.offers.length)
   if(!shown.length)return card(baseTypes[b.type].name,b.name,lot?'这里放不下新的建筑，换一块更宽的空地。':'目前没有可建造的飞船。',null,null,null)
   builder.open({key:[picked.type,b.id,picked.want].join(),title:b.name,note:lot&&!picked.plot?'这里放不下建筑':b.type==='city'?rank(b):'金币 '+amount(s.gold),aside:b.type==='city'&&['地标配方',recipes],tabs:shown,prefer:lot?null:'ship'},plate)
 }
 function buildingCard(){
   const b=colony.building(picked.id)
   if(!b)return choose(null)
   const site=siteOf(b.kind),p=colony.upgradeOffer(b.id),base=baseOf(b.base),town=base.type==='city'
   if(carry)return card(base.name+'　/　搬迁','把'+site.name+'搬到哪里？','点一块空地，花费 '+amount(colony.moveCost(b.id))+' 金币。'+(spots.length?'金色的位置能凑成地标。':''),'取消',()=>{carry=null;draw()},null)
   const peers=colony.inside(b.base),ties=town?around(b,peers).map(o=>[siteOf(o.kind).name,bond(b.kind,o.kind)]).filter(t=>t[1]):[]
   const detail=site.bonus+(town?'。繁荣 '+worth(b,peers)+(ties.length?'（'+ties.map(([n,v])=>n+' '+(v>0?'+':'')+v).join('，')+'）':''):''),chain=town?colony.mergeable(b.id):[],fee=colony.moveCost(b.id)
   const extras=[b.kind===PORT&&b.level&&colony.shipOffers(b.base).length&&['建造飞船',()=>{picked={type:'dock',base:b.base};draw()}],
     b.kind===LIFT&&b.level&&['前往轨道船坞',()=>show('dock')],
     chain.length&&['合成　'+chainName(chain),()=>{if(colony.merge(b.id)){celebrate();payouts()}}],
     !p.job&&s.gold>=fee&&['搬迁',()=>{carry=b;draw()}],
     !p.job&&['拆除',()=>sell(b)],town&&['地标配方',recipes]]
   if(p.job){
     const k=(s.last-p.job.start)/(p.job.end-p.job.start)
     return card((b.level?'升级中':'施工中')+'',site.name,detail,null,null,100*k,false,...extras)
   }
   card(base.name+'　Lv.'+b.level+(b.level<3?'　'+amount(p.gold)+' 金币'+(p.settlers?' · 完工 +'+p.settlers+' 人口':''):''),site.name,detail,
     p.reason||'升级',()=>{colony.tick(Date.now());sound.touch(colony.upgrade(b.id)?'upgrade':'deny');store();draw()},b.level/3*100,!!p.reason,...extras)
 }
 function sell(b){
   const gold=colony.salvage(b.id)
   dialog('拆除'+siteOf(b.kind).name+'？',[['确认拆除',()=>{colony.demolish(b.id);sound.touch('remove');store();choose(null)}],['‹　返回',()=>{}]],'<p>返还 '+amount(gold)+' 金币。这座建筑的产出和岗位会消失，文明等级不变。原地重建不会再带来新居民。</p>')
 }
 const earned=jobs=>{const n=jobs.reduce((n,j)=>n+(j.people??0),0);return n?'　+'+n+' 人口':''}
 const finished=jobs=>jobs.map(j=>j.type==='research'?j.name:j.type==='ship'?ships[j.target].name:j.type==='rail'?'铁路':j.name).join(' · ')
 function advance(){
   if(!active)return
   const slots=colony.cityLimit(),now=Date.now(),completed=colony.tick(now)
   celebrate()
   if(colony.cityLimit()>slots)announce('文明 Lv.'+colony.level()+'　可以建立第 '+colony.cityLimit()+' 座城市')
   if(completed.length||now-lastSave>5000){store();lastSave=now}
   if(!raid&&screen==='world'&&!cheering&&now>calm&&colony.scoutDue()){defend('scout');announce('警报　一架侦察机闯入城区上空')}
   // Hand the bottom card back to the next goal until the first ship flies.
   if(!s.ships.length&&completed.some(j=>j.type==='build'&&picked?.id===j.target&&!isLandmark(colony.building(j.target)?.kind)))choose(null)
   if(completed.some(j=>j.type==='ship'&&j.target===0))choose(null)
   const learned=completed.filter(j=>j.type==='research'),works=completed.filter(j=>j.type!=='research')
   if(learned.length)announce('研究完成　'+learned.map(j=>j.name).join('、'))
   command.tick()
   if(completed.length)sound.touch('done')
   if(works.length)announce('完工　'+finished(works)+earned(works))
   payouts()
   const key=[Math.floor(now/1000),completed.length,raid?.shield].join('/')
   if(key!==lastFrame){draw();lastFrame=key}
 }
 setInterval(advance,250)
 addEventListener('pagehide',store)
 return {view,sound,settings,hasSave:!!saved,pause(){active=false;store();$('#hud').hidden=true;view.title(true)},
   resume(exit){
     onReturn=exit;active=true;$('#hud').hidden=false;view.title(false)
     if(!hasPlayed){s.last=Date.now();hasPlayed=true}
     const day=today(s.epoch,s.last),people=s.people,done=colony.tick(Date.now()),days=today(s.epoch,s.last)-day
     if(days>2)announce('离开了 '+days+' 天　人口 +'+(s.people-people)+(done.length?'　完工 '+done.length+' 项'+earned(done):''))
     else if(done.length)announce('离线完工　'+finished(done)+earned(done))
     const marks=colony.takeNews().filter(e=>e.type==='fuse');if(marks.length)announce('合成地标　'+marks.map(e=>landmarks[e.kind].name).join('、'))
     payouts()
     if(!assault)show(screen==='space'?'world':screen)
     if(!s.bases.length)choose({type:'landing'})
   }}
}
