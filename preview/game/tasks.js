// Five small jobs per real day, six once ships can fight. c describes what the city can do right now,
// so nobody is asked for something out of reach.
export function dailyTasks(c){
  return [
    c.canBuild?{stat:'build',goal:3,name:'建造或升级 3 次'}:{stat:'days',goal:6,name:'让城市运转 6 天'},
    c.canBuild||c.room>=20?{stat:'people',goal:20,name:'新增 20 名居民'}:{stat:'happy',goal:3,name:'民心保持 60 以上 3 天'},
    c.scout?{stat:'raid',goal:1,name:'掠夺 1 处敌方据点'}:{stat:'days',goal:3,name:'让城市运转 3 天'},
    c.letters?{stat:'mail',goal:1,name:'回复 1 封来信'}:{stat:'feat',goal:1,name:'达成 1 个成就'},
    {stat:'power',goal:Math.max(20,Math.round(c.power*3/10)*10),name:'生产 '+Math.max(20,Math.round(c.power*3/10)*10)+' 能源'},
    ...(c.front?[c.front==='siege'?{stat:'siege',goal:1,name:'攻破 1 座对手基地'}:{stat:'duel',goal:1,name:'赢 1 场星舰对战'}]:[])
  ]
}
// The prize follows the size of the city at the moment it is earned.
export const taskPrize=total=>Math.round(800*(1+total/6)**1.75/100)*100
