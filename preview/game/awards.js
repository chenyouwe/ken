import {feats,upcoming} from './feats.js'
import {amount} from './format.js'
// Two tabs. Tasks wait to be collected here. Goals pay themselves.
export function createAwards({colony,dialog,changed,seen}){
  const s=colony.state,prize=f=>amount(f.gold)+' 金币 · '+amount(f.power)+' 能源'+(f.index!=null||f===s.owed?' · 招募券 ×'+(f.count??1):'')
  const row=(f,n,state,extra='')=>'<li'+(extra?' class="ready"':'')+'><b>'+f.name+'</b>'+(extra||'<span>'+state+'</span>')+'<small>'+prize(f)+'</small><i style="width:'+100*Math.max(0,n)/f.goal+'%"></i></li>'
  const take=(id,name)=>'<button class="take" data-take="'+id+'" aria-label="领取　'+name+'">领取</button>'
  let tab='tasks'
  function tasks(){
    const daily=colony.tasks(),ready=daily.filter(t=>t.ready),owed=s.owed
    // What can be collected comes first, what is already collected last.
    const order=t=>t.ready?0:t.paid?2:1
    return '<p>每个任务另送 1 张指挥官招募券。每天 0 点刷新，未领取的奖励会保留。</p>'+
      (owed.count?'<ul class="feats"><li class="ready"><b>之前完成的 '+owed.count+' 个任务</b>'+take('owed','之前的奖励')+'<small>'+prize(owed)+'</small><i style="width:100%"></i></li></ul>':'')+
      (daily.length?'<h3>今日任务　'+daily.filter(t=>t.ready||t.paid).length+' / '+daily.length+'</h3><ul class="feats">'+[...daily].sort((a,b)=>order(a)-order(b)).map(t=>row(t,t.paid||t.ready?t.goal:t.done,t.paid?'已领取':amount(t.done)+' / '+amount(t.goal),t.ready&&take(t.index,t.name))).join('')+'</ul>':'<p>建立第一座城市后开放。</p>')+
      (ready.length+(owed.count?1:0)>1?'<button class="take all" data-take="all">全部领取</button>':'')
  }
  function goals(){
    const done=feats.filter(f=>s.claimed[f.id])
    const next=upcoming(s.claimed).map(f=>({f,n:Math.min(f.goal,colony.progress(f.stat))})).sort((a,b)=>b.n/b.f.goal-a.n/a.f.goal)
    return '<p>达成后奖励自动到账，并出现下一个目标。</p>'+(next.length?'<h3>进行中</h3><ul class="feats">'+next.map(({f,n})=>row(f,n,f.goal>1?amount(n)+' / '+amount(f.goal):'未完成')).join('')+'</ul>':'')+
      (done.length?'<h3>已达成 '+done.length+' / '+feats.length+'</h3><p>'+done.map(f=>f.name).join('　·　')+'</p>':'')
  }
  const box=()=>document.querySelector('#details'),shown=()=>!document.querySelector('#drawer').hidden&&!!box().querySelector('.tabs')
  function paint(focus){
    seen(tab)
    const n=colony.collectable()
    box().innerHTML='<div class="tabs" role="tablist" aria-label="任务与成就">'+[['tasks','任务'],['goals','成就']].map(([id,name])=>'<button role="tab" id="tab-'+id+'" aria-controls="awardpage" aria-selected="'+(id===tab)+'" tabindex="'+(id===tab?0:-1)+'" data-tab="'+id+'">'+name+(id==='tasks'&&n?'<em>'+n+'</em>':'')+'</button>').join('')+
      '</div><div class="copy" id="awardpage" role="tabpanel" aria-labelledby="tab-'+tab+'">'+(tab==='tasks'?tasks():goals())+'</div>'
    box().querySelectorAll('[data-tab]').forEach(b=>{
      b.onclick=()=>open(b.dataset.tab,true)
      b.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')open(tab==='tasks'?'goals':'tasks',true)}
    })
    box().querySelectorAll('[data-take]').forEach(b=>b.onclick=()=>{
      const id=b.dataset.take;colony.collect(id==='all'?undefined:id==='owed'?id:Number(id));changed();paint(true)
    })
    if(focus)box().querySelector('[aria-selected=true]').focus({preventScroll:true})
  }
  function open(id='tasks',focus=false){
    tab=id
    if(!shown())dialog('任务与成就',[])
    document.querySelector('#sheet').scrollTop=0;paint(focus)
  }
  // Something finished while the page was open.
  return {open,refresh(){if(shown())paint(false)}}
}
