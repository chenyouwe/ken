// Confirmed rules: docs/Campaigns.md. Totals count the seven main sites.
export const FIRST='dawn'
export const campaigns=[
  {id:'harbor',name:'雾港来袭',kind:'raid',total:9,after:[],won:[],cost:0,reward:[40000,0],
    text:'一队突击机借雾带逼近城区，轰炸舰跟在后面。'},
  {id:'ring',name:'断环突击',kind:'raid',total:13,after:['harbor'],won:[],cost:0,reward:[150000,0],
    text:'轰炸舰成批压来，突击机从背面夹击。'},
  {id:'night',name:'长夜围城',kind:'raid',total:17,after:['ring'],won:[],cost:0,reward:[500000,0],
    text:'敌方旗舰亲自压境，几个方向同时牵制。'},
  {id:'outpost',name:'远征·哨站',kind:'expedition',total:0,after:[],won:['harbor'],cost:1500,reward:[200000,0],
    hp:[32,32,110],fire:[2,2,14],text:'敌方前哨，由一门主炮和两座副炮看守。'},
  {id:'haven',name:'远征·母港',kind:'expedition',total:0,after:[],won:['night','outpost'],cost:3000,reward:[800000,0],
    hp:[100,28,28],fire:[19,2,2],text:'敌方母港，主炮火力极强，要不停机动。'}
]
// Enemy posts found every few hours. main is the heavy lane, drawn per target.
export const posts=[
  {name:'外围哨点',cost:200,loot:8000,hp:[50,32],fire:[16,4],text:'一处孤立的前沿哨点，守备不多。'},
  {name:'补给站',cost:500,loot:30000,hp:[110,32],fire:[14,2],text:'敌方货船在这里中转，有装甲舰看守。'},
  {name:'舰队锚地',cost:1000,loot:90000,hp:[100,28],fire:[19,2],text:'敌方主力休整的锚地，火力极强。'}
]
export const campaign=id=>campaigns.find(c=>c.id===id)
