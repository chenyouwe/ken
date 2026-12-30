import {letterKinds,describe} from './letters.js'
import {date} from './calendar.js'
// Letters from citizens. Nothing here opens by itself: a numbered dot on the
// mail button is the only call for attention, and only for real decisions.
export function createMailbox({colony,dialog,store,travel}){
  const s=colony.state
  const sender=l=>l.from??letterKinds[l.kind].from,title=l=>letterKinds[l.kind].title
  const state=l=>({open:'待回复',done:'已回复',solved:'已解决',filed:'已归档',read:''})[l.status]
  function list(){
    const all=[...s.mail].reverse(),waiting=all.filter(l=>l.status==='open'),rest=all.filter(l=>l.status!=='open')
    dialog('信箱',[...waiting,...rest].map(l=>[title(l),()=>read(l)]),
      all.length?(waiting.length?'<p>有 '+waiting.length+' 封信等您决定。不急，什么时候回都可以。</p>':'<p>没有需要处理的信。</p>'):'<p>还没有人来信。</p>')
    // Rows carry the sender, date and state beside the title.
    document.querySelectorAll('#details>button').forEach((b,i)=>{
      const l=[...waiting,...rest][i]
      b.classList.add('letter');b.classList.toggle('fresh',!!l.fresh);b.classList.toggle('waiting',l.status==='open')
      b.innerHTML='<b>'+title(l)+'</b><span>'+state(l)+'</span><small>'+sender(l)+'　'+date(l.day)+'</small>'
    })
  }
  function read(l){
    l.fresh=false;store()
    const open=l.status==='open',back=['‹　返回信箱',list]
    const picked=l.status==='done'&&l.offers[l.choice]
    dialog(title(l),[...(open?l.offers.map((o,i)=>{
      const short=o.gold>s.gold?'金币不足':o.food<0&&-o.food>s.food?'存粮不足':'',cost=describe(o)
      return [o.label+(o.go?'　›':cost?'　'+cost:'')+(short?'　'+short:''),()=>answer(l,i,o),!!short]
    }):[]),back],
    '<p class="byline">'+sender(l)+'　'+date(l.day)+'</p><p class="body">'+letterKinds[l.kind].text()+'</p>'+
      (picked?'<p class="note">您的答复：'+picked.label+(describe(picked)?'（'+describe(picked)+'）':'')+'</p>':'')+(l.note?'<p>'+l.note+'</p>':'')+
      (l.status==='solved'?'<p class="note">这件事已经解决，不需要再处理。</p>':''))
  }
  function answer(l,i,o){
    colony.tick(Date.now())
    const no=colony.reply(l.id,i)
    store()
    if(!no&&o.go)return travel(o.go)
    if(o.ask||no)return read(l)
    list()
  }
  return {list}
}
