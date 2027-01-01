// The build bar: one row of photographed models per category. It only ever
// receives offers that the chosen place can really carry out.
import {amount} from './format.js'
export function createBuilder({colony,view,act}){
  let open='',tab='',drawn=''
  const picture=(kind,o)=>kind==='rail'?'<svg viewBox="0 0 92 66" aria-hidden="true"><path d="M30 60L42 10M62 60L50 10M34 46H58M36.5 35H55.5M39 25H53M31 57H61" stroke="currentColor" stroke-width="2.4" fill="none"/></svg>':
    '<img alt="">'
  return {open({key,title,note,tabs,prefer,aside},plate){
    if(key!==open){open=key;tab=prefer??tabs[0].id;drawn=''}
    if(!tabs.some(t=>t.id===tab))tab=tabs[0].id
    const article=plate(),{offers}=tabs.find(t=>t.id===tab)
    const first=tab==='found'&&offers.length===1&&offers[0].type==='city'&&!offers[0].gold
    const state=JSON.stringify([key,tab,tabs.map(t=>t.id),offers.map(o=>[o.kind,o.type,o.to,o.gold,o.reason,o.gain,o.fuses])])
    if(state!==drawn||!article.querySelector('.offers')){
      // Keep the row where the player scrolled it when only prices change.
      const kept=drawn&&JSON.parse(drawn)[1]===tab?article.querySelector('.offers')?.scrollLeft??0:0
      drawn=state
      article.innerHTML='<header><h2></h2><span class="note"></span>'+(aside?'<button class="aside">'+aside[0]+'</button>':'')+'</header>'+
        (tabs.length>1?'<div class="tabs" role="tablist">'+tabs.map(t=>'<button role="tab" aria-selected="'+(t.id===tab)+'" data-tab="'+t.id+'">'+t.name+'</button>').join('')+'</div>':'')+
        '<div class="offers'+(first?' landingChoice':'')+'">'+offers.map((o,i)=>'<button data-offer="'+i+'"'+(o.fuses?' class="golden"':'')+(o.reason?' disabled':'')+'><span class="photo">'+picture(tab,o)+'</span><b>'+(first?'曙光城':o.name)+'</b><span class="gain">'+(o.fuses?'<mark>凑成　'+o.fuses+'</mark>':'')+o.bonus+(o.gain===undefined?'':'<i class="'+(o.gain<0?'down':'up')+'">繁荣 '+(o.gain>0?'+':'')+o.gain+'</i>')+'</span><span class="bill">'+
          (o.reason?'<em>'+(o.reason==='金币不足'?'<span data-short="'+i+'"></span>':o.reason)+'</em>':'')+(o.gold?amount(o.gold)+' 金币':first?'免费建立城市　›':'免费')+(o.settlers?'<strong>完工 +'+o.settlers+' 人口</strong>':'')+'</span></button>').join('')+'</div>'
      article.querySelectorAll('[data-offer] .photo img').forEach(img=>{
        const offer=offers[img.closest('[data-offer]').dataset.offer]
        view.thumbnail(tab==='found'?offer.type:tab,offer.kind??'').then(src=>{
          if(img.isConnected)img.src=src
        })
      })
      article.querySelector('.offers').scrollLeft=kept
      article.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;drawn='';this.open({key,title,note,tabs,aside},plate)})
      article.querySelectorAll('[data-offer]').forEach(b=>b.onclick=()=>{const o=offers[b.dataset.offer];act(tab,o.type??o.to??o.kind)})
    }
    if(aside)article.querySelector('.aside').onclick=aside[1]
    // The shortfall counts down without rebuilding the cards.
    article.querySelectorAll('[data-short]').forEach(e=>{const {gold}=offers[e.dataset.short];e.textContent='还差 '+amount(Math.ceil(gold-colony.state.gold))})
    article.querySelector('h2').textContent=title
    article.querySelector('.note').textContent=note
  }}
}
