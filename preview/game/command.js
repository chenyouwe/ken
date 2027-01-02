// Pages of the command centre: quests, great minds, research, refit, rivals and duels.
// Each page draws itself into the shared sheet and redraws after an order.
import {amount,balance} from './format.js'
import {MAIN,sites} from './colony.js'
import {speaker,portrait} from './personnel.js'
import {roster} from './officers.js'
import {chapters,cast,lines,RING} from './story.js'
import {techs,routes,routeLevels,LAB} from './research.js'
import {systems,guns,skills,REFIT} from './refit.js'
import {units,supports,heartOf} from './siege.js'
import {ranks,SIEGE,DUEL,SPITE,FULLSIEGES,FULLDUELS,storyDuels} from './rivals.js'
import {sector,sectors} from './sectors.js'
import {TURRET} from './invasion.js'
import {greats} from './greats.js'
import {classes,weapons,formations,ARMADA,FULLBATTLES} from './armada.js'
export function createCommand({colony,dialog,changed,announce,travel}){
  const s=colony.state,F=colony.front,f=F.state,box=()=>document.querySelector('#details')
  let page=null
  const row=(a,b)=>'<span>'+a+'</span><b>'+b+'</b>',ledger=l=>'<div class="ledger">'+l.join('')+'</div>'
  const btn=(act,text,{off,cls='',label}={})=>'<button class="'+cls+'" data-do="'+act+'"'+(off?' disabled':'')+(label?' aria-label="'+label+'"':'')+'>'+text+'</button>'
  const clock=ms=>{const m=Math.ceil(ms/1000);return m>=3600?Math.floor(m/3600)+' 小时 '+Math.floor(m%3600/60)+' 分':m>=60?Math.floor(m/60)+' 分 '+m%60+' 秒':m+' 秒'}
  const stars=n=>'<span class="stars" aria-label="'+n+' 星">'+[0,1,2].map(i=>i<n?'★':'☆').join('')+'</span>'
  const talk=lines=>'<div class="talk">'+lines.map(([who,text])=>'<p>'+speaker(who)+'<b>'+who+'</b><small>'+cast[who]+'</small><span>'+text+'</span></p>').join('')+'</div>'
  // title and html may be functions, so a page can be redrawn in place.
  function show(id,title,html,acts={},keep=false){
    const top=keep?document.querySelector('#sheet').scrollTop:0
    if(!keep||page?.id!==id)dialog(title,[])
    page={id,title,html,acts};box().innerHTML='<div class="copy page">'+html()+'</div>'
    box().firstChild.onclick=e=>{const b=e.target.closest('[data-do]');if(!b||b.disabled)return;const [act,...arg]=b.dataset.do.split(':');page.acts[act]?.(...arg)}
    document.querySelector('#sheet').scrollTop=top
  }
  const again=()=>page&&show(page.id,page.title,page.html,page.acts,true)
  const open=()=>!document.querySelector('#drawer').hidden&&!!box().querySelector('.page')&&page
  const order=(no,good)=>{changed();if(no)announce(no);else if(good)announce(good);again()}

  // ---- Hub.
  function hub(){
    const lv=colony.level(),now=F.active(),ready=now.filter(q=>q.done).length,places=colony.greats.open(),busy=f.lab.length,tile=(id,name,note,need=0,dot='')=>btn('go:'+id,'<b>'+name+(dot?'<em>'+dot+'</em>':'')+'</b><small>'+(lv<need?'文明 Lv.'+need+' 开放':note)+'</small>',{off:lv<need,cls:'tile'})
    const up=colony.climb(),back=f.log.filter(l=>l.fresh).length
    show('hub','指挥中心',()=>'<p>文明 Lv.'+up.now+'　'+(up.kinds?'再建成一种新设施就能升级（'+up.have+' / 7）':'发展点 '+up.have+' / '+up.need)+'　'+btn('go:climb','怎么升级',{cls:'link'})+'</p>'+
      btn('go:personnel',portrait(roster[0])+portrait(roster[1])+portrait(roster[2])+'<span><b>指挥官</b><small>已获得 '+Object.keys(s.officers.ranks).length+' / 9　招募券 '+balance(s.officers.tickets)+' 张</small></span><i>›</i>',{cls:'officerBanner'})+
      '<div class="tiles">'+
      tile('story','任务',now.length?'进行中 '+now.length+' 个':f.chapter>=chapters.length?'全部完成':'等待触发',0,ready||'')+
      tile('great','伟人',s.greats.length+' / '+colony.greats.places()+' 位',0,places?'!':'')+
      tile('sail','出航探索',colony.fleet(0)?'星区、据点和首领':'需要逐光号')+
      tile('rivals','进攻电脑基地','今天满额 '+Math.max(0,FULLSIEGES-F.today().sieges)+' 次',SIEGE,back||'')+
      tile('duels','星舰对战',ranks[f.rank]+'　'+'★'.repeat(f.mark),DUEL)+
      tile('armada','舰艇大战',ranks[f.armada.rank]+'　'+'★'.repeat(f.armada.mark),ARMADA)+
      tile('refit','飞船改装','累计 '+Object.values(f.modules).reduce((a,b)=>a+b,0)+' 级',REFIT)+
      tile('lab','研究所',busy?'研究中 '+busy+' 项':'空闲',LAB,F.routeOpen()?'!':'')+
      tile('bases','基地与舰队',s.bases.length+' 处基地　'+s.ships.length+' 艘船')+
      tile('alerts','来袭与远征',travel.alerts()?travel.alerts()+' 场可处理':'暂无')+'</div>',{go:id=>id==='alerts'?travel.openAlerts():({story,great,armada,rivals,duels,refit,lab,climb}[id]??travel[id])()})
  }
  function climb(){
    const m=F.merit(),up=colony.climb()
    const missing=sites.slice(0,MAIN).map((x,i)=>({...x,id:i})).filter(x=>!s.levels[x.id])
    const build=up.kinds?'<h3>待建主要设施　'+missing.length+' / '+MAIN+'</h3>'+
      missing.map(x=>btn('build:'+x.id,x.name+'　·　'+(x.place.includes('city')?'城市':'飞船基地')+'　›')).join(''):''
    show('climb','怎么升级',()=>'<p>集齐七种主要设施即可升到 Lv.8。农场、防空避难所和炮塔提供服务。Lv.8 后按发展点升级。</p>'+build+ledger([
      row('建筑','七种主要设施，每级 1 点'),row('剧情任务','每个 3 点'),row('研究、改装','每级 1 点'),row('进攻对手','每颗星 1 点，最多 30 点'),row('对战段位','每段 2 点'),row('图鉴、航线','每种生物 1 点，每条航线 3 点'),row('飞行委托','每个星区每类委托首次交付 1 点')])+
      '<p>现在　建筑 '+(colony.points()-m)+' 点，其余 '+m+' 点'+(up.kinds?'。':'，离 Lv.'+(up.now+1)+' 还差 '+Math.max(0,up.need-up.have)+' 点。')+'</p>'+btn('back','‹　指挥中心'),{back:hub,build:id=>travel.goal({stat:'facility:'+id})})
  }

  // ---- Quests. Every line side by side, nothing in a fixed order.
  const reached=q=>100*q.goals.reduce((n,g)=>n+g.have/g.goal,0)/q.goals.length
  function story(){
    show('story','任务',()=>{
      const all=F.quests(),live=all.filter(q=>q.open&&!q.told).sort((a,b)=>b.done-a.done),on=F.current()?.id
      const wait=all.filter(q=>!q.open&&!q.told),next=Object.keys(lines).map(k=>wait.find(q=>q.line===k)).filter(Boolean)
      return '<p>任务随你的建造和探索出现，可以同时进行，也可以搁置。</p>'+btn('daily','每日任务与成就'+(colony.collectable()?'　'+colony.collectable()+' 项可领取':'')+'　›')+
        (live.length?'<h3>进行中　'+live.length+'</h3><ul class="feats">'+live.map(q=>'<li class="'+(q.done?'ready':'')+'"><b>'+lines[q.line]+' · '+q.title+(q.id===on?'　追踪中':'')+'</b>'+btn('open:'+q.id,q.done?'完成':'查看',{cls:'take',label:(q.done?'完成':'查看')+q.title})+
          '<small>'+q.goals.map(g=>g.name+(g.goal>1?'　'+amount(g.have)+' / '+amount(g.goal):'')).join('<br>')+'</small><i style="width:'+reached(q)+'%"></i></li>').join('')+'</ul>':'')+
        (next.length?'<h3>尚未出现</h3><ul class="feats">'+next.map(q=>'<li><b>'+lines[q.line]+'</b><small>出现条件　'+q.waits.map(w=>w.name).join('、')+'</small></li>').join('')+'</ul>':'')+past()+btn('back','‹　指挥中心')
    },{back:hub,read,daily:()=>travel.daily(),open:id=>F.quest(id).done?finish(id):quest(id)})
  }
  function quest(id){
    const q=F.quest(id);if(!q?.open)return story()
    show('quest',q.title,()=>{const c=F.quest(id);return '<p class="act">'+lines[c.line]+'</p>'+talk(c.lines)+'<ul class="feats goals">'+c.goals.map(g=>'<li class="'+(g.have>=g.goal?'met':'')+'"><b>'+g.name+'</b><span>'+(g.have>=g.goal?'已完成':g.goal>1?amount(g.have)+' / '+amount(g.goal):'未完成')+'</span><i style="width:'+100*g.have/g.goal+'%"></i></li>').join('')+'</ul>'+
      '<p>奖励　'+amount(c.gold)+' 金币 · 发展点 3 · 招募券 1</p>'+(c.done?btn('done','完成任务',{cls:'main'}):btn('go','前往',{cls:'main'}))+(f.track===id?'':btn('track','追踪这个任务'))+btn('back','‹　任务')},
      {done:()=>finish(id),go(){F.track(id);changed();travel.goal(F.quest(id).goals.find(g=>g.have<g.goal),q)},track(){F.track(id);order('','正在追踪　'+q.title)},back:story})
  }
  const past=()=>f.chapter?'<h3>已完成 '+f.chapter+' / '+chapters.length+'</h3><div class="chips">'+chapters.map((c,i)=>f.told[c.id]?btn('read:'+i,c.title,{cls:'chip'}):'').join('')+'</div>':''
  function read(i){const c=chapters[i],pick=c.choice?.[f.choice[c.id]??0];show('read',c.title,()=>talk(c.open)+'<hr>'+talk(c.close)+(pick?'<p>你的选择　'+pick[0]+'</p>':'')+btn('back','‹　任务'),{back:story})}
  // The closing words come first, then the choice, where there is one.
  function finish(id=F.current()?.id){
    const c=id&&F.quest(id);if(!c?.open||!c.done)return story()
    const settle=pick=>{const r=F.advance(id,pick);if(r){changed();announce('任务完成　'+r.title+'　+'+amount(r.gold)+' 金币　招募券 +1')}story()}
    show('finish',c.title,()=>talk(c.close)+(c.choice?c.choice.map((o,i)=>btn('pick:'+i,'<b>'+o[0]+'</b><small>'+o[1]+'　'+gift(o[2])+'</small>',{cls:'tile wide'})).join(''):btn('pick:0','领取 '+amount(c.gold)+' 金币和 1 张招募券',{cls:'main'})),{pick:i=>settle(Number(i))})
  }
  // ---- Great minds. A choice is final, so it is confirmed first.
  function great(){
    show('great','伟人',()=>{
      const G=colony.greats,left=G.open()
      return '<p>名额等于最高的城市等级，最多 5 位。效果对整个文明生效，选定后不能更换。</p>'+ledger([row('已招募',s.greats.length+' / '+G.places()),row('最高城市等级',G.places()?'Lv.'+G.places():'尚未建城')])+
        '<ul class="feats">'+greats.map(g=>'<li class="'+(G.has(g.id)?'met':'')+'"><b>'+g.name+'　'+g.title+'</b>'+(G.has(g.id)?'<span>已招募</span>':btn('ask:'+g.id,left?'招募':'名额已满',{cls:'take',off:!left,label:'招募'+g.name}))+'<small>'+g.text+'</small></li>').join('')+'</ul>'+btn('back','‹　指挥中心')
    },{back:hub,ask(id){
      const g=greats.find(g=>g.id===id)
      show('greatask','招募'+g.name+'？',()=>'<p>'+g.text+'。占用 1 个名额，之后不能更换。</p>'+btn('yes','确认招募',{cls:'main'})+btn('back','‹　返回'),{back:great,yes(){if(colony.greats.recruit(id)){changed();announce(g.name+'　已加入')}great()}})
    }})
  }
  const gift=g=>[g.gold&&'+'+amount(g.gold)+' 金币',g.power&&'+'+amount(g.power)+' 能源',g.people&&'+'+g.people+' 居民',g.ore&&'+'+g.ore[1]+' '+sectors.find(x=>x.id===g.ore[0]).ore.name].filter(Boolean).join('　')
  function ring(){
    show('ring','合环工程',()=>{const n=F.ringNeeds();return '<p>把断开六十年的轨道环重新接上。完成后，它会横在母星的夜空里。</p>'+ledger([row('金币',amount(s.gold)+' / '+amount(n.gold)),row('能源',amount(s.power)+' / '+amount(n.power)),row(n.oreName,balance(n.have)+' / '+n.ore)])+btn('close','合环',{cls:'main',off:!n.ready})+
      (n.have<n.ore?btn('mine','前往暗域采集暗质　›'):'')},
      {mine:()=>travel.plan(sector(RING.ore[0]),'mining'),close(){if(F.closeRing()){changed();travel.ring()}}})
  }

  // Freight uses the normal persistent job queue. It does not consume
  // the player's ship, triggers or daily exploration rewards.
  function freight(){
    show('freight','远帆号 · 采矿派遣',()=>{
      const j=colony.shipment()
      if(j){
        const area=sector(j.target)
        return '<p>远帆号正在'+area.name+'作业。返航后矿物会自动入库，离线也能完成。</p>'+
          ledger([row('将带回',area.ore.name+' ×'+j.ore),row('还需',clock(j.end-s.last))])+
          '<p>逐光号可以照常执行委托。</p>'+btn('back','‹　返回航线')
      }
      const building=s.jobs.find(x=>x.type==='ship'&&x.target===1)
      return '<p>在同一星区亲自交付四类委托即可开通商路。派遣每次跑一趟，只带回矿物，不占用满载次数。</p>'+
        (!colony.fleet(1)?btn('dock',building?'远帆号建造中　'+clock(building.end-s.last):'前往船台建造远帆号　›',{cls:'main',off:!!building}):'')+
        sectors.slice(0,s.charted).map(x=>{
          const p=colony.freightOffer(x.id),need=colony.log.next(x.id)
          const extra=need?'商路 '+colony.log.count(x.id)+' / 4　前往未完成委托 ›':p.reason||'查看费用 ›'
          return btn((need?'fly:':'offer:')+x.id,'<b>'+x.name+' · '+x.ore.name+' ×'+p.ore+'　'+p.minutes+' 分钟</b>'+
            '<small>'+amount(p.gold)+' 金币 · '+amount(p.power)+' 能源<br>'+extra+'</small>',{cls:'tile wide',off:!need&&!!p.reason})
        }).join('')+btn('back','‹　返回航线')
    },{back:travel.sail,dock:travel.shipyard,
      fly:id=>travel.plan(sector(id),colony.log.next(id)),offer})
    function offer(id){
      const x=sector(id),p=colony.freightOffer(id)
      if(p.reason)return freight()
      show('offer','派遣至'+x.name,()=>'<p>立即支付费用。'+p.minutes+' 分钟后，远帆号自动带回 '+p.ore+' 份'+x.ore.name+'。</p>'+
        ledger([row('现有'+x.ore.name,balance(s.ores[id]??0)+' 份'),row('金币费用',p.gold.toLocaleString('zh-CN')),row('能源费用',p.power.toLocaleString('zh-CN'))])+
        btn('send','确认派遣',{cls:'main'})+btn('back','‹　返回'),{back:freight,send(){
          if(colony.dispatch(id)){changed();announce('远帆号已出发　'+x.name)}
          else announce(colony.freightOffer(id).reason)
          freight()
        }})
    }
  }

  // ---- Research and routes.
  function lab(){
    show('lab','研究所',()=>{
      const next=routeLevels.find(l=>l>colony.level()),jobs=f.lab
      return (F.routeOpen()?'<h3>选择进化路线</h3><p>立刻生效，永久保留。没选的以后还能拿到。</p>'+routes.filter(r=>!F.has(r.id)).map(r=>btn('route:'+r.id,'<b>'+r.name+'</b><small>'+r.text+'</small>',{cls:'tile wide'})).join(''):'')+
        '<h3>研究　'+jobs.length+' / '+F.lines()+' 条线占用</h3><ul class="feats lab">'+techs.map(t=>{const p=F.project(t.id);return '<li class="'+(p.busy?'busy':'')+'"><b>'+t.name+'　Lv.'+p.level+'</b>'+(p.top?'<span>已完成</span>':p.busy?'<span>还需 '+clock(p.busy.end-s.last)+'</span>':btn('study:'+t.id,p.reason==='研究线占用中'?'排队中':p.reason&&p.reason.includes('不足')?p.reason:'研究',{off:!!p.reason,cls:'take',label:'研究'+t.name}))+
          '<small>每级 '+t.text+(p.top?'':'<br>'+amount(p.gold)+' 金币 · '+amount(p.power)+' 能源 · '+clock(p.time))+'</small><i style="width:'+(p.busy?100*(s.last-p.busy.start)/(p.busy.end-p.busy.start):p.level*20)+'%"></i></li>'}).join('')+'</ul>'+
        (f.routes.length?'<h3>进化路线</h3>'+ledger(f.routes.map(id=>{const r=routes.find(r=>r.id===id);return row(r.name,r.text)})):'')+(next&&f.routes.length<2?'<p>下一条路线在文明 Lv.'+next+' 开放。</p>':'')+btn('back','‹　指挥中心')},
      {study:id=>order(F.study(id)),route:id=>{if(F.pickRoute(id))order('','进化路线　'+routes.find(r=>r.id===id).name)},back:hub})
  }

  // ---- The flagship.
  function refit(){
    show('refit','飞船改装',()=>{
      const k=F.kit(),fire=Math.round(colony.firepower()*k.power)
      const supply=systems.map(x=>F.refit(x.id)).find(r=>r.reason==='矿物不足')
      const get=supply?btn('supply',colony.open(supply.ore)?'采集'+supply.oreName+'　·　'+sector(supply.ore).name+'　›':'开通'+sector(supply.ore).name+'航线　›'):''
      return ledger([row('火力',fire),row('护盾',Math.round(k.guard)),row('航速','+'+Math.round((k.speed-1)*100)+'%'),row('减伤',Math.round((1-1/k.tough)*100)+'%')])+'<ul class="feats">'+systems.map(x=>{const r=F.refit(x.id);return '<li><b>'+x.name+'　Lv.'+r.level+'</b>'+(r.top?'<span>已满级</span>':btn('fit:'+x.id,r.reason||'改装',{off:!!r.reason,cls:'take',label:'改装'+x.name}))+
        '<small>每级 '+x.bonus+(r.top?'':'<br>'+amount(r.gold)+' 金币 · '+r.oreName+' '+balance(r.have)+' / '+r.count)+'</small><i style="width:'+r.level*10+'%"></i></li>'}).join('')+'</ul>'+
        get+'<h3>主炮类型</h3>'+guns.map(g=>{const ok=F.gunOpen(g);return btn('arm:'+g.id,'<b>'+g.name+(f.gun===g.id?'　使用中':'')+'</b><small>'+(ok?g.text:'主炮 Lv.'+g.level+' 开放。'+g.text)+'</small>',{cls:'tile wide'+(f.gun===g.id?' on':''),off:!ok})}).join('')+
        '<h3>飞船技能</h3>'+ledger(skills.map(x=>row(x.name,x.level<=colony.level()?x.text+' 冷却 '+x.wait+' 秒':'文明 Lv.'+x.level+' 开放')))+'<p>升级星港船台和建造磐石级也会提高火力。</p>'+btn('back','‹　指挥中心')},
      {fit:install,arm:id=>{F.arm(id);order('')},back:hub,supply(){
        const need=systems.map(x=>F.refit(x.id)).find(r=>r.reason==='矿物不足')
        if(need&&colony.open(need.ore))travel.plan(sector(need.ore),'mining')
        else travel.sail()
      }})
    function install(id){
      const r=F.refit(id)
      if(r.reason||colony.spare(r.ore)>=r.count)return order(F.fit(id))
      const use=r.ore===RING.ore[0]?'合环工程':'下一条航线'
      show('reserve','使用预留矿物？',()=>'<p>改装'+r.name+'会用掉 '+r.count+' 份'+r.oreName+'，其中 '+(r.count-colony.spare(r.ore))+' 份已为'+use+'预留。改装后还需重新采集。</p>'+
        btn('mine','先去采集'+r.oreName,{cls:'main'})+btn('confirm','仍然改装')+btn('back','‹　返回改装'),
        {mine:()=>travel.plan(sector(r.ore),'mining'),confirm(){const no=F.fit(id);changed();if(no)announce(no);refit()},back:refit})
    }
  }

  // ---- Rivals.
  const summary=b=>b.filter(x=>x.kind===TURRET).length+' 座炮塔　'+b.length+' 座建筑'
  function rivals(){
    f.log.forEach(l=>l.fresh=false);changed()
    show('rivals','进攻对手',()=>'<p>星际公约保护其他玩家的母星。这里是电脑模拟的基地。瘫痪指挥塔、摧毁一半、全歼各得一星。</p><ul class="feats">'+
      F.rivals().map(r=>'<li><b>'+r.name+'　Lv.'+r.level+'</b>'+btn('view:'+r.id,'查看',{cls:'take',label:'查看'+r.name+'的基地'})+'<small>'+r.town+'　'+summary(r.buildings)+'<br>最多 '+amount(r.loot*F.siegeShare())+' 金币</small></li>').join('')+'</ul>'+
      '<p>'+(F.siegeShare()===1?'今天还有 '+(FULLSIEGES-F.today().sieges)+' 次满额收获。':'今天的满额收获已用完，之后按四分之一计算。')+'累计 '+f.stars+' 颗星。</p>'+btn('squad','编队　'+F.load(F.squadron())+' / '+F.capacity())+btn('reroll','换一批对手')+(F.home().length>2?btn('drill','防守演习　用自己的基地'):'')+
      (f.log.length?'<h3>防守记录</h3><ul class="feats">'+f.log.map(l=>'<li><b>'+l.from.name+(l.held?'　被击退':'　攻破防线')+'</b>'+(l.back?btn('view:'+l.from.id,'反击',{cls:'take',label:'反击'+l.from.name}):'<span>'+(l.settled?'已反击':l.held?'+'+amount(l.gold)+' 金币':'')+'</span>')+'<small>摧毁 '+Math.round(l.share*100)+'%'+(l.toll?'　损失 '+amount(l.toll)+' 能源':'　没有损失')+'</small></li>').join('')+'</ul>':'')+
      '<p>对手由电脑生成。'+(colony.level()>=SPITE?'进攻模拟基地后，电脑才会反击，二十小时最多一次，只损失少量能源。升级炮塔可以守住。':'')+'</p>'+btn('back','‹　指挥中心'),
      {view:briefing,squad,reroll(){F.reroll();changed();again()},drill:()=>travel.drill(),back:hub})
  }
  function plan(b){
    const heart=heartOf(b)?.id
    return '<svg class="plan" viewBox="-13 -13 26 26" role="img" aria-label="基地布局"><circle r="12.1" class="edge"/>'+b.map(x=>'<rect x="'+(x.x-1.5)+'" y="'+(-x.y-1.5)+'" width="3" height="3" rx=".4" class="'+(x.id===heart?'heart':x.kind===TURRET?'gun':x.kind===5?'tower':'')+'"/>'+(x.kind===TURRET?'<circle cx="'+x.x+'" cy="'+-x.y+'" r="'+[6.4,7.2,8][x.level-1]+'" class="reach"/>':'')+'<text x="'+x.x+'" y="'+(-x.y+.6)+'">'+x.level+'</text>').join('')+'</svg>'
  }
  function briefing(id){
    const r=F.target(id);if(!r)return rivals()
    show('brief',r.name,()=>{const no=F.siegeBar(id),q=F.squadron(),sup=F.support();return '<p>'+(r.text??r.town+'　Lv.'+r.level)+'</p>'+plan(r.buildings)+'<p class="legend2"><i class="heart"></i>指挥塔　<i class="gun"></i>炮塔与射程　<i class="tower"></i>高塔</p>'+
      ledger([row('编队',Object.entries(q).map(([k,n])=>units[k].name+' '+n).join('、')),row('支援',Object.entries(sup).filter(e=>e[1]).map(([k,n])=>supports[k].name+' '+n).join('、')),row('出击费用',amount(F.siegeCost())+' 能源'),row('收获',r.story?(f.done[id]?'已攻破':'推进任务'):'最多 '+amount(r.loot*F.siegeShare())+' 金币')])+
      btn('start',no||'出击',{cls:'main',off:!!no})+btn('squad','调整编队')+btn('back','‹　返回')},{start:()=>travel.siege(id),squad:()=>squad(()=>briefing(id)),back:r.story?story:rivals})
  }
  function squad(then=rivals){
    const q={...F.squadron()},cap=F.capacity()
    show('squad','编队',()=>'<p>容量 '+F.load(q)+' / '+cap+'。磐石级、天穹级和「突击编组」研究可以扩大容量。</p><ul class="feats squad">'+Object.entries(units).map(([k,u])=>'<li><b>'+u.name+'</b>'+(F.known(k)?'<div class="step">'+btn('less:'+k,'−',{off:!q[k],label:'减少'+u.name})+'<output>'+(q[k]??0)+'</output>'+btn('more:'+k,'+',{off:F.load(q)+u.cost>cap,label:'增加'+u.name})+'</div>':'<span>文明 Lv.'+u.level+' 开放</span>')+'<small>'+u.text+'　占 '+u.cost+'</small></li>').join('')+'</ul>'+btn('save','保存编队',{cls:'main',off:!F.load(q)}),
      {less:k=>{q[k]--;again()},more:k=>{q[k]=(q[k]??0)+1;again()},save(){F.muster(Object.fromEntries(Object.entries(q).filter(e=>e[1])));changed();then()}})
  }
  function siegeResult(r,drill){
    if(drill)return show('after',drill.stars<2?'防线守住了':'防线被攻破',()=>'<p>'+(drill.stars?stars(drill.stars)+'　':'')+'进攻方摧毁了 '+Math.round(drill.share*100)+'%。这是演习，没有损失。</p><p>炮塔放在指挥塔四周、互相能照应的位置，更难被逐个击破。升级炮塔提高射程和火力。</p>'+btn('back','返回母星',{cls:'main'}),{back:()=>travel.close()})
    show('after',r.win?'进攻成功':'进攻失败',()=>'<p>'+stars(r.stars)+'　摧毁 '+Math.round(r.share*100)+'%</p>'+(r.gold?ledger([row('金币','+'+amount(r.gold))]):'')+(r.win?'':'<p>没有额外损失。先看布局，从炮塔最少的一侧投放，盾卫艇走在前面。</p>')+
      (r.rival.story&&r.win?btn('story','查看任务',{cls:'main'}):btn(r.rival.story||!r.win?'retry':'more',r.win?'下一个对手':'再试一次',{cls:'main'}))+btn('back','返回母星'),{story,more:rivals,retry:()=>briefing(r.rival.id),back:()=>travel.close()})
  }

  // ---- Duels.
  function duels(){
    show('duels','星舰对战',()=>{const no=F.duelBar();return '<p class="rank"><b>'+ranks[f.rank]+'</b>　'+'★'.repeat(f.mark)+'☆'.repeat(3-f.mark)+'</p><p>赢得三颗星升一段，输了不掉段。破盾后敌舰暂停开火，短时间内受到的伤害提高 25%。</p><ul class="feats">'+F.duelists().map(d=>'<li><b>'+d.name+'　'+d.tag+'</b>'+btn('fight:'+d.id,no?'—':'迎战',{cls:'take',off:!!no,label:'迎战'+d.name})+
      '<small>'+d.ships.map(x=>x.hull==='cruiser'?'重巡':'侦察舰').join(' + ')+'　'+sectors.find(x=>x.id===d.arena).name+'<br>'+amount(d.loot*(F.today().duels<FULLDUELS?1:.25))+' 金币 · '+'★'.repeat(d.stars)+'</small></li>').join('')+'</ul><p>'+(no||'每场 '+amount(F.duelCost())+' 能源。')+(F.today().duels<FULLDUELS?'今天还有 '+(FULLDUELS-F.today().duels)+' 场满额收获。':'今天的满额收获已用完，之后按四分之一计算。')+'对手由电脑驾驶。</p>'+btn('refit','飞船改装')+btn('back','‹　指挥中心')},
      {fight:id=>travel.duel(id),refit,back:hub})
  }
  function duelBrief(id){
    const d=storyDuels[id]
    show('duelbrief',d.name,()=>{const no=F.duelBar(),mates=F.mates(1);return '<p>'+d.text+'</p><p>横向移动躲开齐射，导弹近身时用冲刺。集中火力破盾，趁敌舰停火追击。</p>'+ledger([row('敌舰',d.ships.map(x=>x.name).join('、')),row('战场',sectors.find(x=>x.id===d.arena).name),row('僚舰',mates.length?mates.map(m=>m.name).join('、'):'无'),row('出击费用',amount(F.duelCost())+' 能源')])+btn('fight',no||'迎战',{cls:'main',off:!!no})+btn('refit','飞船改装')+btn('back','‹　任务')},{fight:()=>travel.duel(id),refit,back:story})
  }
  function duelResult(d,r){
    show('after',r.win?'胜利':'落败',()=>'<p>'+(r.up?'升段　'+ranks[f.rank]:r.win?(d.story?d.name+'　已击败':'★'.repeat(d.stars)+'　'+ranks[f.rank]):'舰队已撤回，装备与僚机保留。')+'</p>'+(r.gold?ledger([row('金币','+'+amount(r.gold))]):'')+(r.win?'':'<p>被导弹锁定时用冲刺躲开。打不动就先改装主炮和护盾。</p>')+
      (d.story?r.win?btn('story','查看任务',{cls:'main'}):btn('retry','再来一次',{cls:'main'})+btn('refit','飞船改装'):btn('more',r.win?'下一场':'换个对手',{cls:'main'})+btn('refit','飞船改装'))+btn('back','返回母星'),{story,retry:()=>duelBrief(d.id),more:duels,refit,back:()=>travel.close()})
  }
  // ---- Fleet battles. Everything is settled here; the fight runs itself.
  const fl=F.flotilla,lineup=list=>{const n={};for(const x of list)n[x.kind]=(n[x.kind]??0)+1;return Object.entries(n).map(([k,c])=>classes[k].name+(c>1?' ×'+c:'')).join('、')}
  const versus=(mine,theirs)=>formations[mine].beats===theirs?'克制对手':formations[theirs].beats===mine?'被对手克制':'互不克制'
  function armada(){
    show('armada','舰艇大战',()=>{const no=fl.bar(),mine=fl.might();return '<p class="rank"><b>'+ranks[f.armada.rank]+'</b>　'+'★'.repeat(f.armada.mark)+'☆'.repeat(3-f.armada.mark)+'</p><p>舰队自动交战，胜负看升级、阵型和克制。三颗星升一段，输了不掉段。</p>'+
      ledger([row('我方战力',amount(mine)),row('阵型',formations[fl.form()].name),row('参战',fl.ready().length+' 艘')])+btn('yard','布阵与升级',{cls:'main'})+
      '<h3>选择对手</h3><ul class="feats">'+fl.opponents().map(o=>'<li><b>'+o.name+'　'+o.tag+'</b>'+btn('view:'+o.id,'查看',{cls:'take',label:'查看'+o.name})+'<small>战力 '+amount(o.might)+'　'+formations[o.form].name+'（'+versus(fl.form(),o.form)+'）<br>'+lineup(o.ships)+'<br>'+amount(o.loot*fl.share())+' 金币 · '+'★'.repeat(o.stars)+'</small></li>').join('')+'</ul><p>'+(no||'每场 '+amount(F.duelCost())+' 能源。')+(fl.share()===1?'今天还有 '+(FULLBATTLES-F.today().fleets)+' 场满额收获。':'今天的满额收获已用完，之后按四分之一计算。')+'对手由电脑生成。</p>'+btn('back','‹　指挥中心')},
      {yard,view:versusPage,back:hub})
  }
  function versusPage(id){
    const o=fl.opponents().find(o=>o.id===id);if(!o)return armada()
    show('armadabrief',o.name,()=>{const no=fl.bar(),mine=fl.form();return ledger([row('战力',amount(fl.might())+' 对 '+amount(o.might)),row('对方阵型',formations[o.form].name),row('我方阵型',formations[mine].name+' · '+versus(mine,o.form)),row('战场',sector(o.arena).name),row('出击费用',amount(F.duelCost())+' 能源')])+
      '<h3>对方舰队</h3>'+ledger(o.ships.map(x=>row(classes[x.kind].name+'　Lv.'+x.level,weapons[x.weapon].name+' · '+(x.row==='front'?'前排':'后排'))))+picker()+btn('start',no||'开战',{cls:'main',off:!!no})+btn('yard','布阵与升级')+btn('back','‹　返回')},
      {start:()=>travel.clash(id),form:k=>{fl.arrange(k);order('')},yard:()=>yard(()=>versusPage(id)),back:armada})
  }
  const picker=()=>'<h3>我方阵型</h3>'+Object.entries(formations).map(([k,x])=>btn('form:'+k,'<b>'+x.name+(fl.form()===k?'　使用中':'')+'</b><small>'+x.text+'。克制'+formations[x.beats].name+'</small>',{cls:'tile wide'+(fl.form()===k?' on':'')})).join('')
  function yard(back=armada){
    const then=typeof back==='function'?back:armada
    show('yard','布阵与升级',()=>'<p>侦察舰克制母舰，母舰克制巡航舰，巡航舰克制侦察舰。前排吸引火力。</p>'+picker()+'<h3>舰船　战力 '+amount(fl.might())+'</h3><ul class="feats yard">'+fl.ships().map(x=>{const c=fl.cost(x.index);return '<li><b>'+x.name+'　Lv.'+x.level+'</b>'+(c.top?'<span>已满级</span>':btn('up:'+x.index,c.reason||'升级',{cls:'take',off:!!c.reason,label:'升级'+x.name}))+
      '<small>'+classes[x.kind].name+(x.away?'　派遣中，缺席':'')+(c.top?'':'　'+amount(c.gold)+' 金币')+'</small><div class="choices">'+['front','back'].map(r=>btn('row:'+x.index+':'+r,r==='front'?'前排':'后排',{cls:'chip'+(x.row===r?' on':'')})).join('')+Object.entries(weapons).map(([k,w])=>btn('gun:'+x.index+':'+k,w.name,{cls:'chip'+(x.weapon===k?' on':'')})).join('')+'</div></li>'}).join('')+'</ul>'+
      ledger(Object.values(weapons).map(w=>row(w.name,w.text)))+btn('back','‹　返回'),
      {form:k=>{fl.arrange(k);order('')},up:i=>order(fl.upgrade(Number(i)),'升级完成'),row:(i,r)=>{fl.equip(Number(i),{row:r});order('')},gun:(i,k)=>{fl.equip(Number(i),{weapon:k});order('')},back:then})
  }
  function clashResult(r,g){
    const line=side=>g.ships.filter(x=>x.side===side).map(x=>row(x.name+(x.hp>0?'':'　失去战斗力'),'伤害 '+amount(Math.round(x.dealt))+(x.healed>1?' · 修理 '+amount(Math.round(x.healed)):'')))
    show('after',r.win?'胜利':'落败',()=>'<p>'+(r.up?'升段　'+ranks[f.armada.rank]:r.win?'★'.repeat(r.foe.stars)+'　'+ranks[f.armada.rank]:'舰队已撤回，没有其他损失。')+'　用时 '+Math.round(g.time)+' 秒</p>'+(r.gold?ledger([row('金币','+'+amount(r.gold))]):'')+(r.win?'':'<p>'+(versus(g.sides[0],g.sides[1])==='被对手克制'?'这次阵型被对手克制，换一种再试。':'升级舰船，或调整武装和站位再试。')+'</p>')+
      btn(r.win?'more':'retry',r.win?'下一场':'调整再战',{cls:'main'})+btn('yard','布阵与升级')+btn('back','返回母星')+'<h3>我方</h3>'+ledger(line(0))+'<h3>对方</h3>'+ledger(line(1)),
      {more:armada,retry:()=>versusPage(r.foe.id),yard,back:()=>travel.close()})
  }
  let timer=-1
  return {hub,story,quest,finish,great,armada,clashResult,freight,lab,refit,rivals,briefing,squad,siegeResult,duels,duelBrief,duelResult,ring,climb,clear(){page=null},
    // Avoid replacing the control between pointerdown and click.
    tick(){
      const second=Math.floor(s.last/1000)
      if(timer===second||!open()||!['lab','freight'].includes(page.id)||box().querySelector('button:active'))return
      timer=second;again()
    }}
}
