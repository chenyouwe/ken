import {createColony,sites,storageKey} from './colony.js'
import {simulate} from './defense.js'
import {symbols,icon,currency,tabs} from '../glyphs.js'

export function createCampaign({civilization,createView}){
 const $=s=>document.querySelector(s)
 document.body.insertAdjacentHTML('afterbegin',symbols)
 document.body.classList.add('campaign')
 let saved=null,persistent=true
 try{saved=JSON.parse(localStorage.getItem(storageKey))}catch{persistent=false}
 const colony=createColony(saved),s=colony.state
 let hasPlayed=!!saved,active=false,low=false,screen='world',id=colony.recommend(),onReturn,focus=false
 let lastSave=0,lastFrame='',fight=null,started=0
 const notice=document.createElement('output')
 notice.id='completion'
 notice.hidden=true
 $('#hud').append(notice)
 let expiration
 function announce(text){
   clearTimeout(expiration)
   notice.textContent=text
   notice.hidden=false
   expiration=setTimeout(()=>notice.hidden=true,2600)
 }
 const view=createView($('canvas'),({page,map,range})=>{
   if(page===0&&screen==='world')map($('#relay'),locationNode,true,false)
   else $('#relay').hidden=true
 },civilization)
 const locationNode={x:-.36,y:.08,z:.93}
 const city={type:'city',state:s,id}
 $('#sigil').innerHTML=civilization.crest
 $('#brand b').textContent=civilization.name
 $('#mail').innerHTML=icon('mail')
 $('#settings').innerHTML=icon('tune')
 $('#relay').innerHTML='<button id="land">⌖　曙光城　›</button>'
 $('#land').onclick=()=>show('city')
 $('#settings').onclick=settings
 $('#mail').onclick=report
 $('#dispatch').onclick=()=>screen==='battle'?report():directory()
 $('#dismiss').onclick=close
 $('#drawer').onclick=e=>{if(e.target===$('#drawer'))close()}
 function close(){$('#drawer').hidden=true}
 function dialog(title,actions,description=''){
   $('#subject').textContent=title
   $('#drawer').hidden=false
   $('#details').innerHTML=description?'<p>'+description+'</p>':''
   for(const [text,action] of actions){
     const button=document.createElement('button')
     button.textContent=text
     button.onclick=()=>{close();action()}
     $('#details').append(button)
   }
 }
 function settings(){
   const actions=[[low?'开启动态画面':'切换省电模式',()=>{low=!low;view.economy(low);document.body.classList.toggle('eco',low)}]]
   if(active&&!fight?.running)actions.push(['返回标题页',onReturn])
   dialog('画面与操作',actions,'单指旋转，双指缩放或平移。点地面移动，点建筑查看近景。右上角取景框可隐藏面板。'+(persistent?'进度保存在本浏览器。':'当前环境仅支持本次会话。'))
 }
 function report(){
   const [a,b]=colony.rates()
   dialog('文明简报',[[colony.battleDue()?'部署防线':'查看城区',()=>colony.battleDue()?show('battle'):directory()]],
    '每秒收入 '+a+' 金币、'+b+' 能源。离线最多累计 24 小时。<br>建成五种设施后，文明升至 6 级，必须守住曙光城才能继续扩建。'+(s.won?'<br>防卫战已获胜。':''))
 }
 function directory(){
   dialog('曙光城 · 区域规划',sites.map((site,i)=>{
     const p=colony.project(i)
     return [site.name+'　'+(p.lv?'Lv.'+p.lv:'未建')+'　'+(p.reason||'可施工'),()=>select(i)]
   }),'选择地块前往。两支施工队可同时工作。')
 }
 function select(i){
   id=i;city.id=id
   if(screen!=='city')show('city')
   view.focus(id);focus=true
   draw()
 }
 view.connect(s,i=>{
   if(screen==='battle')return
   if(i===undefined)show('city')
   else select(i)
 })
 function store(){
   if(!hasPlayed)return
   try{localStorage.setItem(storageKey,JSON.stringify(s))}catch{persistent=false}
 }
 function show(next){
   if(fight?.running)return
   close()
   screen=next;focus=false
   $('#relay').hidden=next!=='world'
   $('#hud').classList.remove('hidden')
   view.surface(null)
   if(next==='city')view.surface(city)
   if(next==='battle'){
     fight={...simulate(1,0),type:'battle',lane:1,running:false}
     view.surface(fight)
   }
   if(next==='fleet')view.setView(2)
   if(next==='dock')view.setView(1)
   $('#tools').hidden=next==='battle'
   draw()
 }
 function build(){
   colony.tick(Date.now())
   if(colony.battleDue())return show('battle')
   if(!colony.start(id))return draw()
   store();select(id)
 }
 function battleAction(){
   if(fight.running)return
   if(fight.result==='win'){id=city.id=colony.recommend();show('city');return}
   if(fight.result==='loss'){show('battle');return}
   started=performance.now()
   fight.running=true
   draw()
 }
 function toggle(){ $('#hud').classList.toggle('hidden') }
 for(const [name,title,fn] of [['eye','隐藏或显示',toggle],['aim','全景',()=>{view.reset();focus=false;draw()}],['plus','放大',()=>view.zoom(.78)],['minus','缩小',()=>view.zoom(1.28)]]){
   const b=document.createElement('button')
   b.className='metal';b.id=name;b.ariaLabel=title;b.innerHTML=icon(name);b.onclick=fn
   $('#tools').append(b)
 }
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'){close();$('#hud').classList.remove('hidden')}
 })
 const routes=[
   ['母星',0,()=>show('world')],['城市',1,()=>show('city')],
   ['规划',3,directory],['舰队',2,()=>show('fleet')],
   ['船坞',4,()=>s.levels[6]?show('dock'):select(6)]
 ]
 function navigation(){
   const navKey=[screen,fight?.running,fight?.lane,fight?.result].join('/')
   if($('nav').dataset.key===navKey)return
   $('nav').dataset.key=navKey
   $('nav').replaceChildren()
   const battle=screen==='battle'
   const buttons=battle?['左翼','中路','右翼'].map((n,i)=>[n,2,()=>{fight.lane=i;draw()}]):routes
   buttons.forEach(([text,img,fn],i)=>{
     const b=document.createElement('button')
     b.innerHTML=tabs[img]+text
     b.disabled=battle&&(fight.running||!!fight.result)
     b.classList.toggle('on',battle?fight.lane===i:['world','city','','fleet','dock'][i]===screen)
     b.onclick=fn
     $('nav').append(b)
   })
 }
 function card(tag,name,description,button,action,progress,disabled=false){
   const key=[name,button,disabled,screen,id].join('/')
   if($('article').dataset.key===key){
     $('article small').textContent=tag
     $('article .hint').textContent=description
     $('.progress i').style.width=progress+'%'
     $('article button').onclick=action
     return
   }
   $('article').dataset.key=key
   $('article').innerHTML='<div class="info"><div><small>'+tag+'</small><h2>'+name+'</h2></div><button class="primary">'+button+'</button></div><div class="hint">'+description+'</div><div class="progress"><i style="width:'+progress+'%"></i></div>'
   $('article button').disabled=disabled
   $('article button').onclick=action
 }
 function draw(){
   view.refresh()
   const p=colony.project(id),site=sites[id],due=colony.battleDue()
   const level=colony.level()
   $('#brand small').textContent='LV.'+level
   $('.meter').style.setProperty('--completed',((level-1)/7*100)+'%')
   const count=s.levels.filter(Boolean).length
   const values=[100+s.levels[1]*40+s.levels[3]*30,Math.floor(s.gold),Math.floor(s.power),0]
   if(!$('#resources').children.length)$('#resources').innerHTML=values.map((v,i)=>'<button>'+currency[i]+'<span></span></button>').join('')
   document.querySelectorAll('#resources button').forEach((b,i)=>{
     b.lastChild.textContent=values[i]>9999?(values[i]/1000).toFixed(1)+'K':values[i]
     b.onclick=report
   })
   $('#caption small').textContent=screen==='battle'?'DEFENSE  /  01':screen==='city'?'DAWN  /  01':'HELIOS  /  01'
   $('#caption h1').textContent=({world:civilization.home,city:'曙光城',fleet:'逐光号',dock:'轨道船坞',battle:'母星防卫战'})[screen]
   $('.legend').textContent=screen==='battle'?'敌方火力　4　/　12　/　4':screen==='city'?'点建筑靠近 · 点地面移动':count===0?'荒原 · 等待开拓':count<5?'前哨基地':'联邦都市'
   $('#dispatch').textContent='城区规划　'+count+' / 7　　施工队 '+s.jobs.length+' / 2　›'
   navigation()
   if(screen==='battle'){
     const {hp,result,shield,running}=fight
     $('#dispatch').textContent='敌舰耐久　'+hp.join('　 /　 ')+'　　护盾 '+shield+'%'
     card('LV.06　/　守住曙光城',result==='loss'?'防线失守':result==='win'?'守卫成功':running?'自动交战中':'部署逐光号',
       result==='loss'?'中路重舰火力最高，尝试集中拦截。':result==='win'?'工地已恢复，下一步建设星网高塔。':'选择下方防线，母星炮台支援三路。',
       running?'交战中':result==='win'?'返回城市':result?'重新布阵':'开始战斗',battleAction,shield,running)
   }else if(due){
     card('LV.06　/　紧急警报','母星遇袭','守住城市才能继续扩建。','部署防线',()=>show('battle'),100)
   }else if(screen==='fleet'){
     card('侦察舰　/　01','逐光号','第六级出战，负责拦截敌舰。','自由检视',view.inspect,100)
   }else if(screen==='dock'){
     card('轨道工业　/　已开启','星港船台','查看城市中的船台与运输线路。','查看船台',()=>select(4),100)
   }else if(p.job){
     const k=(s.last-p.job.start)/(p.job.end-p.job.start)
     card('施工中 · '+Math.ceil((p.job.end-s.last)/1000)+' 秒',site.name,site.bonus,focus?'并行建造':'查看施工',focus?directory:()=>select(id),100*k)
   }else if(screen==='world'){
     card('主线　/　'+(count===0?'让第一座城市通电':'建设曙光城'),count===7?'扩建城市':site.name,site.bonus,'进入城市',()=>show('city'),100*count/7)
   }else{
     const blocked=p.reason&&p.reason.startsWith('先建'),all=s.levels.every(l=>l===3)
     const label=all?'全城满级':p.lv===3?'下一工程':blocked?'看前置':p.reason||(p.lv?'升级':'建造')
     card('LV.'+p.lv+'　'+(p.lv===3?'已满级':p.gold+' 金币 · '+p.power+' 能源 · '+p.seconds+' 秒'),site.name,site.bonus,label,
       p.lv===3?()=>select(colony.recommend()):blocked?()=>select(site.needs.find(i=>!s.levels[i])):build,p.lv/3*100,all||!!(p.reason&&!blocked&&p.lv!==3))
   }
 }
 function advance(){
   if(!active)return
   const now=Date.now(),completed=colony.tick(now)
   if(completed.length||now-lastSave>5000){store();lastSave=now}
   if(screen==='battle'&&fight.running){
     Object.assign(fight,simulate(fight.lane,Math.floor((performance.now()-started)/1050)))
     if(fight.result){
       fight.running=false
       if(fight.result==='win'){s.won=true;store()}
     }
   }
   if(colony.battleDue()&&screen!=='battle'){if(!$('#inspection').hidden)$('#leave').click();show('battle')}
   if(completed.length&&!colony.battleDue()){
     const names=completed.map(i=>sites[i].name+' Lv.'+s.levels[i]).join(' · ')
     announce('完工　'+names)
   }
   if(completed.includes(id)){id=city.id=colony.recommend();focus=false;if(screen==='city')view.reset()}
   const key=[Math.floor(now/1000),completed.length,fight?.shield].join('/')
   if(key!==lastFrame){draw();lastFrame=key}
 }
 setInterval(advance,250)
 addEventListener('pagehide',store)
 return {settings,hasSave:!!saved,pause(){active=false;store();$('#hud').hidden=true;view.title(true)},
   resume(exit){
     onReturn=exit;active=true;$('#hud').hidden=false;view.title(false)
     if(!hasPlayed){s.last=Date.now();hasPlayed=true}
     const finished=colony.tick(Date.now())
     if(finished.length)announce('离线完工　'+finished.map(i=>sites[i].name).join(' · '))
     id=city.id=colony.recommend()
     show(colony.battleDue()?'battle':screen==='battle'?'city':screen)
   }}
}
