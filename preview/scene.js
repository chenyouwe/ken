import {symbols,currency,icon,tabs,schematic,drive} from './glyphs.js'

export function createGame({civilization, createView, session}){
  let returnToMenu
  const $=s=>document.querySelector(s)
  document.body.insertAdjacentHTML('afterbegin',symbols)
  $('#sigil').innerHTML=civilization.crest
  $('#brand b').textContent=civilization.name
  document.title=civilization.title+' · '+civilization.name
  let low=false, scanned=false
  const stats = session.resources
  function balances(){
   $('#resources').innerHTML=stats.map(([name,num],i)=>'<button aria-label="'+name+' '+num+'">'+currency[i]+num+'</button>').join('')
   document.querySelectorAll('#resources button').forEach((button,i)=>button.onclick=()=>dialog(stats[i][0],row('当前储备',stats[i][1])+'<p>'+stats[i][2]+'</p>'))
  }
  balances()
  const pin=$('#pin'),relay=$('#relay'),thruster=$('#thruster')
  function marker(el,svg,label,val,act){
   el.innerHTML='<svg class="trace" viewBox="0 0 141 50"><path d="M0 50 31 5H141" fill="none" stroke="currentColor"/></svg><button aria-label="'+label+'"><b></b><span>'+icon(svg)+label+' <em>'+val+'</em></span></button>'
   el.querySelector('button').onclick=act
  }
  marker(pin,'warehouse','轨道船坞','68%',()=>go(1))
  marker(relay,'cube','能源中枢','',()=>go(4))
  marker(thruster,'scan','离子引擎','LV.08',()=>dialog('离子引擎',row('改装进度','42%')+row('预计完工','00:09:46')+row('升级后航速','+12%')))
  const view=createView($('canvas'),({page,map,station,lightNode,engine,range})=>{
   if(page===0){
     map(pin,station,true,true);map(relay,lightNode,true,false)
   }else pin.hidden=relay.hidden=true
   if(page===2&&scanned)map(thruster,engine,false,true)
   else thruster.hidden=true
   const n=page===1?range*5:range
   $('#ticks').style.setProperty('--index',Math.min(94,Math.max(0,8*Math.log2(n)+14))+'%')
  },civilization)
  function trigger(el,name,fn){
   el.innerHTML=icon(name);el.onclick=fn
  }
  const toggleHud=()=>$('#hud').classList.toggle('hidden')
  for(let [name,title,act] of [['eye','显示或隐藏界面',toggleHud],['aim','镜头复位',view.reset],['plus','放大',()=>view.zoom(.79)],['minus','缩小',()=>view.zoom(1.265)]]){
   const b=document.createElement('button')
   b.title=title;b.id=name;b.className='metal';b.setAttribute('aria-label',title)
   trigger(b,name,act);$('#tools').append(b)
  }
  function row(a,b,muted=false){
   return '<div class="row'+(muted?' muted':'')+'"><span>'+a+'</span><strong>'+b+'</strong></div>'
  }
  let previous
  function dialog(title,details,cta,callback){
   if($('#drawer').hidden)previous=document.activeElement
   $('#drawer').hidden=false;$('#subject').textContent=title
   $('#details').innerHTML=details+(cta?'<button class="primary">'+cta+'</button>':'')
   if(cta)$('#details button').onclick=()=>{close();callback()}
   $('#dismiss').focus()
  }
  function close(){$('#drawer').hidden=true;previous?.focus()}
  $('#dismiss').onclick=close
  $('#drawer').onclick=e=>{if(e.target===$('#drawer'))close()}
  window.onkeydown=e=>{
   if(e.key==='Escape'){close();$('#hud').classList.remove('hidden')}
   if(e.key==='Tab'&&!$('#drawer').hidden){
     e.preventDefault()
     const buttons=[...document.querySelectorAll('#drawer button')]
     const index=buttons.indexOf(document.activeElement)
     buttons[(index+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus()
   }
  }
  function bulletin(){
   $('#mail').classList.remove('alert')
   dialog('文明简报',row('卫星运输器',session.collected?'能源已入库':'1,200 能源待收取')+row('轨道船坞','装配进度 68%')+row('逐光号','引擎升级 42%'),'前往仓库',()=>go(4))
  }
  trigger($('#mail'),'mail',bulletin)
  function settings(){
   dialog('画面与操作',row('渲染模式',low?'省电':'精细')+'<p>拖动旋转，双指或滚轮缩放。双指同向拖动或按住鼠标右键平移。点击取景框隐藏面板，再次点击恢复。</p><p>省电模式降低渲染精度并暂停持续动效。</p>',low?'切换到精细模式':'切换到省电模式',()=>{low=!low;document.body.classList.toggle('eco',low);view.economy(low)})
   if(returnToMenu){
     const exit=document.createElement('button')
     exit.id='returnTitle'
     exit.textContent='返回标题页'
     exit.onclick=()=>{close();returnToMenu()}
     $('#details').append(exit)
   }
  }
  trigger($('#settings'),'tune',settings)
  function queue(){
   dialog('并行建造',row('船坞　/　轨道船坞扩建','68%')+row('民生　/　住宅区扩建','32%')+'<p>20 名工人正在装配新船台，完工后新增 1 条装配线。</p>','查看舰队',()=>go(2))
  }
  function formation(){
   dialog('舰队编制',row('01　侦察舰 · 逐光','LV. 08')+row('02　运输舰 · 远帆','LV. 06')+row('03　巡航舰 · 极昼','LV. 04')+row('04　母舰','LV. 21 解锁',true)+row('05　巡航舰','LV. 25 解锁',true)+row('06　巡航舰','LV. 31 解锁',true))
  }
  function research(){
   dialog('轨道输电',row('输电效率','提升 8%')+row('科研人员','30 人')+row('剩余时间','00:24:00')+'<p>升级输电阵列，降低卫星与母星之间的能源损耗。</p>')
  }
  function collect(){
   if(!session.collect())return go(0)
   balances();$('nav .alert')?.classList.remove('alert');go(4)
  }
  const actions=[()=>go(1),queue,formation,research,collect]
  const head=[
   ['HELIOS  /  01',civilization.home,'母星',civilization.era],
   ['ORBITAL  /  04','轨道船坞','工业区','装配视角'],
   ['SC–01  /  LUX','逐光号','侦察舰','舰体检视'],
   ['TECH  /  03','联邦科学院','科研','轨道输电'],
   ['DEPOT  /  02','能源仓库','母星','安全储备']
  ]
  function go(i){
   const [code,name,a,b]=head[i]
   $('#caption small').textContent=code;$('h1').textContent=name
   $('.legend').innerHTML=a+'<i>//</i>'+b
   $('#fleetActions').hidden=i!==2
   const info=[
    ['工业区　/　扩建中','轨道船坞','LV.04　<i>→　05</i>','进入船坞','00:18:24',68],
    ['船台 01　/　施工中','结构装配','20 人　<i>+1 装配线</i>','建造队列','00:18:24',68],
    ['舰队　/　03 艘在役','离子引擎','LV.08　<i>航速 +12%</i>','查看编队','00:09:46',42],
    ['研究中　/　能源','轨道输电','LV.03　<i>回运 +8%</i>','研究详情','00:24:00',56],
    ['卫星运输　/　安全仓','能源储备',session.collected?'已入库 1,200':'<i>+1,200</i>',session.collected?'返回母星':'收取能源','库存容量',session.collected?78:75]
   ][i]
   const [tag,title,num,act,time,progress]=info
   $('article').innerHTML=`<div class="info ${i<3?'dock':''}">${i<2?schematic():i===2?drive():''}
   <div><small>${tag}</small><h2>${title}</h2><strong>${num}</strong></div>
   <button class="primary">${act}${icon('right')}</button></div>
   <div class="bar"><time>${icon(i===4?'cube':'timer')}${time}</time><div class="progress"><i style="width:${progress}%"></i></div>${progress}%</div>`
   $('article button').onclick=actions[i]
   let msg=[session.collected?'卫星能源已入库':'卫星运输器已返航','住宅区扩建','当前舰位','科研人员','母星能源'][i]
   let val=[session.collected?'已收取':'+1,200 能源','32%','03 / 06','30 人',stats[2][1]][i]
   $('#dispatch').innerHTML='<span class="badge">'+['星网','并行建造','编队','研究','库存'][i]+'</span>'+msg+'<strong>'+val+'</strong>'+icon('right')
   $('#dispatch').onclick=[()=>go(4),queue,formation,research,()=>$('#resources button:nth-child(3)').click()][i]
   document.querySelectorAll('nav button').forEach((e,j)=>{e.classList.toggle('on',i===j);e.setAttribute('aria-pressed',String(j===i))})
   view.setView(i<=2?i:0)
  }
  function scan(){
   $('#alt').innerHTML=icon(scanned?'cube':'scan')+(scanned?'实体显示':'全息扫描')
   $('#alt').setAttribute('aria-pressed',String(scanned))
   view.scan(scanned)
  }
  $('#inspect').innerHTML=icon('eye')+'自由检视'
  $('#inspect').onclick=view.inspect
  $('#alt').onclick=()=>{scanned=!scanned;scan()}
  scan()
  ;['母星','建造','舰队','科研','仓库'].forEach((name,j)=>{
   const b=document.createElement('button')
   b.innerHTML=tabs[j]+name;b.onclick=()=>go(j)
   if(j===4)b.classList.add('alert')
   $('nav').append(b)
  })
  go(0)

  return {
    settings,
    pause(){
      returnToMenu=null
      $('#hud').hidden=true
      view.title(true)
    },
    resume(onReturn){
      returnToMenu=onReturn
      view.title(false)
      $('#hud').hidden=false
    }
  }
}
