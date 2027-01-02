// Places a ship can fly to, nearest first. Each has its own surroundings,
// creatures and ore. The ore of one sector opens the way to the next.
// packs: kind, groups, members per group, nearest, farthest.
export const sectors=[
  {id:'belt',name:'碎星带',cost:80,power:14,yield:1,ore:{name:'星铁',price:100},need:0,
    text:'母星外围的碎石区，适合熟悉驾驶。',packs:[['mite',3,3,16,36],['jelly',5,1,11,38],['whale',2,1,12,30]],boss:'leviathan'},
  {id:'frost',name:'霜环',cost:150,power:14,yield:1.4,ore:{name:'霜晶',price:200},need:8,slip:true,
    text:'冰尘让飞船打滑，转向后还会漂出一段。',packs:[['icebee',4,4,15,38],['manta',3,1,12,34],['jelly',2,1,14,38]],boss:'wyrm'},
  {id:'ember',name:'熔火星云',cost:300,power:18,yield:2,ore:{name:'熔核',price:400},need:10,vents:9,
    text:'地热柱会周期喷发，红圈亮起时要马上离开。',packs:[['newt',7,1,14,38],['mite',2,3,18,38],['phoenix',2,1,14,34]],boss:'colossus'},
  {id:'void',name:'暗域',cost:500,power:22,yield:3,ore:{name:'暗质',price:800},need:12,wells:5,sight:17,
    text:'雷达只能看到近处。黑洞会拉扯飞船，不要靠近核心。',packs:[['phantom',6,2,14,40],['newt',2,1,20,38],['lantern',3,1,12,34]],boss:'eye'}
]
export const sector=id=>sectors.find(x=>x.id===id)
// The deepest hunters sleep until something comes close. calm ones are never
// shot at, only accompanied. cloak hides a creature beyond that distance.
export const beasts={
  mite:{name:'晶刺虫',home:'belt',hp:26,speed:5.2,size:.8,sight:12,bite:5,turn:4,gold:60,gift:500,text:'成群追逐引擎尾焰，外壳是高纯度晶体。'},
  jelly:{name:'虚空水母',home:'belt',hp:80,speed:.8,size:1.7,sight:0,bite:9,gold:140,gift:800,text:'随星风漂流，触须带电，靠近会被电击。'},
  whale:{name:'星鲸',home:'belt',calm:true,hp:Infinity,speed:1.5,size:4,sight:0,bite:0,gold:400,gift:1500,text:'以星尘为食，性情温和。伴飞一会儿就能记录它的歌声。'},
  leviathan:{name:'噬星巨兽',home:'belt',boss:true,hp:820,speed:3.4,size:3.4,sight:12,bite:16,gold:1500,gift:4000,text:'盘踞在星区深处，平时沉睡，被惊醒后会直冲过来。'},
  icebee:{name:'冰晶蜂',home:'frost',hp:22,speed:6.4,size:.7,sight:13,bite:5,turn:3,gold:60,gift:1500,text:'速度极快，喜欢绕到侧面突袭。'},
  manta:{name:'霜翼鳐',home:'frost',calm:true,hp:Infinity,speed:2.4,size:3,sight:0,bite:0,gold:450,gift:3000,text:'展开的薄翼能收集星光。跟上它，就能记录滑翔的轨迹。'},
  wyrm:{name:'寒渊冰龙',home:'frost',boss:true,hp:1530,speed:4.4,size:2.8,sight:13,bite:18,gold:1800,gift:8000,text:'蛰伏在冰尘之下，冲刺时很难急转。'},
  newt:{name:'熔岩蝾螈',home:'ember',hp:130,speed:3,size:1.2,sight:15,bite:0,turn:3,shot:{range:13,wait:2.2,fan:1,spread:0,harm:9},gold:150,gift:3000,text:'保持距离喷吐熔岩，横向移动可以躲开。'},
  phoenix:{name:'烬羽',home:'ember',calm:true,hp:Infinity,speed:2.8,size:2.6,sight:0,bite:0,gold:500,gift:6000,text:'以恒星余烬筑巢的飞鸟，不怕人。伴飞可以记录它的鸣叫。'},
  colossus:{name:'熔核巨像',home:'ember',boss:true,hp:2650,speed:1.5,size:3.2,sight:14,bite:20,shot:{range:15,wait:2.4,fan:5,spread:.24,harm:11},gold:2200,gift:15000,text:'行动缓慢，一次喷出五道熔岩。半血后会追加一轮，穿过缝隙后别停。'},
  phantom:{name:'影魇',home:'void',hp:80,speed:7.4,size:1,sight:16,bite:11,turn:3.4,cloak:7.5,gold:130,gift:6000,text:'平时隐形，扑近才会现身。'},
  lantern:{name:'星灯',home:'void',calm:true,hp:Infinity,speed:1.2,size:2.4,sight:0,bite:0,gold:600,gift:12000,text:'黑暗里唯一的暖光。停在旁边，它会慢慢亮起来。'},
  eye:{name:'深渊之瞳',home:'void',boss:true,hp:3820,speed:1.1,size:3.2,sight:15,bite:20,shot:{range:16,wait:3.2,fan:14,spread:Math.PI*2/14,harm:9},gold:2800,gift:30000,text:'向四面八方放出光弹，半血后第二轮会瞄准上一轮的空隙。'}
}
