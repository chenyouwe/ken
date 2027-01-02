// Great minds from the archive, a few for the whole civilization. Places
// come with the highest city level. A choice is final: resetting it belongs
// to the later commercial work. Only rules live here; nothing draws.
export const greats=[
  {id:'luban',name:'鲁班',title:'木作宗师',stat:'build',value:6,text:'建筑建造和升级费用 −6%'},
  {id:'fanli',name:'范蠡',title:'商圣',stat:'gold',value:10,text:'金币产出 +10%'},
  {id:'shenkuo',name:'沈括',title:'《梦溪笔谈》作者',stat:'power',value:10,text:'能源产出 +10%'},
  {id:'libing',name:'李冰',title:'都江堰主持者',stat:'food',value:20,text:'食物产量 +20%'},
  {id:'zhangheng',name:'张衡',title:'天文学家',stat:'science',value:10,text:'新研究耗时 −10%'},
  {id:'huatuo',name:'华佗',title:'医者',stat:'growth',value:20,text:'人口自然增长 +20%'},
  {id:'mozi',name:'墨子',title:'守城名家',stat:'walls',value:15,text:'基地耐久和炮塔火力 +15%'},
  {id:'sunwu',name:'孙武',title:'兵家',stat:'troops',value:4,text:'进攻编队容量 +4'}
]
export function createGreats(s,places){
  s.greats=[...new Set(Array.isArray(s.greats)?s.greats:[])].filter(id=>greats.some(g=>g.id===id))
  const has=id=>s.greats.includes(id)
  return {has,places,
    open:()=>Math.max(0,places()-s.greats.length),
    bonus:stat=>greats.reduce((n,g)=>n+(g.stat===stat&&has(g.id)?g.value:0),0),
    recruit(id){
      if(has(id)||!greats.some(g=>g.id===id)||s.greats.length>=places())return false
      s.greats.push(id)
      return true
    }}
}
