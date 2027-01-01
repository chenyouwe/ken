import {policies,FULL} from './governance.js'
import {amount} from './format.js'
import {growthRules} from './colony.js'
// Optional panels behind the population counter. Nothing here is ever pushed
// to the player, and opening or comparing policies never changes the colony.
const names={housing:'住房',work:'就业',economy:'经济',service:'公共服务',power:'供能'}
const one=v=>v.toFixed(1),percent=v=>one(v*100)+'%'
const rows=list=>'<div class="ledger">'+list.map(([a,b])=>'<span>'+a+'</span><b>'+b+'</b>').join('')+'</div>'
const recover=f=>f.minutes===null?(f.war?'战争压力归零后仍差 ':'还差 ')+one(f.gap)+' 点':f.minutes?f.minutes+' 个和平分钟':'正常生产'

export function createSociety({colony,dialog,store}){
  const s=colony.state
  const label=()=>s.policy.manual?'手动治理 · '+policies[s.policy.tax].name+' '+s.policy.tax+'%':'默认均衡 · 标准税率 10%'
  function waiting(){
    const next=s.policy.pending
    if(!next)return ''
    return '<p class="note">'+(next.manual?policies[next.tax].name+' '+next.tax+'%':'默认均衡')+'将在 '+Math.max(1,Math.ceil((next.at-s.last)/1000))+' 秒后生效。</p>'
  }
  function people(){
    const l=colony.living(),full=l.people>=l.beds
    const g=colony.growth(),lift='+'+Math.round(growthRules.bonus*100)+'%',met=(ok,fix)=>ok?lift:'<i>'+fix+'</i>'
    dialog('人口',[
      [s.paused?'恢复自然增长':'暂停自然增长',()=>{s.paused=!s.paused;store();people()}],
      ...(colony.canGovern()?[['社会治理　›',govern]]:[])
    ],rows([['当前人口 / 人口上限',l.people+' / '+l.beds],['可用岗位',l.jobs],['公共服务覆盖',l.service+' 人'],['民心',one(colony.mood())+'　'+(colony.mood()>=60?'安定':colony.mood()>=30?'有怨言':'动荡')],
      ...(l.shelter?[["避难所保护",Math.min(l.people,l.shelter)+' / '+l.people]]:[]),
      ['自然增长',s.paused?'已暂停':s.exodus?'有人正在离开':full?'住房已满':'每分钟约 '+one(g.rate)+' 人'],
      ['能源产出加成','+'+Math.round((colony.hands()-1)*100)+'%'],
      ...(g.minutes?[['预计住满',g.minutes+' 分钟']]:[])])+
      '<h3>增长来源</h3>'+rows([['基础与住宅（每分钟）',one(g.base)+' 人'],['岗位充足',met(g.needs.work,'缺 '+(l.people-l.jobs)+' 个岗位')],
        ['公共服务充足',met(g.needs.service,'缺 '+(l.people-l.service)+' 人的服务')],['供能充足',met(g.needs.power,'需要更多电站')],
        ...(g.slow<1?[['食物与民心','×'+one(g.slow)]]:[]),
        ...(s.policy.manual?[['税收政策','×'+policies[s.policy.tax].growth]]:[])])+
      (full?'<p>新建或升级栖居舱群可以增加床位，人口会继续增长。满员不会损失人口。</p>':'<p>每一级栖居舱群增加 '+growthRules.beds+' 人口上限，并让每分钟多增长 '+growthRules.home+' 人。离线时人口也会增长。居民越多，能源产得越快。</p>'))
  }
  function govern(){
    dialog('社会治理',[
      ['民生与战况　›',detail],['税收政策　›',tax],
      ...(s.policy.manual||s.policy.pending?.manual?[[s.policy.manual?'恢复默认均衡':'取消待生效政策',()=>{colony.restore();store();govern()}]]:[]),
      ['‹　返回人口',people]
    ],rows([['当前模式',label()]])+waiting()+(s.policy.manual?'<p>民生、战争与税率会影响人口增长、挂机金币和能源产出。成就、任务和掠夺不受影响。</p>':
      '<p>默认均衡下正常生产与增长，无需任何操作。只有确认手动治理后，民生和战争才会影响产出。</p>'))
  }
  function detail(){
    const f=colony.forecast(s.policy.manual?s.policy.tax:10),l=colony.living()
    dialog('民生与战况',[['‹　返回社会治理',govern]],
      (s.policy.manual?'':'<p class="note">试算结果，未影响当前产出。</p>')+
      rows([['社会稳定性',one(f.stability)],['民心',one(f.mood)],...Object.entries(f.parts).map(([k,v])=>['　'+names[k]+'压力',v?'−'+one(v):'0']),
        ...(s.hunger?[['　饭桌紧张','−'+one(s.hunger)]]:[]),
        ...(s.effects.some(e=>e.mood)?[['　近期来信',(m=>(m>0?'+':'−')+Math.abs(m))(s.effects.reduce((n,e)=>n+(e.mood??0),0))]]:[]),
        ['　税收修正',(policies[f.tax].mood>0?'+':'')+policies[f.tax].mood],['战争压力',f.war?'−'+one(f.war):'0'],
        ['生产倍率',percent(f.output)],['恢复正常生产',recover(f)]])+
      '<p>依据：'+l.people+' 名居民，'+l.beds+' 个床位，'+l.jobs+' 个岗位，服务覆盖 '+l.service+' 人。稳定性低于 '+FULL+' 时，非保障产出逐步下降。</p>')
  }
  function tax(){
    const rates=[8,10,12],f=rates.map(t=>colony.forecast(t)),l=colony.living()
    const line=(name,fn)=>'<tr><th>'+name+'</th>'+f.map(x=>'<td>'+fn(x)+'</td>').join('')+'</tr>'
    const active=s.policy.manual?s.policy.tax:null
    const blocked=rates.map(reason)
    function reason(t){
      if(s.policy.pending)return '等待生效'
      if(active===t)return '执行中'
      const left=s.policy.unlock-s.last
      return t!==s.policy.tax&&left>0?Math.ceil(left/60000)+' 分钟后可选':''
    }
    dialog('税收政策',[
      ...rates.map((t,i)=>[(active?'改为 ':'启用手动治理 · ')+policies[t].name+' '+t+'%'+(blocked[i]?'　'+blocked[i]:''),
        ()=>{const no=colony.govern(t);if(no)return tax();store();govern()},!!blocked[i]]),
      ['‹　返回社会治理',govern]
    ],waiting()+'<table><tr><th></th>'+rates.map(t=>'<th'+(t===active?' class="now"':'')+'>'+policies[t].name+'<br>'+t+'%</th>').join('')+'</tr>'+
      line('挂机金币 / 天',x=>one(x.gold*600))+line('能源 / 天',x=>one(x.power*600))+
      line('民心',x=>one(x.mood))+line('稳定性',x=>one(x.stability))+
      line('人口增长 / 分钟',x=>one(colony.growth(x.tax).rate))+
      line('恢复正常生产',recover)+'</table>'+
      rows([['可入住人口',Math.max(0,l.beds-l.people)]])+
      (l.people>=l.beds?'<p class="note">先扩建住宅，减税暂不能增加人口。</p>':'')+
      (f[2].gold<=f[1].gold?'<p class="note">加税后收入没有增加。</p>':'')+
      '<p>确认后从下一整分钟生效，之后 5 分钟可再次调税。仅查看不会改变结算。</p>')
  }
  function food(){
    const f=colony.food()
    dialog('食物',[],rows([['粮仓',colony.unlimited?'∞　无限补给':amount(colony.larder())+' / '+amount(f.cap)],['每天产量',f.make],['每天消耗',f.eat],['每天盈亏',(f.net>=0?'+':'−')+Math.abs(f.net)],
      ...(!colony.unlimited&&f.net<0?[['存粮大约可用',f.dry?'已用完':Math.ceil(f.left)+' 天']]:[])])+
      '<p>'+(colony.unlimited?'测试期间食物无限供应。':f.dry?'居民正在自己种菜，口粮能保证八成半以上。人口照样增长，只是慢一些。':f.net<0?'人口增长快过了收成。添几座立体农场，粮仓就会重新装满。':'收成够吃，多余的粮食存进粮仓。')+'每级立体农场每天增加 60 食物。</p>')
  }
  return {people,food}
}
