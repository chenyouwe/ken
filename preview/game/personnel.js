import {balance} from './format.js'
import {tactics} from './tactics.js'
import {roster,officer,ability,posts,MAX_RANK,EXCHANGE,ELITE,LEGEND,DAILY_SIGNALS} from './officers.js'

// One texture for the entire crew, including dialogue and the flight manifest.
export function portrait(o){
  const i=roster.indexOf(o)
  return '<i aria-hidden="true" class="portrait" style="--u:'+i%3*50+'%;--v:'+Math.floor(i/3)*50+'%"></i>'
}
export function speaker(name){
  const o=roster.find(x=>x.name===name)
  return o?portrait(o):''
}
const perk=(o,rank,full=false)=>ability(o,rank)+(tactics[o.id]?'<br>指挥技 · '+tactics[o.id].name+'（每航次 1 次）'+(full?'<br>'+tactics[o.id].detail:''):'')
export function manifest(crew){
  const members=Object.values(crew.state.seats).map(officer)
  return members.length?'<div class="manifest">'+members.map(o=>'<div>'+portrait(o)+'<b>'+o.name+'</b><span>'+perk(o,crew.rank(o.id),true)+'</span></div>').join('')+'</div>':''
}

export function createPersonnel({colony,dialog,changed,sound,hub,awards}){
  const c=colony.officers,r=c.state
  const button=(key,label,cls='',disabled=false)=>'<button data-crew="'+key+'" class="'+cls+'"'+(disabled?' disabled':'')+'>'+label+'</button>'
  const grade=o=>'<span class="grade">'+o.grade+'</span>'
  const points=n=>'<span class="pips" aria-label="'+n+' 星">'+'★'.repeat(n)+'<i>'+'★'.repeat(MAX_RANK-n)+'</i></span>'
  const tally=()=>'<div class="purse"><span>招募券 <b>'+balance(r.tickets)+'</b></span><span>勋章 <b>'+balance(r.medals)+'</b></span>'+button('rules','招募规则','subtle')+'</div>'
  const actions=()=>'<div class="sign">'+button('draw:1','招募一次<small>1 张招募券</small>','',r.tickets<1)+button('draw:5','招募五次<small>5 张招募券</small>','bright',r.tickets<5)+'</div>'+
    '<div class="guarantee">至多 <b>'+(ELITE-r.elite)+'</b> 抽出 SR 或以上　·　至多 <b>'+(LEGEND-r.legend)+'</b> 抽出 SSR</div>'
  let returnTo=hub,tab='line',results=null
  function paint(title,html,keep=false){
    const sheet=document.querySelector('#sheet'),top=keep?sheet.scrollTop:0
    dialog(title,[])
    const box=document.querySelector('#details')
    box.innerHTML='<section class="personnel">'+html+'</section>'
    sheet.scrollTop=top
    box.firstChild.onclick=e=>{
      const el=e.target.closest('button[data-crew]')
      if(!el||el.disabled)return
      const [key,id]=el.dataset.crew.split(':')
      if(key==='draw'){
        colony.tick(Date.now())
        const cards=c.draw(+id)
        if(!cards.length)return main()
        results=cards;changed();sound.touch(cards.some(x=>officer(x.id).grade==='SSR')?'tier':'done');reveal()
      }else if(key==='detail')detail(id)
      else if(key==='rules')rules()
      else if(key==='dailies')awards()
      else if(key==='back')returnTo()
      else if(key==='line'||key==='all'){tab=key;main()}
      else if(key==='results')reveal()
      else if(key==='exchange'||key==='assign'||key==='promote'){
        // Settle income and any projects under the previous team first.
        colony.tick(Date.now())
        const ok=c[key](id)
        if(ok){changed();sound.touch(key==='assign'?'pick':'upgrade')}
        detail(id,true)
      }
    }
  }
  function tile(o,extra='',cls=''){
    const n=c.rank(o.id)
    return button('detail:'+o.id,portrait(o)+grade(o)+
      (extra?'<em>'+extra+'</em>':'')+
      '<div><b>'+o.name+'</b>'+(n?points(n):'<small>'+posts[o.post]+' · 未获得</small>')+'</div>',
      'person '+o.grade+' '+cls+(n?'':' unknown'))
  }
  function main(){
    results=null
    const line=Object.entries(posts).map(([id,label])=>{
      const o=officer(r.seats[id])
      const candidate=officer({helm:'lan',command:'qi',supply:'sera'}[id])
      return o?tile(o,label):button('all',portrait(candidate)+'<div><b>'+label+'席</b><small>待任命 · 查看档案</small></div>','empty')
    }).join('')
    const all=roster.map(o=>tile(o,c.assigned(o)?'在任':c.rank(o.id)?posts[o.post]:'')).join('')
    const selected=tab==='line'
    paint('指挥官',tally()+'<div class="personTabs">'+button('line','现役编队',selected?'current':'')+button('all','档案　'+Object.keys(r.ranks).length+' / '+roster.length,selected?'':'current')+'</div>'+
      '<div class="crewGrid">'+(selected?line:all)+'</div><div class="crewActions">'+
      (selected?(Object.keys(r.seats).length?'<ul class="talents">'+Object.keys(posts).map(id=>{
        const o=officer(r.seats[id])
        return o?'<li><b>'+o.name+'</b><span>'+perk(o,c.rank(o.id))+'</span></li>':''
      }).join('')+'</ul>':'<p>建城赠送 5 张招募券。每个席位的首位指挥官会自动上阵，点档案可换人或升星。</p>'):'<p>点头像查看专长。每席一人，换人免费。可用 '+EXCHANGE+' 枚勋章定向招募未获得的指挥官。</p>')+
      actions()+'<div class="crewLinks">'+button('dailies','做任务领券　›','subtle')+button('back','‹　返回','subtle')+'</div></div>')
  }
  function reveal(){
    const cards=results.map(({id,repeat,seated},i)=>{
      const o=officer(id)
      return '<div class="reveal" style="--order:'+i+'">'+tile(o,repeat?'勋章 +1':seated?'新 · 已上阵':'新获得','won')+'<small>'+posts[o.post]+' · '+o.title+'</small></div>'
    }).join('')
    const single=results.length===1?officer(results[0].id):null
    paint('招募完成',tally()+'<div aria-live="polite" class="crewGrid winnings'+(single?' single':'')+'">'+cards+'</div>'+
      (single?'<p class="wonSkill">'+ability(single,c.rank(single.id))+'</p>':'<p>点头像查看专长或换人，重复档案已转为勋章。</p>')+
      button('line','查看编队','fill')+actions())
  }
  function detail(id,keep=false){
    const o=officer(id),n=c.rank(id),active=c.assigned(o),prev=officer(r.seats[o.post])
    const equip=!n?button('exchange:'+id,'定向招募　'+balance(r.medals)+' / '+EXCHANGE+' 勋章','bright fill',r.medals<EXCHANGE):
      (active?'<div class="onDuty">已任命 · '+posts[o.post]+'席</div>':button('assign:'+id,prev?'上阵　替换'+prev.name:'任命为'+posts[o.post]+'指挥官','bright fill'))+
      (n<MAX_RANK?button('promote:'+id,'升至 '+(n+1)+' 星　'+balance(r.medals)+' / '+n+' 勋章','fill',r.medals<n):'<p>已升至满星</p>')
    paint(o.title,'<div class="bio '+o.grade+'">'+portrait(o)+'<div>'+grade(o)+'<h3>'+o.name+'</h3>'+points(n)+'<p>「'+o.quote+'」</p></div></div>'+
      '<div class="ability"><small>'+posts[o.post]+'席 · '+(n?'当前专长':'一星专长')+'</small><b>'+ability(o,n||1)+'</b>'+
      (n&&n<MAX_RANK?'<small>下一星</small><span>'+ability(o,n+1)+'</span>':'')+'</div>'+
      (tactics[id]?'<div class="ability orderInfo"><small>指挥技 · 每次出航可用 1 次</small><b>'+tactics[id].title+'</b><span>'+tactics[id].detail+'</span></div>':'')+equip+
      button(results?'results':'all',results?'‹　招募结果':'‹　全部档案','subtle')+button('line','查看编队　›','subtle right'),keep)
  }
  function rules(){
    paint('招募规则','<p>指挥官以战术档案形式加入，剧情按原进度推进。每个席位只有在任者的专长生效，替换不消耗资源。每次出航可以点飞行面板上的战术指挥官头像，施放一次指挥技。</p>'+
      '<h3>招募券从哪里来</h3><p>建城赠送 5 张。每完成一个剧情任务、每领取一个日常任务各得 1 张。每天前 '+DAILY_SIGNALS+' 次完成飞行委托并安全返航各得 1 张，今日还可得 '+c.ticketsLeft()+' 张。</p>'+
      '<h3>所有指挥官共用一个卡池</h3><p>基础概率为 R 67%、SR 27%、SSR 6%。每档 3 人等概率。连续 4 次 R 后，下一抽的 R 改为 SR。连续 14 次未获得 SSR 后，下一抽必得 SSR。</p>'+
      '<p>单抽、五连抽共用计数。获得 SR 或更高会重置 5 抽计数，获得 SSR 还会重置 15 抽计数。累计招募 '+r.draws+' 次。</p>'+
      '<p>重复档案转为 1 枚通用勋章。升至二至五星各需 1、2、3、4 枚。也可用 '+EXCHANGE+' 枚兑换任意未获得的档案，兑换不改变招募计数。</p>'+
      button(results?'results':'line','‹　返回','fill'))
  }
  return {open(back=hub){returnTo=back;tab='line';main()}}
}
