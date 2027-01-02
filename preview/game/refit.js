// The flagship: four systems, three guns to choose from, three skills. Pure numbers.
import {sectors} from './sectors.js'
export const REFIT=5,TOP=10
export const systems=[
  {id:'gun',name:'主炮',bonus:'火力 +9%'},
  {id:'shield',name:'护盾',bonus:'护盾 +6'},
  {id:'engine',name:'引擎',bonus:'航速 +3%，转向 +2%'},
  {id:'hull',name:'装甲',bonus:'受到伤害 −7%'}
]
// power is per shot, relative to the pulse gun.
export const guns=[
  {id:'pulse',name:'脉冲炮',level:1,text:'射速快，各种距离都稳定。',reload:.42,power:1,range:1,targets:1},
  {id:'lance',name:'光矛炮',level:3,text:'射程远，单发伤害高，装填慢。',reload:1.25,power:3.1,range:1.35,targets:1},
  {id:'scatter',name:'散射炮',level:3,text:'同时打三个目标，射程短。',reload:.5,power:.72,range:.75,targets:3}
]
export const skills=[
  {id:'dash',name:'冲刺',level:1,wait:7,text:'冲刺时短暂无敌，擦过攻击会获得 3 秒反击加成。'},
  {id:'missile',name:'导弹',level:9,wait:14,text:'齐射四枚追踪导弹。'},
  {id:'overload',name:'过载',level:13,wait:24,text:'护盾立刻充满，六秒内火力提高一半。'}
]
// Each stretch of levels asks for the ore of a farther sector.
export const oreFor=l=>sectors[l<3?0:l<6?1:l<8?2:3].id
export const refitCost=l=>({gold:Math.round(2500*1.77**l/100)*100,ore:oreFor(l),count:2+Math.floor(l*.6)})
export function shipKit({modules={},gun='pulse',level=1,tech={}}={}){
  const m=id=>modules[id]??0,g=guns.find(x=>x.id===gun)??guns[0]
  return {gun:g,power:(1+.09*m('gun'))*(1+.05*(tech.guns??0)),guard:6*m('shield')*(1+.08*(tech.shields??0)),speed:1+.03*m('engine'),turn:1+.02*m('engine'),
    tough:1/(.93**m('hull')),skills:skills.filter(x=>x.level<=level).map(x=>x.id)}
}
