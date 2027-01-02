import {createColony,sites,siteOf,ships,zones,localEffect,baseTypes,cityLevels,storageKey,PORT,LIFT,SPACING,ROOM} from './colony.js'
import {snap} from './layout.js'
import {landmarks,isLandmark,cityTiers,around,bond,worth,soldier} from './fusion.js'
import {packMarkers} from './markers.js'
import {createBuilder} from './builder.js'
import {campaigns,campaign,FIRST} from './campaigns.js'
import {createRaid,stepRaid,remaining,roster,craft,TURRET} from './invasion.js'
import {createVoyage,stepVoyage,beasts,VOYAGE,VENT,WELL,heat} from './voyage.js'
import {sectors,sector} from './sectors.js'
import {contracts,reward,lanes,planFor} from './contracts.js'
import {inSpace,nextView,views} from './pilot.js'
import {trainingVoyage,trainingRoom} from './training.js'
import {createBridge} from './bridge.js'
import {qualities} from './frameBudget.js'
import {createSound} from './sound.js'
import {WORLD,angle} from './terrain.js'
import {createSociety} from './society.js'
import {createMailbox} from './mailbox.js'
import {createAwards} from './awards.js'
import {createToast} from './toast.js'
import {createCommand} from './command.js'
import {createPersonnel,portrait,manifest} from './personnel.js'
import {officer} from './officers.js'
import {tactics} from './tactics.js'
import {chapters,lines} from './story.js'
import {stepBattle,finishBattle,health,classes,LIMIT as CLASHTIME} from './armada.js'
import {units,supports,stepSiege,deploy,call,retreat,autopilot,LIMIT} from './siege.js'
import {FULLDUELS} from './rivals.js'
import {amount,balance} from './format.js'
import {date,today} from './calendar.js'
import {symbols,icon,ledger} from '../glyphs.js'

