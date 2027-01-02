// Research runs in real time, one project per lab. Routes are permanent
// choices at Lv.11 and Lv.21. The last one arrives by itself at Lv.31.
export const LAB=6,DEPTH=5
export const techs=[
  {id:'build',name:'模块化施工',text:'建筑价格 −2%',cost:1.1},
  {id:'trade',name:'商路网络',text:'挂机金币 +10%',cost:1},
  {id:'grid',name:'聚变电网',text:'能源产出 +8%',cost:1},
  {id:'life',name:'生态循环',text:'人口上限 +15',cost:1},
  {id:'guns',name:'舰炮校准',text:'飞船火力 +5%',cost:1.3},
  {id:'shields',name:'偏导力场',text:'飞船护盾 +8%',cost:1.2},
  {id:'troops',name:'突击编组',text:'进攻编队容量 +2',cost:1.3},
  {id:'walls',name:'城防矩阵',text:'基地耐久与炮塔火力 +6%',cost:1.1}
]
const minutes=[1,4,12,30,80]
export const researchCost=(tech,l)=>({gold:Math.round(4000*2.35**l*tech.cost/100)*100,power:Math.round(400*3.2**l*tech.cost/50)*50,time:minutes[l]*60000})
export const routeLevels=[11,21]
export const routes=[
  {id:'mind',name:'人工智能',text:'研究所多一条研究线，研究时间缩短 20%。'},
  {id:'steel',name:'机械飞升',text:'建筑和飞船再便宜 8%，进攻编队容量 +4。'},
  {id:'quantum',name:'量子科技',text:'每天多 2 次满载航行，进攻时多一次轨道打击。'}
]
