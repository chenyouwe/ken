// One-time goals, dense enough that the next one is always near. Together
// with daily tasks they are the main source of gold. Building pays nothing.
const tiers=(group,stat,name,list)=>list.map(([goal,gold])=>({id:stat+goal,group,stat,goal,gold,power:Math.round(gold/20),name:typeof name==='function'?name(goal):name}))
export const feats=[
  ...tiers('建造','built',n=>n===1?'第一座建筑':'建成 '+n+' 座建筑',[[1,1000],[3,2000],[5,3000],[8,5000],[11,8000],[15,15000],[20,30000],[30,80000],[40,200000],[50,400000],[60,800000]]),
  ...tiers('升级','two',n=>n===1?'首个二级建筑':n+' 座二级建筑',[[1,2000],[3,5000],[6,12000],[10,25000],[15,45000],[20,80000],[30,180000],[40,350000],[60,900000]]),
  ...tiers('升级','three',n=>n===1?'首个三级建筑':n+' 座三级建筑',[[1,15000],[3,40000],[6,80000],[10,150000],[15,250000],[20,400000],[30,800000],[40,1500000],[60,4000000]]),
  ...tiers('人口','people',n=>n+' 名居民',[[150,1000],[200,2000],[300,5000],[400,12000],[600,40000],[800,80000],[1000,150000],[1500,500000],[2000,1200000]]),
  ...tiers('文明','won','击退首次来袭',[[1,3000]]),...tiers('文明','level','文明达到 Lv.8',[[8,8000]]),
  ...tiers('开拓','bases',n=>'拥有 '+n+' 处基地',[[2,3000],[3,50000],[4,200000],[5,500000],[6,1200000]]),
  ...tiers('开拓','rails',n=>n+' 条铁路通车',[[1,10000],[3,100000],[5,400000]]),
  ...tiers('舰队','classes',n=>n===1?'第一艘飞船':n+' 种飞船',[[1,8000],[2,25000],[3,70000]]),
  ...tiers('战斗','wins',n=>n===1?'首次掠夺成功':'掠夺成功 '+n+' 次',[[1,5000],[5,20000],[10,50000],[25,150000],[50,500000],[100,1500000]]),
  ...tiers('岁月','years',n=>'联邦历满 '+n+' 年',[[1,50000],[2,120000],[3,250000],[5,600000]])
]
// Only the next step of each kind is shown. The one after it appears once
// this one is reached.
export const upcoming=claimed=>{
  const next=new Map()
  for(const f of feats)if(!claimed[f.id]&&!(next.get(f.stat)?.goal<=f.goal))next.set(f.stat,f)
  return [...next.values()]
}