const CITY=.075
export function createCampaign({civilization,createView}){
 const $=s=>document.querySelector(s)
 document.body.insertAdjacentHTML('afterbegin',symbols)
 document.body.classList.add('campaign')
 const unlimited=document.documentElement.hasAttribute('data-unlimited')
 const scenario=unlimited&&['/sea','/coast'].includes(location.pathname)?location.pathname.slice(1):null
 const slot=unlimited?storageKey+'.playtest'+(scenario?'.'+scenario:''):storageKey
 if(unlimited)$('#launch .launchFoot span').textContent='∞ 无限资源 · '+(scenario?zones[scenario].name:'独立')+'测试档'
 let saved=null,persistent=true
 try{saved=JSON.parse(localStorage.getItem(slot)??(unlimited&&!scenario?localStorage.getItem(storageKey):null))}catch{persistent=false}
 const colony=createColony(saved,Date.now(),scenario?75:1+Math.floor(Math.random()*2147480000),{unlimited}),s=colony.state
 // The choice is kept apart from the colony, so the landmark city shares it.
 let hush=null;try{hush=localStorage.getItem('lux.mute')}catch{/* This visit only. */}
 const sound=createSound({on:hush===null?!s.mute:hush!=='1'})
 sound.listen()
 sound.flip=()=>{sound.set(!sound.on);try{localStorage.setItem('lux.mute',sound.on?'0':'1')}catch{/* This visit only. */}return sound.on}
 let hasPlayed=!!saved,active=false,quality='auto',screen='world',onReturn
 // What the player tapped. Controls appear for a selection and leave with it.
 let picked=null,range=9,lastBase=null
 // raid is an attack on the city map. flight is a ship out in open space.
 let lastSave=0,lastFrame='',raid=null,flight=null,assault=null,lastPulse=0
 const notice=document.createElement('output')
 notice.id='completion'
 notice.hidden=true
 $('#hud').append(notice)
 // Messages queue up, so none hides another.
 const messages=[],cheers=[]
 let cheering=false
 let speaking=false,speechTimer
 function speak(){
   // A new landmark has the stage to itself for a moment.
   if(cheering&&messages.length){speaking=true;notice.hidden=true;speechTimer=setTimeout(speak,300);return}
   speaking=messages.length>0
   notice.hidden=!speaking
   if(!speaking)return
   notice.textContent=messages.shift()
   speechTimer=setTimeout(speak,messages.length?1500:2600)
 }
 function clearNotices(){
   clearTimeout(speechTimer);messages.length=0;speaking=false;notice.hidden=true
 }
 function announce(text){
   messages.push(text)
   if(!speaking)speak()
 }
 function payouts(){
   const list=colony.takeFinished()
   const subsidy=list.find(x=>x.type==='grant')
   if(subsidy)announce('启航补贴　+'+amount(subsidy.gold)+' 金币')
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
   if(markers.size)mapBases(frame)
   if(active&&screen==='world'){
     const base=range<CITY*4?view.near():null
     if(crossed||base!==lastBase){lastBase=base;caption()}
   }
 },civilization)
 function qualityMode(name){
   quality=Object.hasOwn(qualities,name)?name:'auto'
   view.quality(quality);document.body.classList.toggle('eco',quality==='eco')
 }
 try{const stored=localStorage.getItem('lux.quality');if(stored)qualityMode(stored)}catch{}
 const planet=view.connect(s,hit=>{if(active&&screen==='world'){choose(hit);sound.touch(picked?'pick':'back')}})
 planet.restoreBases(s.bases,SPACING,s.world!==WORLD)
 s.world=WORLD
 function mapBases(frame){
   const points=[]
   for(const m of markers.values()){
     m.shown=false
     if(screen!=='world'||range<=.3)continue
     const pos=frame.locate(view.seat(m.base.id)??m.at)
     // Below the city and centred, so the label never covers it.
     if(pos)points.push({...pos,x:pos.x-38,y:pos.y+20+.8*view.extent(m.base.id),m})
   }
   for(const {x,y,members} of packMarkers(points,innerWidth,innerHeight)){
     const m=members[0].m
     m.shown=true;m.group=members
     m.el.style.transform='translate3d('+x+'px,'+y+'px,0)'
     const label=members.length>1?members.length+' 处基地 ›':m.base.name
     if(m.text.data!==label)m.text.data=label
   }
   for(const m of markers.values())if(m.el.hidden===m.shown)m.el.hidden=!m.shown
 }
 function place(){
   view.sync()
   for(const b of s.bases)if(!markers.has(b.id)){
     const el=document.createElement('div'),button=document.createElement('button')
     const text=document.createTextNode(b.name)
     const m={el,text,base:b,at:{x:b.at[0],y:b.at[1],z:b.at[2]}}
     el.className='loc marker';el.hidden=true
     button.append(document.createElement('i'),text)
     button.onclick=()=>{
       if(m.group.length===1)return choose({type:'base',id:b.id})
       dialog('附近基地',m.group.map(({m:{base}})=>[base.name+'　'+baseTypes[base.type].name+' · '+colony.inside(base.id).length+' 座建筑　›',()=>choose({type:'base',id:base.id})]))
     }
     el.append(button);$('#reticles').append(el)
     markers.set(b.id,m)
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
   if(flight)bridge.release()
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
   plan:approach,shipyard:()=>goal({stat:s.levels[PORT]?'classes':'docks'}),
   personnel:()=>personnel.open(),sail:()=>destinations(),bases:()=>directory(),daily:()=>awards.open(),alerts:()=>colony.available().length+Number(colony.battleDue()),openAlerts:alerts,goal,siege:storm,clash,drill:()=>storm(null),duel,ring(){show('world');view.orbit();choose(null);announce('轨道环已合上');command.story()},close(){close();draw()}
 }})
 const personnel=createPersonnel({colony,dialog,changed(){store();draw()},sound,hub:command.hub,awards:()=>awards.open()})
 // Direct access stays in the same place even if a raid alert is waiting.
 const dockBar=document.createElement('div')
 dockBar.id='dockBar'
 $('#dispatch').before(dockBar)
 dockBar.append($('#dispatch'))
 dockBar.insertAdjacentHTML('beforeend','<button id="roster" aria-label="指挥官"><span></span>指挥官<em class="count" hidden></em></button><button id="sail">出航</button>')
 $('#roster').onclick=()=>personnel.open()
 $('#sail').onclick=destinations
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
 const roomy=id=>{if(colony.full(id))return;for(const [x,y] of [[0,0],[4,0],[-4,0],[0,4],[0,-4],[6,0],[-6,0],[0,7],[0,-7],[8,8],[-8,8],[8,-8],[-8,-8],[11,0],[-11,0],[0,11],[0,-11]]){const p=snap(colony.inside(id),x,y,3.5,colony.edge(id));if(p)return p}}
 const builder=createBuilder({colony,view,act})
 function flightStats(){
   const report=view.frameStats(),canvas=$('canvas')
   const detail=!report||report.count<15?'继续飞行几秒，暂停后可查看帧率。':
     '最近 '+report.count+' 帧平均 '+report.fps+' 帧/秒　·　帧间隔 P95 为 '+report.p95+' ms'+
     '<br>每帧平均 '+report.calls+' 次绘制、'+report.triangles+' 个三角形'
   return '<details class="frameReport"><summary>飞行性能</summary><p>'+detail+
     '<br>当前渲染分辨率 '+canvas.width+' × '+canvas.height+'</p></details>'
 }
 function settings(){
   const actions=[[sound.on?'关闭音效':'开启音效',()=>{sound.flip();settings()}]]
   const guide=flight?'<p>追逐和驾驶舱共用立体飞行。左摇杆前后移动和侧移，右摇杆转向。侧移中冲刺可翻滚闪避，青色小圆标记实际滑行方向。俯视时只需一个摇杆。瞄准后自动开火，制动可急停。开启航向辅助后，向前推左杆会转向委托目标。用右杆随时接管。讨伐和战斗需要手动瞄准。</p><p>电脑用 W / S 切换航速，方向键瞄准，Q / E 侧移，空格制动，V 换视角，G 切换航向辅助，1 至 3 释放技能，4 使用指挥技。</p>':
    '<p>单指拖动母星，双指缩放、扭转和调整俯仰。电脑左键拖动，滚轮缩放，右键转向。点空地建造，点建筑升级或搬迁。</p>'
   if(active&&!flight&&!assault&&!raid)actions.push(['返回标题页',onReturn])
   if(flight?.trial)actions.unshift(['试飞机库　换指挥官或模拟空战　›',openTraining])
   if(flight)actions.push(['继续飞行',()=>{}])
   dialog(flight?'已暂停':'画面与操作',actions,
     '<div class="modes quality">'+Object.entries(qualities).map(([id,label])=>'<button data-quality="'+id+'" aria-pressed="'+(quality===id)+'">'+label+'</button>').join('')+'</div>'+
     '<p>'+({auto:'根据持续帧耗时调整战斗分辨率，适合大部分手机。',fine:'提高画面分辨率上限，适合性能较高的设备。',eco:'降低分辨率、减少粒子与动态效果，战斗限帧至 30 帧。'})[quality]+'</p>'+
     (unlimited?'<p>∞ 无限资源测试中 · 进度单独保存。金币、能源、食物、四种矿物、招募券和勋章不限量。人口、建造和任务照常推进。</p>':'')+
     (flight?flightStats():'')+guide+(flight?.voyage.order?'<p>'+officer(flight.voyage.order.id).name+' · '+tactics[flight.voyage.order.id].title+'　'+tactics[flight.voyage.order.id].detail+'点头像释放，每航次 1 次。</p>':'')+(flight?.trial?'<p>试飞不消耗能源，不改变主线存档。进入试飞机库可换战术指挥官。</p>':'<p>'+(persistent?'进度保存在本浏览器。':'当前环境仅支持本次会话。')+'</p>'))
   for(const b of $('#details').querySelectorAll('[data-quality]'))b.onclick=()=>{
     qualityMode(b.dataset.quality)
     try{localStorage.setItem('lux.quality',quality)}catch{}
     settings()
   }
 }
 function report(){
   const [a,b]=colony.rates().map(v=>Math.round(v*600))
   const next=s.bases.length?['查看基地',directory]:['选择落点',()=>choose({type:'landing'})]
   dialog('文明简报',[next],
    '<p>每天挂机收入 '+a+' 金币、'+b+' 能源，1 天为现实 10 分钟。离线按一半计算，最多累计 8 小时。</p>'+
    (colony.log.open().length?'<p>其中包含 '+colony.log.open().map(x=>x.name).join('、')+' 的商路收入，基础值每天 '+colony.log.income.gold+' 金币、'+colony.log.income.power+' 能源。</p>':'<p>在同一星区交付全部四种委托，即可打通长期商路。</p>')+
    '<p>每日任务、成就和探索都能获得金币。居民越多，能源产得越快。建造、升级和开通商路可以增加持续收入。</p>')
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
     '<p>都是可选的战斗，可以一直搁置，不影响建设和任务。</p>'+(past.length?'<div class="ledger">'+past.map(c=>'<span>'+c.name+'</span><b>'+(s.story[c.id]==='won'?'已获胜':'已放弃')+'</b>').join('')+'</div>':''))
 }
 function directory(){
   const count=b=>{const n=colony.inside(b.id).length;return n?n+' 座建筑':'空地'}
   dialog('基地与舰队',[...(colony.battleDue()?[['警报　敌机来袭　›',()=>briefing(FIRST)]]:[]),...colony.available().map(c=>[warLabel(c),()=>briefing(c.id)]),...colony.targets().map(t=>[postLabel(t),()=>briefing(t.id)]),
     ...(colony.foundOffers().some(o=>!o.reason)?[['寻找新落点　›',locationOptions]]:[]),
     ...s.bases.map(b=>[b.name+'　'+zones[b.zone].name+' · '+count(b),()=>choose({type:'base',id:b.id})]),
     ...(s.ships.length?[['舰队　'+s.ships.map(x=>ships[x.kind].name).join('、'),()=>show('fleet')]]:[]),
     ...(s.levels[LIFT]?[['轨道船坞　前往',()=>show('dock')]]:[]),['‹　指挥中心',command.hub]],
   (()=>{
     const up=colony.climb(),n=colony.cities(),max=colony.cityLimit(),next=cityLevels[Math.max(n,max)]
     return '<p>文明 Lv.'+up.now+'　'+(up.kinds?'建成一种新设施升一级（'+up.have+' / 7）':'发展点 '+up.have+' / '+up.need+'，达到后升到 Lv.'+(up.now+1))+'。</p><p>城市 '+n+' / '+max+(n<max?'　可以再建一座。':next?'　Lv.'+next+' 可以建立下一座。':'　已达上限。')+'飞船基地最多一座。</p><p>点城市或基地里的空地可以直接建造，平地、海岸和水面都能建新基地。海岸利于工厂和船台，海上利于电站。</p>'
   })())
 }
 // Bulk sales leave future story ore intact. Show quantities and the
 // remaining reserve before accepting, since a refit also consumes minerals.
 function tradeOre(){
   const stock=sectors.filter(x=>colony.spare(x.id)),total=stock.reduce((n,x)=>n+colony.spare(x.id)*x.ore.price,0)
   const rows=stock.map(x=>'<span>'+x.ore.name+' × '+colony.spare(x.id)+'</span><b>保留 '+(s.ores[x.id]-colony.spare(x.id))+' 份</b>').join('')
   dialog('出售矿物',[['确认出售　＋'+amount(total)+' 金币',()=>{
     const gold=colony.sellOre();store();draw();destinations();announce('矿物已售出　+'+amount(gold)+' 金币')
   },!total],['‹　返回航线',destinations]],'<p>已为下一条航线和合环工程预留矿物。其余矿物也可用于飞船改装，售出后需要重新采集。</p><div class="ledger">'+rows+'</div>')
 }
 function destinations(){
   const full=Math.max(0,colony.fullHolds()-colony.flown()),r=colony.route()
   const extra=unlimited?0:sectors.reduce((n,x)=>n+colony.spare(x.id)*x.ore.price,0)
   const open=sectors.slice(0,s.charted),tickets=colony.officers.ticketsLeft()
   dialog('出航探索',[...open.map(x=>[x.name,()=>approach(x)]),
     ...(r?[['开通航线　'+r.next.name+'　'+r.from.ore.name+' '+balance(r.have)+' / '+r.need,()=>{if(colony.chart()){store();draw();announce('新航线已开通　'+r.next.name)}destinations()},!r.ready]]:[]),
     ...(colony.fleet(0)?[['远帆号 · '+(colony.shipment()?'派遣中　查看进度':'采矿派遣')+'　›',command.freight]]:[]),
     ...(extra?[['出售多余矿物　+'+amount(extra)+' 金币',tradeOre]]:[]),
     ...colony.targets().map(t=>[postLabel(t),()=>briefing(t.id)]),
     ...colony.available().filter(c=>c.kind==='expedition').map(c=>[warLabel(c),()=>briefing(c.id)])],
     '<div class="sailStats"><span>今日满载 <b>'+full+' / '+colony.fullHolds()+'</b></span><span>委托招募券 <b>'+tickets+' / 3</b></span></div>'+
     '<p>'+(full?'完成委托后安全返航，领取收获。':'满载次数已用完。常规金币和能源减至四分之一，矿物和首通奖励不变。')+'在同一星区交付四类委托，开通长期商路。</p>')
   const buttons=$('#details').querySelectorAll(':scope > button')
   open.forEach((x,i)=>{
     const b=buttons[i],no=colony.sailing(x.id),linked=colony.log.complete(x.id)
     b.className='sectorButton '+x.id
     b.innerHTML='<i aria-hidden="true"></i><span><b>'+x.name+'</b><small>'+x.ore.name+' '+balance(s.ores[x.id]??0)+'　'+(linked?'商路已通':'委托 '+colony.log.count(x.id)+' / 4')+'</small></span>'+
       '<em>'+(no||x.cost+' 能源')+'　›</em>'
     const image=$('#farWorld').cloneNode(false)
     image.removeAttribute('id');image.hidden=false;image.loading='eager'
     b.firstChild.append(image)
   })
   $('#details').insertAdjacentHTML('beforeend',codex())
   for(const item of $('#details').querySelectorAll('[data-species]'))item.onclick=()=>catalogue(item.dataset.species)
 }
 function approach(x,job='relay',mode=Object.hasOwn(views,s.view)?s.view:'chase'){
   const no=colony.sailing(x.id),crew=colony.officers
   const power=Math.round(colony.firepower()*front.kit().power),scale=colony.share()*(1+.5*(colony.arms()-1))
   const canHunt=s.voyages.any||x.id!=='belt'
   const radio=(key,label,group,current)=>'<button data-'+group+'="'+key+'" aria-pressed="'+(key===current)+'">'+label+'</button>'
   const assignments=Object.entries(contracts).filter(([id])=>id!=='hunt'||canHunt)
   const log=colony.log,lane=lanes[x.id]
   if(job==='hunt'&&!canHunt)job='relay'
   const options=()=>assignments.map(([id,c])=>radio(id,c.title,'contract',job)).join('')
   const viewsBar=()=>Object.entries(views).map(([id,name])=>radio(id,name,'mode',mode)).join('')
   const members=manifest(crew)
   dialog('航前准备 · '+x.name,[])
   const box=$('#details')
   box.innerHTML='<div class="flightPlan">'+
    '<p>'+x.text+'</p><div class="planStats"><span>火力 <b>'+power+'</b>　建议 '+x.power+'</span><span>图鉴 '+Object.keys(beasts).filter(k=>beasts[k].home===x.id&&s.codex[k]).length+' / '+Object.values(beasts).filter(b=>b.home===x.id).length+'</span><span>'+x.ore.name+'</span></div>'+
    (power<x.power?'<p>火力偏低，建议升级船台或改装主炮。</p>':'')+
    '<h3>飞行委托 <small>安全返航交付</small></h3><div class="modes contracts">'+options()+'</div><div id="missionDesc"></div>'+
    '<div class="modes views">'+viewsBar()+'</div>'+
    '<button id="depart" '+(no?'disabled':'')+'>'+(no||'出航　'+x.cost+' 能源　›')+'</button>'+
    '<div class="tradeLine">'+(log.complete(x.id)?'商路已通':'商路进度 '+log.count(x.id)+' / 4')+'　每天 +'+lane.trade+' 金币 · +'+lane.grid+' 能源</div>'+
    '<div class="planLinks"><button data-action="back">‹　返回航线</button><button data-action="seats">指挥官 · '+Object.keys(crew.state.seats).length+' / 3　›</button></div>'+members+'</div>'
   function describe(){
     const spec=contracts[job],pay=reward(job,x,scale),done=log.done(x.id,job)
     const best=log.times[x.id]
     $('#missionDesc').innerHTML='<b>'+spec.order+'</b><p>'+spec.detail+'</p>'+
       '<span>'+pay.gold+' 金币 · '+pay.power+' 能源'+(pay.ore?' · '+x.ore.name+' ×'+pay.ore:'')+(crew.ticketsLeft()?' · 招募券 ×1':'')+'</span>'+
       (done?'<small>该委托已首通 · 可重复领取常规奖励</small>':'<small>首通另得 '+amount(lane.gold)+' 金币、'+lane.power+' 能源和 1 发展点</small>')+
       (job==='relay'&&best?'<small>本区最佳　'+best.toFixed(1)+' 秒</small>':'')
   }
   describe()
   for(const b of box.querySelectorAll('[data-contract]'))if(log.done(x.id,b.dataset.contract)){
     b.classList.add('passed');b.title='已首通'
   }
   box.firstChild.onclick=e=>{
     const b=e.target.closest('button')
     if(!b||b.disabled)return
     if(b.dataset.contract){job=b.dataset.contract;describe()}
     if(b.dataset.mode)mode=b.dataset.mode
     if(b.id==='depart'){
       if(raid)return announce('先处理城区上空的敌机')
       launch(null,x.id,job,mode);return
     }
     if(b.dataset.action==='seats')return personnel.open(()=>approach(x,job,mode))
     if(b.dataset.action==='back')return destinations()
     for(const btn of box.querySelectorAll('[data-mode],[data-contract]')){
       btn.setAttribute('aria-pressed',btn.dataset.mode===mode||btn.dataset.contract===job)
     }
   }
 }
 const known=()=>Object.keys(beasts).filter(k=>s.codex[k]).length
 function species(){return Object.keys(beasts).filter(id=>unlimited||s.codex[id])}
 function catalogue(first='whale'){view.catalogue(species(),first)}
 function codex(){
   return sectors.slice(0,s.charted).map(x=>'<h3>星际图鉴　'+x.name+'</h3><ul class="feats">'+
     Object.entries(beasts).filter(([,b])=>b.home===x.id).map(([id,b])=>s.codex[id]||unlimited?'<li><b>'+b.name+'</b><button class="openSpecimen" data-species="'+id+'">'+(s.codex[id]?'已记录':'预览')+' · 3D　›</button><small>'+b.text+'</small></li>':'<li><b>未知生物</b><span>首次记录 +'+amount(b.gift)+' 金币</span></li>').join('')+'</ul>').join('')
 }
 // Why a stretch of open country cannot take a new base, if it cannot.
 function reserved(at){
   if(s.bases.some(b=>angle(b.at,at)<ROOM))return '离现有城区太近'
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
   let wait=0;const chains=new Map()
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
     const t=cityTiers[e.tier]
     // The ground opens up once the fusion has been seen.
     setTimeout(()=>{view.sync();view.glory(e.base,0);sound.touch('tier');cheer(baseOf(e.base).name+'　Lv.'+(e.tier+1)+' '+t.name,'城区扩大，可建 '+t.plots+' 座建筑'+(colony.greats.open()?'，可以招募伟人':''))},wait+200)
   }
   gilt='';store();draw()
 }
 function recipes(){
   const rows=Object.keys(landmarks).map(Number).map(k=>{const m=landmarks[k],n=s.marks[k],hide=m.secret&&!n,parts={};for(const p of m.parts)parts[p]=(parts[p]??0)+1
     return '<li><b>'+titleOf(k)+'</b><span>'+(n?'已合成 '+n+' 次':'未建成')+'</span><small>'+(hide?siteOf(m.parts[0]).name+' ＋ ？ ＋ ？　试着凑出来':Object.entries(parts).map(([p,c])=>siteOf(+p).name+(c>1?' ×'+c:'')).join(' ＋ ')+'<br>'+m.text)+'</small></li>'}).join('')
   const towns=s.bases.filter(b=>b.type==='city').map(b=>{const n=colony.glory(b.id),up=cityTiers[(b.tier??0)+1];return '<span>'+b.name+'　Lv.'+colony.townLevel(b.id)+' '+cityTiers[b.tier??0].name+'</span><b>繁荣 '+n+(up?'　'+up.name+' '+up.need:'')+'</b>'}).join('')
   dialog('地标配方',[['继续建造',()=>{}]],'<p>三座建筑挨在一起并符合配方，完工后就会合成地标。地标建在最后那座的位置，另外两块地空出来，原有的产出和人口都保留。城里金色的空地，再建一座就能凑成。</p><div class="ledger">'+towns+'</div><ul class="feats recipes">'+rows+'</ul>')
 }
 function choose(hit){
   if(carry&&hit?.type==='lot'&&hit.base===carry.base){
     const near=spots.find(p=>Math.hypot(p.x-hit.x,p.y-hit.y)<2),plot=near??snap(colony.inside(hit.base).filter(b=>b.id!==carry.id),hit.x,hit.y,undefined,colony.edge(hit.base)),id=carry.id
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
     const plot=gold?{x:gold.x,y:gold.y}:snap(colony.inside(hit.base),hit.x,hit.y,undefined,colony.edge(hit.base))
     hit={type:'lot',base:hit.base,plot,want:hit.want??gold?.kind??(raid&&hit.base===home().id&&!turrets()?TURRET:undefined)}
   }
   if(hit?.type==='building'&&!colony.building(hit.id))hit=null
   if(hit?.type==='ground'){
     const site=planet.survey(hit.at)
     hit={...hit,...site,reason:site.reason||reserved(hit.at)}
   }
   picked=hit??(s.bases.length?null:{type:'landing'})
   const b=picked?.type==='building'&&colony.building(picked.id)
   view.spot(b?{base:b.base,x:b.x,y:b.y}:picked?.plot?{base:picked.base,...picked.plot}:null)
   view.mark(picked?.type==='ground'?picked:null)
   frameOnly(false)
   draw()
 }
 // Orders from the build bar.
 function act(kind,value){
   colony.tick(Date.now())
   if(kind==='found'){
     if(picked?.type!=='ground')return
     const current=planet.survey(picked.at)
     if(!current.build||reserved(picked.at))return choose({type:'ground',at:picked.at})
     const b=colony.found(value,picked.at,current.zone)
     if(!b){sound.touch('deny');return draw()}
     sound.touch('place');place();announce(b.name+'　已建立')
     choose({type:'base',id:b.id})
   }else if(kind==='build'){
     const b=picked.plot&&colony.build(value,picked.base,picked.plot.x,picked.plot.y)
     if(!b){sound.touch('deny');return draw()}
     sound.touch('place');choose({type:'building',id:b.id})
   }else if(kind==='ship'){
     if(!colony.launch(value,picked.base)){sound.touch('deny');return draw()}
     sound.touch('upgrade');announce(ships[value].name+'　开始建造')
     const dock=s.buildings.find(b=>b.kind===PORT&&b.level&&b.base===picked.base)
     if(dock)view.focus(dock.base,dock.x,dock.y)
     choose({type:'buildingShip',base:picked.base,kind:value})
   }else if(kind==='rail'){
     const from=picked.base,r=colony.connect(from,value)
     if(!r){sound.touch('deny');return draw()}
     sound.touch('place');place();announce('铁路开工　'+baseOf(from).name+' — '+baseOf(value).name);draw()
   }
   store()
 }
 function store(){
   if(!active||!hasPlayed||flight?.trial)return
   try{localStorage.setItem(slot,JSON.stringify(s))}catch{persistent=false}
 }
 function show(next){
   if(flight||assault)return
   close()
   screen=next
   for(const {el} of markers.values())el.hidden=true
   frameOnly(false)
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
   else{const no=colony.declare(id);if(no)return announce(no);store()}
   if(screen!=='world')show('world')
   raid=createRaid(id,guard())
   carry=null;view.attack({base:home().id,raid})
   view.focus(home().id,0,0,true)
   choose(null)
 }
 function endRaid(){
   const {id,result}=raid,win=result==='win'
   raid=null;view.attack(null)
   if(id===FIRST){colony.endWar(FIRST);if(win)s.won=true;announce(win?'敌机已被击退':'敌机突破了防线，多建几座防空炮塔再试')}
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
   card('曙光城　/　防空',raid.id===FIRST?'敌机来袭':campaign(raid.id).name,'炮塔自动开火。点一架敌机可以集中火力，伤害提高一半。','增建炮塔',armCity,raid.shield)
 }
 // Practice is always separate from spending energy or settling a duel.
 let bestTrial=0
 const course=document.createElement('button')
 course.id='practiceRoom';course.hidden=true;course.onclick=openTraining
 $('#hud').append(course)
 function openTraining(){
   if(!flight?.trial)return
   trainingRoom({dialog,homeward,restart:(id,duel)=>practice(flight.exit,id,duel)},flight.voyage,bestTrial)
 }
 function practice(exit,id='luo',duel=false){
   if((flight&&!flight.trial)||assault||raid)return
   clearNotices();close()
   active=true;$('#hud').hidden=false;view.title(false)
   flight={trial:true,exit,events:[],duel:duel?{name:'模拟拦截'}:null,voyage:trainingVoyage(id,duel)}
   board()
 }
 function finishTrial(v){
   draw()
   setTimeout(()=>{if(flight?.voyage===v&&$('#drawer').hidden)openTraining()},1050)
 }
 // ---- Open space.
 function launch(id,area='belt',contract=null,mode){
   if(flight||assault)return
   if(raid)return announce('先处理城区上空的敌机')
   const op=id&&colony.operation(id),no=id?colony.declare(id):colony.sail(area)
   if(no)return announce(no)
   const calm=!op&&area==='belt'&&!s.voyages.any,scale=colony.depart()*(1+.5*(colony.arms()-1))
   if(mode)s.view=mode
   store();close()
   flight={id,op,voyage:createVoyage({seed:1+Math.floor(Math.random()*2e9),power:colony.firepower(),op,scale,calm,contract,sector:area,kit:front.kit(),mates:front.mates(colony.firepower())}),events:[],told:null}
   board()
 }
 // Into space, whatever the errand.
 function board(){
   screen='space';picked=null
   for(const {el} of markers.values())el.hidden=true
   $('#tools').hidden=true;frameOnly(false)
   const v=flight.voyage
   v.view=flight.trial?'chase':Object.hasOwn(views,s.view)?s.view:'chase'
   v.depth=Number(inSpace(v.view))
   sound.start();view.surface(flight)
   bridge.show(true,v.kit.skills,flight.trial?(v.duel?'模拟空战':'试飞 · 碎星带'):flight.duel?'星舰对战':sector(v.sector).name,v.order?.id)
   look(v.view)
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
   if(flight.trial){
     const exit=flight.exit
     course.hidden=true;clearNotices();close()
     flight=null;sound.stop();bridge.show(false);document.body.classList.remove('inside');view.surface(null);screen='world'
     return exit(false)
   }
   if(d){
     const r=front.settleDuel(d,voyage.cleared)
     flight=null;sound.stop();bridge.show(false);document.body.classList.remove('inside');view.surface(null);screen='world';store()
     show('world');return command.duelResult(d,r)
   }
   if(id&&!voyage.cleared)colony.conclude(id,false)
   const got=colony.land(voyage),flightGold=flight.op?.gold??0
   flight=null;sound.stop();bridge.show(false);document.body.classList.remove('inside');view.surface(null);screen='world';store()
   show('world')
   const row=(a,b)=>'<span>'+a+'</span><b>'+b+'</b>'
   const area=sector(voyage.sector),c=voyage.contract,log=colony.log
   const follow=front.current(),route=colony.route(),buttons=[]
   if(follow?.done)buttons.push(['完成任务　'+follow.title+'　›',()=>command.finish(follow.id)])
   if(route?.ready)buttons.push(['开通'+route.next.name+'航线　›',destinations])
   if(c){
     const more=log.next(area.id)
     if(got.prize&&more)buttons.push(['下一项委托　'+contracts[more].title+'　›',()=>approach(area,more)])
     else buttons.push([over||!got.prize?'重新挑战　›':'再飞一次　›',()=>approach(area,c.id)])
   }
   if(got.ticket)buttons.push(['招募指挥官　›',()=>personnel.open()])
   buttons.push(['选择航线　›',destinations],['‹　返回母星',()=>{}])
   const time=c?.gates&&c.complete?' · '+c.elapsed.toFixed(1)+' 秒'+(c.fast?' 速通':'')+(got.best?' 新纪录':''):''
   const note=c?'<p>'+contracts[c.id].title+(got.prize?'　已交付'+time:'　未交付 · '+c.progress+' / '+contracts[c.id].goal)+'</p>':''
   const first=got.first?'<div class="laneReward"><b>首次交付　发展点 +1</b><small>'+amount(got.first.gold)+' 金币和 '+got.first.power+' 能源已计入总收获</small>'+
       (got.linked?'<small>'+area.name+'商路开通，每天 +'+got.first.trade+' 金币、+'+got.first.grid+' 能源</small>':'<small>'+area.name+'商路进度　'+log.count(area.id)+' / 4</small>')+'</div>':''
   const precision=got.prize&&c?.bonus?row('穿心 ×'+c.centres+'　已计入金币','+'+c.bonus):''
   const details=got.fresh.map(k=>row('首次记录　'+beasts[k].name,'+'+amount(beasts[k].gift))).join('')
   dialog(over?'飞船被拖回母星':voyage.cleared?'作战归来':'航行归来',buttons,note+first+
     (over?'<p>船体损毁，货舱保留一半。下次可在导弹近身时冲刺，获得反击加成。</p>':'')+
     '<div class="ledger">'+row('金币合计','+'+amount(got.gold+got.gifts+(voyage.cleared?flightGold:0)))+row('能源','+'+amount(got.power))+
     (got.ore?row(area.ore.name,'+'+got.ore):'')+(got.ticket?row('指挥官招募券','+1'):'')+
     (got.extra?row('伊洛 · 额外样本','已计入 1 份'):'')+precision+details+'</div>')
 }
 function spaceCard(){
   const {voyage:v,op,duel,trial}=flight,s=v.ship,area=sector(v.sector)
   const prey=v.foes.find(f=>f.id===v.target),song=v.foes.find(f=>beasts[f.kind]?.calm&&!f.done&&f.seen>0)
   const c=v.contract,task=c&&contracts[c.id],inside=inSpace(v.view)
   const ore=area.ore.name+' '+v.cargo.ore
   if(trial){
     course.hidden=!duel&&!c?.complete&&!v.over
     const title=duel||v.over?'试飞机库':'模拟空战 ›'
     if(course.textContent!==title)course.textContent=title
   }
   const tag=trial?duel?'拦截白隼号 · '+v.time.toFixed(1)+' 秒':'三环计时 · '+c.elapsed.toFixed(1)+' 秒　穿心 '+c.centres+'/3':
     duel?'星舰对战　剩余敌舰 '+v.foes.length:amount(v.cargo.gold)+' 金币　'+v.cargo.power+' 能源　'+ore
   const pass=c?.gates?.[c.progress-1]
   const bonus=pass&&v.time-pass.passed<1.5&&pass.precise?(trial?'  ·  穿心':'  ·  穿心 +10%'):''
   const name=v.over?'船体损毁':v.cleared?'作战胜利':duel?prey?.title??duel.name:op?op.name:
     c?.complete?(trial?'三道信标全部通过':'委托达成 · 返航交付'):task?task.title+'　'+c.progress+' / '+task.goal+bonus:area.name
   const close=(o,r)=>Math.hypot(o.x-s.x,o.y-s.y)<r
   const danger=v.wells.some(w=>close(w,WELL.radius))?'黑洞引力，向外冲刺脱离！':v.vents.some(e=>heat(e,v.time)>VENT.warn&&close(e,VENT.radius+1))?'热柱喷发，离开红圈！':v.missiles.some(m=>m.foe&&m.ship)?'导弹锁定，急转或冲刺甩开！':''
   const controls=bridge.guided&&inside?(bridge.touch?'推左杆跟随目标，右杆可接管':'W 前进跟随目标，方向键可接管'):bridge.touch?(inside?'左杆移动，右杆转向，对准自动开火':'推动摇杆飞行，自动锁定开火'):inside?'W/S 调速，方向键瞄准，Q/E 平移':'按住鼠标或用 WASD 飞行'
   const info=trial&&c?.complete?'最佳 '+bestTrial.toFixed(1)+' 秒 · 可继续飞行或模拟空战':
     trial&&duel?v.cleared?'击破白隼号，训练完成':prey?.open>0?'破盾窗口，集中火力！':prey?'瞄准自动开火，侧移躲避齐射':inside?'转动机头，让敌舰进入准星圈':'靠近敌舰，进入射程自动开火':
     trial&&inside&&!c?.started&&!bridge.guided?(bridge.touch?'开启航向辅助，向前推左杆':'按 G 开航向辅助，按 W 前进'):song?'伴飞记录 '+beasts[song.kind].name+' '+Math.floor(100*song.seen/(4*(v.kit.watch??1)))+'%':
     v.cleared?'航线已安全':v.time<Math.max(8,flight.controlsUntil??0)?controls:prey?.kind==='ace'?'敌方护盾 '+Math.ceil(prey.guard)+' · 船体 '+Math.ceil(prey.hp):op?'摧毁全部炮台，横向躲开齐射':
     c&&!c.complete?task.order+(c.gates&&c.started?'　'+Math.floor(c.elapsed)+' 秒':''):c?.complete?'可继续采集，船体损毁会失去委托奖励':'跟随蓝色生物，靠近绿点采矿'
   card(tag,name,danger||info,trial?'结束试飞':duel?'撤离':'返航',homeward,null)
 }
 // Each goal of a quest knows where it is reached.
 function goal(g,c){
   const plot=(id,want)=>{const p=roomy(id);view.focus(id,p?.x??0,p?.y??0,true);choose(p?{type:'lot',base:id,...p,want}:null);if(!p)announce(colony.full(id)?'城区已满，提升城市等级可以扩大':'这里没有空地了，可以升级建筑或另建城市')}
   const city=s.bases.filter(b=>b.type==='city').find(b=>roomy(b.id))??home(),dock=s.buildings.filter(b=>b.kind===PORT&&b.level).sort((a,b)=>b.level-a.level)[0]
   const [kind,id]=(g?.stat??'').split(':')
   close()
   if(kind==='story')return chapters.find(x=>x.duel===id)?command.duelBrief(id):command.briefing(id)
   if(kind==='modules')return command.refit()
   if(kind==='research'||kind==='routes')return command.lab()
   if(kind==='sieges'||kind==='stars')return command.rivals()
   if(kind==='rank')return command.duels()
   if(kind==='ring')return command.ring()
   if(kind==='spaceport')return portSite()
   if(kind==='docks'||kind==='facility'){
     const want=kind==='docks'?PORT:Number(id)
     if(sites[want]?.place.includes('city'))return plot(city.id,want)
     const port=s.bases.find(b=>b.type==='port')
     if(!port){announce('先建立一座飞船基地');return portSite()}
     return plot(port.id,want)
   }
   if(kind==='classes'&&dock){
     view.focus(dock.base,dock.x,dock.y,true)
     return choose({type:'dock',base:dock.base})
   }
   const plan=planFor(kind,s,colony.route())
   if(plan)return approach(...plan)
   if(kind==='people')return plot(city.id,1)
   if(kind==='built')return plot(city.id)
   if(kind==='cities')return locationOptions()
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
 const hints={spaceport:'在城区以外选址，海边的船台有额外金币收入。',modules:'矿物在出航时采集。',ore:'绿色的晶体是矿物，返航时带回。',codex:'靠近温和的生物，或击败有敌意的。',flights:'随时可以返航，带回全部收获。',research:'研究按现实时间进行，离线也会继续。',wins:'每四小时发现一处据点。',bosses:'首领睡在星区深处，靠近会惊醒。',charted:'用上一个星区的矿物开通。',people:'多建栖居舱群，人口会自己增长。',cities:'新城市需要文明等级和金币。',cruisers:'需要二级星港船台。',carrier:'需要三级星港船台。',rails:'在基地的建造栏里选「铁路」。'}
 function storyCard(c=front.current()){
   const pages=['全部任务',command.story]
   if(!c){const up=colony.climb();return card('任务',front.state.chapter>=chapters.length?'剧情任务已全部完成':'暂无进行中的任务','继续建造、探索和对战，新的任务会随之出现。'+(up.kinds?'':'发展点 '+up.have+' / '+up.need+'。'),'指挥中心',command.hub,null,false,pages)}
   const tag='任务　'+lines[c.line]+' · '+c.title
   if(c.done)return card(tag,'目标完成','有新的消息。','查看',()=>command.finish(c.id),100,false,pages)
   const g=c.goals.find(g=>g.have<g.goal),extra=[['剧情',()=>command.quest(c.id)],pages]
   if(g.stat==='flights'&&colony.fleet(0))return card(tag,'逐光号已就绪','首航在碎星带进行。跟随青色信标，随时可以返航。','开始首航',()=>approach(sectors[0]),50,false,...extra)
   card(tag,g.name,(g.goal>1?amount(g.have)+' / '+amount(g.goal)+'。':'')+(hints[g.stat]??''),'前往',()=>goal(g,c),100*c.goals.reduce((n,g)=>n+g.have/g.goal,0)/c.goals.length,false,...extra)
 }
 // What to do next, whenever nothing is selected.
 function goalCard(){
   const now=front.current()
   if(now?.done)return storyCard(now)
   const port=s.bases.find(b=>b.type==='port'),dock=s.levels[PORT],n=colony.progress('built')
   // The opening steps guide a new colony, unless it tracks something else.
   if(s.ships.some(x=>x.kind===0)||front.state.track&&!['land','beacon','dock','fly'].includes(now?.id))return storyCard(now)
   const steps=[n>=3,!!port,!!dock,false],i=steps.indexOf(false),need=i===1?colony.foundOffers().find(o=>o.type==='port'):i===2?colony.buildOffers(port.id).find(o=>o.kind===PORT):i===3?colony.shipOffers(s.buildings.find(b=>b.kind===PORT&&b.level).base).find(o=>o.kind===0):null
   const job=i===0?n+s.jobs.filter(j=>j.type==='build'&&!colony.building(j.target)?.level).length>=3:
     s.jobs.some(j=>i===3?j.type==='ship':i===2&&j.type==='build'&&colony.building(j.target)?.kind===PORT)
   const lack=need?.reason==='金币不足'?'还差 '+amount(Math.ceil(need.gold-s.gold))+' 金币，'+(colony.collectable()?'有任务奖励可以领取。':'建造和升级会达成成就。'):''
   if(lack&&!job&&colony.collectable())return card('造出第一艘飞船　'+(i+1)+' / 4',['','建立飞船基地','建造星港船台','建造逐光号'][i],lack,'领取奖励',()=>awards.open(),i*25)
   const suggested=[0,1,2].find(k=>!s.buildings.some(b=>(b.parts??[b]).some(p=>p.kind===k)))
   card('造出第一艘飞船　'+(i+1)+' / 4',['建造 3 座建筑','建立飞船基地','建造星港船台','建造逐光号'][i],
     job?'正在施工。':lack||['已建 '+n+' 座。'+(suggested===undefined?'建筑完工后可建立飞船基地。':'推荐建造'+sites[suggested].name+'，也可自由选择。'),'城外、海边和海上都可建，'+amount(need?.gold??0)+' 金币。','船台是造船的地方。','造好就能飞往外太空探索。'][i],
     job?'':['选择空地','选址','前往基地','建造飞船'][i],[()=>{const p=roomy(home().id);view.focus(home().id,p.x,p.y,true);choose({type:'lot',base:home().id,...p,want:suggested})},portSite,
       ()=>{view.focus(port.id,0,0,true);choose({type:'lot',base:port.id,want:PORT,...roomy(port.id)??{x:0,y:0}})},()=>{const b=s.buildings.find(b=>b.kind===PORT&&b.level).base;view.focus(b,0,0,true);choose({type:'dock',base:b})}][i],i*25,false,['全部任务',command.story])
 }
 function locate(zone){
   const front=picked?.at??home()?.at
   const at=planet.recommend(zone,front,n=>!reserved(n))
   if(!at)return announce('未找到合适落点，可以拖动母星另选一处')
   view.survey(at)
   choose({type:'ground',at})
 }
 function locationOptions(){
   dialog('选择建设区位',[
     ['寻找内陆　平坦陆地',()=>locate('land')],
     ['寻找海岸　工厂和船台金币 +10%',()=>locate('coast')],
     ['寻找海上　聚光电站能源 +10%',()=>locate('sea')]
   ],'<p>选中后先查看地形，确认建立才会花费金币。也可以直接点选母星。避开山脊、峡谷、遗迹和已有城区。</p>')
 }
 function portSite(){locate('coast')}
 // ---- An assault on a base, or a drill at home.
 function storm(id){
   if(raid||flight||assault)return announce('先结束眼前的战斗')
   const siege=id?front.besiege(id):front.drill()
   if(typeof siege==='string')return announce(siege)
   const r=id&&front.target(id)
   siege.fresh=[];store();close()
   assault={id,siege,drill:!id,name:id?r.name:'防守演习',pick:Object.keys(siege.left).find(k=>siege.left[k]),bearing:Math.random()*6.28,told:false}
   screen='siege';picked=null;for(const {el} of markers.values())el.hidden=true
   $('#tools').hidden=true;frameOnly(false);document.body.classList.add('storm')
   sound.start();view.surface(assault);draw()
 }
 function endStorm(){
   if(!assault)return
   const {id,siege,drill}=assault,r=drill?null:front.settleSiege(id,siege)
   assault=null;sound.stop();document.body.classList.remove('storm');view.surface(null);screen='world';store()
   show('world');command.siegeResult(r,drill&&siege)
 }
 // ---- A fleet battle. It shares the slot of an assault, so nothing else
 // can start meanwhile, and the same pause and recovery rules hold.
 function clash(id){
   if(raid||flight||assault)return announce('先结束眼前的战斗')
   const begun=front.flotilla.challenge(id)
   if(typeof begun==='string')return announce(begun)
   store();close()
   assault={fleet:begun.battle,foe:begun.foe,arena:begun.foe.arena,name:begun.foe.name,speed:1,lens:'wide',told:false,fresh:[]}
   screen='siege';picked=null;for(const {el} of markers.values())el.hidden=true
   $('#tools').hidden=true;frameOnly(false);document.body.classList.add('storm')
   sound.start();view.surface(assault);draw()
 }
 function endClash(){
   if(!assault?.fleet)return
   const {fleet:g,foe}=assault,r=front.flotilla.settle(foe,g.result==='win')
   assault=null;sound.stop();document.body.classList.remove('storm');view.surface(null);screen='world';store()
   show('world');command.clashResult(r,g)
 }
 function clashCard(){
   const g=assault.fleet,a=$('article'),key='clash'+assault.foe.id+front.state.armada.fights
   if(a.dataset.key!==key){
     $('#plate').hidden=false;a.classList.add('build');a.dataset.key=key
     const row=side=>'<div class="line'+(side?' foe':'')+'"><b>'+(side?'对方':'我方')+'</b><span class="sum"><i></i></span><div>'+g.ships.filter(x=>x.side===side).map(x=>'<span class="hull" data-ship="'+x.id+'"><small>'+classes[x.kind].name.slice(0,2)+'</small><i></i></span>').join('')+'</div></div>'
     a.innerHTML='<header class="fight"><span class="left"></span><button data-clash="speed"></button><button data-clash="lens"></button><button data-clash="skip">跳过</button><button class="quit">撤退</button></header><div class="clash">'+row(0)+row(1)+'</div>'
     a.querySelector('.quit').onclick=()=>{g.result??='loss'}
     a.querySelector('[data-clash=skip]').onclick=()=>{finishBattle(g);clashCard()}
     a.querySelector('[data-clash=speed]').onclick=()=>{assault.speed=assault.speed===1?2:assault.speed===2?4:1;clashCard()}
     a.querySelector('[data-clash=lens]').onclick=()=>{assault.lens=assault.lens==='wide'?'follow':'wide';clashCard()}
   }
   const set=(q,v)=>{const e=a.querySelector(q);if(e.textContent!==v)e.textContent=v}
   set('.left',Math.max(0,Math.ceil(CLASHTIME-g.time))+' 秒');set('[data-clash=speed]',assault.speed+'×');set('[data-clash=lens]',assault.lens==='wide'?'全景':'跟随')
   a.querySelectorAll('.sum i').forEach((e,side)=>{e.style.width=100*health(g,side)+'%'})
   for(const x of g.ships){const e=a.querySelector('[data-ship="'+x.id+'"]');e.classList.toggle('lost',x.hp<=0);e.lastChild.style.width=100*x.hp/x.max+'%'}
 }
 // One bar holds every order: craft to land, support to call, and a way out.
 function siegeCard(){
   if(assault.fleet)return clashCard()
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
 let hold=null,lastDrop=0,recovery=null
 function order(e){
   const g=assault?.siege;if(recovery||!g||assault.drill||g.result||!$('#drawer').hidden)return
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
 const bridge=createBridge({canvas:$('canvas'),view,guideChanged(){flight.controlsUntil=flight.voyage.time+4;spaceCard()},active:()=>active&&!recovery&&!!flight&&$('#drawer').hidden,toggle(){look(nextView(flight.voyage.view))},upright(){announce('横过手机，双手操作更清楚')}})
 // A phone can evict the WebGL context without hiding the document. Don't
 // let a race, an attack, or a held control advance behind a blank canvas.
 function resumeGraphics(){
   recovery?.remove();recovery=null;lastPulse=0;view.refresh()
 }
 $('canvas').addEventListener('webglcontextlost',e=>{
   e.preventDefault()
   hold=null;bridge.release();sound.idle();store()
   if(flight&&$('#drawer').hidden)spaceCard()
   if(!recovery){
     recovery=document.createElement('dialog')
     recovery.id='graphicsPause'
     recovery.oncancel=e=>e.preventDefault()
     document.body.append(recovery)
     if(recovery.showModal)recovery.showModal()
     else recovery.open=true
   }
   recovery.innerHTML='<b>正在恢复画面…</b><p role="status">飞行和战斗已暂停</p>'
 })
 $('canvas').addEventListener('webglcontextrestored',()=>{
   if(!recovery)return
   if(!(flight||raid||assault)||!$('#drawer').hidden)return resumeGraphics()
   recovery.innerHTML='<b>画面已恢复</b><button class="primary">继续</button>'
   const button=recovery.querySelector('button')
   button.onclick=resumeGraphics;button.focus()
 })
 // The choice of view is remembered for the next flight.
 function look(name){
   if(!flight)return
   flight.voyage.view=name
   if(!flight.trial){s.view=name;store()}
   bridge.view(name);document.body.classList.toggle('inside',inSpace(name));draw()
 }
 // Raids and flights move in real time. Dialogs hold them still.
 function pulse(now){
   requestAnimationFrame(pulse)
   // Slow frames take several small steps, so the pace never depends on the device.
   const span=lastPulse?Math.max(0,Math.min(.25,(now-lastPulse)/1000)):0
   const steps=Math.max(1,Math.ceil(span/(1/45))),dt=span/steps;lastPulse=now
   if(!active||recovery||document.hidden||!$('#drawer').hidden||document.body.classList.contains('hold')){
     if(flight||assault)view.interrupt()
     return sound.idle()
   }
   if(assault?.fleet){
     const g=assault.fleet
     if(!g.result){stepBattle(g,span*assault.speed);assault.fresh.push(...g.events);sound.field(g.events.filter(e=>e.type==='lost'));g.events=[]}
     assault.after=(assault.after??0)+(g.result?span:0)
     view.refresh();clashCard()
     if(g.result&&!assault.told){assault.told=true;setTimeout(()=>{if(assault?.fleet===g)endClash()},1300)}
     return
   }
   if(assault){
     const g=assault.siege
     for(let i=0;i<steps;i++){if(assault.drill)autopilot(g,assault.bearing);stepSiege(g,dt);g.fresh.push(...g.events);sound.field(g.events);g.events=[]}
     view.refresh();siegeCard()
     if(g.result&&!assault.told){assault.told=true;setTimeout(()=>{if(assault?.siege===g)endStorm()},1100)}
     return
   }
   if(flight){
     const v=flight.voyage
     if(v.over||v.cleared&&flight.duel){
       // Finish the last explosion without running the simulation or
       // advancing elapsed race time after victory.
       if((flight.fade??0)<.9){flight.fade=(flight.fade??0)+span;view.refresh()}
       return sound.idle()
     }
     const input=bridge.input(),news=[]
     for(let i=0;i<steps;i++){stepVoyage(v,input,dt);news.push(...v.events);v.events=[]}
     sound.fly(v,news);flight.events.push(...news)
     if(v.over||v.cleared&&v.duel||!flight.painted||now-flight.painted>=(quality==='eco'?31.5:14)){
       bridge.draw(v,now);flight.painted=now;view.refresh()
     }
     for(const e of news){
       if(e.type==='order'){
         const member=officer(e.id),spec=tactics[e.id]
         announce(member.name+' · '+spec.title+'　'+(e.id==='karim'?'已修复':e.id==='luo'?'射速 +40%':'减伤 75%'))
       }
       if(e.type==='gate'){sound.touch('note');spaceCard()}
       if(e.type==='contract'){
         sound.touch('done')
         if(flight.trial)bestTrial=Math.min(bestTrial||Infinity,v.contract.elapsed)
         announce(flight.trial?'试飞达成 · 试试模拟空战':'委托达成 · 安全返航领取奖励')
         spaceCard()
       }
       if(e.type==='found'&&!flight.trial&&!s.codex[e.kind])announce('发现新生物　'+beasts[e.kind].name)
       if(e.type==='song'&&!flight.trial)announce('记录完成　+'+amount(e.gold)+' 金币')
       if(e.type==='cleared'&&flight.trial){if(!v.over)finishTrial(v)}
       else if(e.type==='cleared'&&flight.duel){draw();setTimeout(()=>{if(flight?.voyage===v)homeward()},1500)}
       else if(e.type==='cleared'){colony.conclude(flight.id,true);store();announce(flight.op.name+'　已攻克　+'+loot(flight.op))}
     }
     if(v.over&&flight.trial)finishTrial(v)
     else if(v.over){draw();setTimeout(()=>{if(flight?.voyage===v)homeward()},1300)}
   }else if(raid&&screen==='world'){
     for(let i=0;i<steps;i++)stepRaid(raid,guard(),dt)
     view.refresh()
     if(raid.result)endRaid()
   }
 }
 document.addEventListener('visibilitychange',()=>{lastPulse=0;view.interrupt();bridge.release();if(document.hidden){sound.idle();store()}})
 requestAnimationFrame(pulse)
 function frameOnly(hidden){
   $('#hud').classList.toggle('hidden',hidden)
   view.frameOnly(hidden)
 }
 function toggle(){frameOnly(!$('#hud').classList.contains('hidden'))}
 for(const [name,title,fn] of [['eye','隐藏或显示',toggle],['aim','全景',()=>{if(screen==='world'){view.orbit();if(s.bases.length)choose(null)}else view.reset()}],['plus','放大',()=>view.zoom(.7)],['minus','缩小',()=>view.zoom(1.42)]]){
   const b=document.createElement('button')
   b.className='metal';b.id=name;b.ariaLabel=title;b.innerHTML=icon(name);b.onclick=fn
   $('#tools').append(b)
 }
 document.addEventListener('keydown',e=>{
   if(!recovery&&e.key==='Escape'){close();frameOnly(false)}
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
   $('.legend').textContent=screen==='siege'?'':screen==='space'?'船体 '+Math.ceil(flight.voyage.ship.hull)+'%'+(flight.voyage.kit.guard?' · 护盾 '+Math.ceil(flight.voyage.ship.guard):''):raid?'敌机 '+remaining(raid)+' 架 · 护盾 '+raid.shield+'%':!s.bases.length?'未开发世界 · 等待选址':near&&here()?.zone&&here().zone!=='land'?zones[here().zone].note:near&&here()?.type==='city'&&colony.inside(here().id).length?rank(here()):count===0?'落点已确认 · 等待开工':s.bases.length>1?s.bases.length+' 处基地'+(s.rails.length?' · '+s.rails.length+' 条铁路':''):count<5?'前哨基地':'联邦都市'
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
   const world=screen==='world',staff=s.officers
   dockBar.hidden=$('#dispatch').hidden||!s.bases.length
   $('#roster').hidden=!world
   $('#sail').hidden=!world||!colony.fleet(0)||!!raid
   const face=$('#roster span'),captain=officer(staff.seats.command??staff.seats.helm??staff.seats.supply)??officer('lan')
   if(face.dataset.id!==captain.id){face.dataset.id=captain.id;face.innerHTML=portrait(captain)}
   $('#roster em').hidden=!staff.tickets;$('#roster em').textContent=balance(staff.tickets)
   $('#dispatch').textContent=!world?'‹　返回母星':'指挥中心'+(s.jobs.length?'　队列 '+s.jobs.length:'')+'　›'
   if(screen==='space')spaceCard()
   else if(screen==='siege')siegeCard()
   else if(screen==='fleet'){
     card('联邦舰队　/　'+s.ships.length+' 艘','逐光号',s.ships.map(x=>ships[x.kind].role+' '+ships[x.kind].name).join('、'),'自由检视',view.inspect,null,false,!colony.sailing()&&['出航探索',()=>{show('world');destinations()}])
   }else if(screen==='dock'){
     card('轨道工业　/　已开启','轨道船坞','查看升降机所在的基地。','前往基地',()=>{show('world');choose({type:'base',id:s.buildings.find(b=>b.kind===LIFT)?.base??s.bases[0].id})},null)
   }else if(picked?.type==='landing'){
     card('曙光城　/　选址','选择落点','拖动母星，自由点选平地或水面。也可以直接寻找合适的港湾或海上平台。','推荐落点',()=>locate('land'),null,false,
       ['寻找海岸',()=>locate('coast')],['寻找海上',()=>locate('sea')])
   }else if(picked?.type==='ground'){
     const {kind,height,reason,zone}=picked,metres=height?'海拔 '+Math.round(height*160000)+' 米':'海平面'
     const offers=reason?[]:colony.foundOffers()
     if(offers.length&&!s.bases.length)offers[0].bonus=({
       land:'保留周边植被，沿街扩建。人口上限 +30',
       sea:'铺设浮台、栈桥和环形防波堤。人口上限 +30',
       coast:'沿水岸建造码头，向海面延伸街区。人口上限 +30'
     })[zone]
     if(offers.length)builder.open({key:'ground'+picked.at,title:kind,note:zone==='land'?metres+' · 可建设':zones[zone].note,aside:['换区位',locationOptions],tabs:[{id:'found',name:'建立基地',offers}]},plate)
     else card('地表　/　'+metres,kind,(reason||'基地数量已达上限')+'。',reason?'换区位':null,locationOptions,null)
   }else if(picked?.type==='buildingShip'){
     const job=s.jobs.find(j=>j.type==='ship'&&j.target===picked.kind&&j.base===picked.base)
     if(!job)return choose(null)
     const ship=ships[job.target],left=Math.max(1,Math.ceil((job.end-s.last)/1000))
     card('星港船台　/　'+ship.role,ship.name+'建造中','预计 '+left+' 秒后下线。可以离开船台，建造会继续。','返回',()=>choose(null),100*(s.last-job.start)/(job.end-job.start))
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
 const rank=b=>{const up=cityTiers[(b.tier??0)+1];const p=colony.plots(b.id);return 'Lv.'+colony.townLevel(b.id)+' '+cityTiers[b.tier??0].name+' · 建筑 '+p.used+'/'+p.cap+' · 繁荣 '+colony.glory(b.id)+(up?'/'+up.need:'')}
 function buildBar(){
   const b=baseOf(picked.base),lot=picked.type==='lot'
   const tabs=[]
   if(lot&&picked.plot)tabs.push({id:'build',name:b.type==='city'?'城市建筑':'基地设施',// A building asked for in a letter comes first.
     offers:colony.buildOffers(b.id).map(o=>{if(b.type!=='city')return o;const p=colony.preview(o.kind,b.id,picked.plot.x,picked.plot.y);return {...o,gain:p.gain,fuses:chainName(p.chain)}}).sort((x,y)=>(y.kind===picked.want)-(x.kind===picked.want)||!!y.fuses-!!x.fuses)})
   tabs.push({id:'ship',name:'飞船',offers:colony.shipOffers(b.id)},{id:'rail',name:'铁路',offers:colony.railOffers(b.id)})
   if(lot&&b.type==='city'&&colony.full(b.id)){
     const p=colony.plots(b.id),up=cityTiers[(b.tier??0)+1]
     return card(b.name+'　/　'+rank(b),'城区已满　'+p.used+' / '+p.cap,up?'繁荣达到 '+up.need+' 后升为 '+up.name+'，可建 '+up.plots+' 座。升级建筑或合成地标都能提高繁荣。':'已达最大规模。合成地标可以腾出空地，也可以继续升级建筑。','地标配方',recipes,up?100*colony.glory(b.id)/up.need:null)
   }
   const shown=tabs.filter(t=>t.offers.length)
   if(!shown.length)return card(baseTypes[b.type].name,b.name,lot?'这里放不下新的建筑，换一块更宽的空地。':'目前没有可建造的飞船。',null,null,null)
   builder.open({key:[picked.type,b.id,picked.want].join(),title:b.name,note:lot&&!picked.plot?'这里放不下建筑':b.type==='city'?rank(b):zones[b.zone].name+' · 飞船基地',aside:b.type==='city'&&['地标配方',recipes],tabs:shown,prefer:lot?null:'ship'},plate)
 }
 function buildingCard(){
   const b=colony.building(picked.id)
   if(!b)return choose(null)
   const site=siteOf(b.kind),p=colony.upgradeOffer(b.id),base=baseOf(b.base),town=base.type==='city'
   if(carry)return card(base.name+'　/　搬迁','把'+site.name+'搬到哪里？','点一块空地，花费 '+amount(colony.moveCost(b.id))+' 金币。'+(spots.length?'金色的位置能凑成地标。':''),'取消',()=>{carry=null;draw()},null)
   const peers=colony.inside(b.base),ties=town?around(b,peers).map(o=>[siteOf(o.kind).name,bond(b.kind,o.kind)]).filter(t=>t[1]):[]
   const detail=localEffect(base.zone,b.kind)+(town?'。繁荣 '+worth(b,peers)+(ties.length?'（'+ties.map(([n,v])=>n+' '+(v>0?'+':'')+v).join('，')+'）':''):''),chain=town?colony.mergeable(b.id):[],fee=colony.moveCost(b.id)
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
   if(!active||recovery||document.body.classList.contains('catalogue'))return
   if(flight?.trial){if($('#drawer').hidden)spaceCard();return}
   const slots=colony.cityLimit(),now=Date.now(),completed=colony.tick(now)
   celebrate()
   if(colony.cityLimit()>slots)announce('文明 Lv.'+colony.level()+'　可以建立第 '+colony.cityLimit()+' 座城市')
   if(completed.length||now-lastSave>5000){store();lastSave=now}
   // Hand the bottom card back to the next goal until the first ship flies.
   if(!s.ships.length&&completed.some(j=>j.type==='build'&&picked?.id===j.target&&!isLandmark(colony.building(j.target)?.kind)))choose(null)
   if(completed.some(j=>j.type==='ship'&&picked?.type==='buildingShip'&&picked.kind===j.target))choose(null)
   const learned=completed.filter(j=>j.type==='research'),works=completed.filter(j=>j.type!=='research'&&j.type!=='freight')
   for(const j of completed)if(j.type==='freight')announce(j.name)
   if(learned.length)announce('研究完成　'+learned.map(j=>j.name).join('、'))
   command.tick()
   if(completed.length)sound.touch('done')
   if(works.length)announce('完工　'+finished(works)+earned(works))
   payouts()
   const fresh=front.takeFresh()
   if(fresh.length&&!flight&&!assault)announce(fresh.length>1?'出现 '+fresh.length+' 个新任务':'新任务　'+fresh[0].title)
   const key=[Math.floor(now/1000),completed.length,raid?.shield].join('/')
   if(key!==lastFrame){
     if(flight){if($('#drawer').hidden)spaceCard()}
     else if(!assault)draw()
     lastFrame=key
   }
 }
 setInterval(advance,250)
 addEventListener('pagehide',store)
 return {view,sound,settings,hasSave:!!saved,
   catalogue,canBrowse:()=>species().length>0,
   trial:exit=>practice(exit),
   pause(save=true){if(active&&save)store();active=false;$('#hud').hidden=true;view.title(true)},
   resume(exit){
     onReturn=exit;active=true;$('#hud').hidden=false;view.title(false)
     if(!hasPlayed){s.last=Date.now();hasPlayed=true}
     const day=today(s.epoch,s.last),people=s.people,done=colony.tick(Date.now()),days=today(s.epoch,s.last)-day
     const works=done.filter(j=>j.type!=='freight')
     for(const j of done)if(j.type==='freight')announce(j.name)
     if(days>2)announce('离开了 '+days+' 天　人口 '+(s.people>=people?'+':'')+(s.people-people)+(works.length?'　完工 '+works.length+' 项'+earned(works):''))
     else if(works.length)announce('离线完工　'+finished(works)+earned(works))
     const news=colony.takeNews(),marks=news.filter(e=>e.type==='fuse');if(news.some(e=>e.type==='tier'))view.sync()
     if(marks.length)announce('合成地标　'+marks.map(e=>landmarks[e.kind].name).join('、'))
     payouts()
     if(!assault)show(screen==='space'?'world':screen)
     if(!s.bases.length){if(scenario)locate(scenario);else choose({type:'landing'})}
   }}
}
