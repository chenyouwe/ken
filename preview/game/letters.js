// Letters are how the simulation speaks to the player: one matter each, with
// its cause and the price of every answer. c is the snapshot made by colony.js.
import {amount} from './format.js'
const round=Math.round
const parts={housing:['住房','多建或升级栖居舱群'],work:['岗位','建精炼工厂、农场或船台'],economy:['收入','建精炼工厂增加金币'],service:['公共服务','建生态穹顶'],power:['供能','建聚光电站']}
export const letterKinds={
  welcome:{from:'农场主 老周',title:'粮仓交给我',quiet:true,
    text:()=>'从今天起，城里的口粮由我照看。粮仓已经装满，够大家吃上好一阵。人越来越多的时候，记得添几座农场。就算忙不过来也不要紧，大家自己会种点菜。'},
  grain:{from:'农场主 老周',title:'粮仓见底',thanks:true,
    when:c=>c.left<=10&&c.stock>0,solved:c=>c.make>=c.eat||c.left>15,
    text:()=>'新来的人越来越多，仓里的存粮一天比一天少。不急，还能撑上一阵，不过也该想想明年的地了。',
    choices:p=>[{label:'买粮',gold:p*15,food:p*10},{label:'去建农场',go:'farm'},{label:'大家先种点菜',mood:-3,eat:.85,days:10}]},
  table:{from:'平民 阿宁',title:'饭桌上的事',thanks:true,
    when:c=>c.days.dry>=10,solved:c=>!c.dry,
    text:()=>'最近饭桌上多半是自家种的菜，孩子们有点想念面包。大家还过得去，只是想让您知道。',
    choices:p=>[{label:'发放粮票',gold:p*10,mood:6,days:15},{label:'去建农场',go:'farm'},{label:'回信谢谢提醒'}]},
  home:{from:'新居民 小满',title:'没地方住了',thanks:true,
    when:c=>c.days.full>=10,solved:c=>c.people<c.beds,
    text:()=>'我们一家很想搬来，可是每栋楼都住满了。听说城里还有空地，不知道会不会盖新的栖居舱群？',
    choices:p=>[{label:'去建住宅',go:'home'},{label:'搭临时安置点',gold:p*6,beds:20,days:15},{label:'请他们再等等'}]},
  work:{from:'工人 大山',title:'找不到活干',thanks:true,
    when:c=>c.days.idle>=5,solved:c=>c.jobs>=.85*c.people,
    text:()=>'每天一早，招工处门口都排着长队。大家有手艺，也肯出力，就是没有那么多岗位。',
    choices:(p,c)=>[{label:'以工代赈',gold:Math.max(500,round((c.people-c.jobs)*30)),mood:5,days:15},{label:'去建工厂',go:'work'}]},
  care:{from:'医生 林青',title:'看病要排队',thanks:true,
    when:c=>c.days.care>=5,solved:c=>c.service>=.85*c.people,
    text:()=>'诊所从早忙到晚，还是有人排不上号。如果社区服务能再多覆盖一些人，大家会安心很多。',
    choices:p=>[{label:'增派流动诊所',gold:p*8,mood:5,days:15},{label:'去建生态穹顶',go:'care'}]},
  crowd:{from:'居民代表 方远',title:'广场上的人群',thanks:true,
    when:c=>c.days.low>=10,solved:c=>c.mood>=50,
    text:()=>'这几天广场上聚了不少人，没有闹事，只是想有人听他们说说话。日子比从前难，大家希望看到一点变化。',
    choices:p=>[{label:'发放补助',gold:p*20,mood:10,days:30},{label:'公开承诺改善',mood:6,days:15},{label:'听听他们的意见',ask:true}]},
  leave:{from:'居民代表 方远',title:'有人在收拾行李',thanks:true,
    when:c=>c.days.grim>=20,solved:c=>c.mood>=30,
    text:()=>'已经有几户人家开始打听别处的房子了。他们并不想走。再过些日子要是还没有起色，恐怕就留不住了。',
    choices:p=>[{label:'发放安家费',gold:p*30,mood:15,days:30},{label:'去看民生',go:'people'}]},
  harvest:{from:'农场主 老周',title:'今年大丰收',
    when:c=>c.farms>0&&c.days.plenty>=10,solved:c=>c.stock<.9*c.cap,
    text:()=>'粮仓堆得满满当当，再收就没地方放了。您看是卖掉一些，还是让大家热闹热闹？',
    choices:(p,c)=>[{label:'卖掉一半',gold:-Math.floor(c.stock/2/2),food:-Math.floor(c.stock/2)},{label:'办丰收节',food:-round(c.stock*.3),mood:5,days:15},{label:'留着'}]},
  thanks:{title:'日子好起来了',quiet:true,text:()=>'前些天跟您提过的事，已经好多了。大家都记在心里，托我写封信道声谢。'}
}
const order=['leave','crowd','grain','table','home','work','care','harvest']
export const GAP=2,REPEAT=15,OPEN=3,KEEP=30
// Pick at most one new letter for the day.
// The last warning before people leave is never held back by a full box.
export const nextLetter=(c,sent,open)=>
  order.find(k=>(open.length<OPEN||k==='leave')&&!open.some(l=>l.kind===k)&&c.day-(sent[k]??-99)>=REPEAT&&letterKinds[k].when(c))??null
// Offers are fixed when the letter is written, so a price never moves.
export const offers=(kind,c)=>letterKinds[kind].choices?.(c.people,c)??[]
export function describe(o){
  const t=[]
  if(o.gold)t.push(o.gold>0?'−'+amount(o.gold)+' 金币':'+'+amount(-o.gold)+' 金币')
  if(o.food)t.push((o.food>0?'+':'−')+Math.abs(o.food)+' 食物')
  if(o.beds)t.push('床位 +'+o.beds)
  if(o.eat)t.push('食物消耗 −'+Math.round((1-o.eat)*100)+'%')
  if(o.mood)t.push('民心 '+(o.mood>0?'+':'−')+Math.abs(o.mood))
  return t.join('，')+(o.days?'，持续 '+o.days+' 天':'')
}
export function worst(score){
  const [k,v]=Object.entries(score).sort((a,b)=>b[1]-a[1])[0]
  return v>0?'大家说得最多的是'+parts[k][0]+'。可以'+parts[k][1]+'。':'大家并没有特别缺什么，只是希望有人记得他们。'
}
