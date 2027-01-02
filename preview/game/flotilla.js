// The player's side of fleet battles: how the ships are set up, what they
// cost to improve, and the ladder. Ships keep their own level and orders.
import {classes,weapons,formations,muster,might,createBattle,opponents,ARMADA,TOPLEVEL,FULLBATTLES} from './armada.js'
const first=[4000,5000,12000,40000],TOP=9
export const upgradeCost=(kind,level)=>Math.round(first[kind]*1.75**(level-1)/100)*100
export function createFlotilla(s,{f,level,tech,today,duelCost,earn,refresh}){
  const a=f.armada??={form:'wedge',rank:0,mark:0,wins:0,fights:0}
  const sum=o=>Object.values(o).reduce((x,y)=>x+y,0)
  // The freighter cannot fight while it is away on a mining run.
  const away=x=>x.kind===1&&s.jobs.some(j=>j.type==='freight')
  function ships(){
    const many={};for(const x of s.ships)many[x.kind]=(many[x.kind]??0)+1
    const seen={}
    return s.ships.map((x,index)=>{const n=seen[x.kind]=(seen[x.kind]??0)+1,c=classes[x.kind]
      return {index,kind:x.kind,level:x.lv??1,weapon:weapons[x.gun]?x.gun:'pulse',row:x.row??c.row,name:c.ship+(many[x.kind]>1?' '+n:''),away:away(x)}})
  }
  const boost=kind=>({harm:1+.05*tech('guns'),guard:1+.08*tech('shields'),all:kind===0?1+.015*sum(f.modules):1})
  const ready=()=>ships().filter(x=>!x.away).map(x=>muster({...x,boost:boost(x.kind)}))
  const day=()=>{const d=today();d.fleets??=0;return d}
  const share=()=>day().fleets<FULLBATTLES?1:.25
  const bar=()=>!s.ships.some(x=>x.kind===0)?'需要逐光号':level()<ARMADA?'文明 Lv.'+ARMADA+' 开放':s.power<duelCost()?'能源不足':''
  // The same three stay until one is beaten, so a lost fight can be studied.
  const foes=()=>opponents(a.rank,f.seed*5+a.wins*3+a.rank)
  function cost(index){
    const x=s.ships[index];if(!x)return {reason:'没有这艘船'}
    const l=x.lv??1;if(l>=TOPLEVEL)return {top:true,reason:'已满级'}
    const gold=upgradeCost(x.kind,l);return {gold,reason:s.gold<gold?'金币不足':''}
  }
  return {ships,ready,might:()=>might(ready()),form:()=>a.form,share,bar,opponents:foes,cost,
    arrange(form){if(!formations[form])return false;a.form=form;return true},
    equip(index,{weapon,row}){
      const x=s.ships[index];if(!x)return false
      if(weapons[weapon])x.gun=weapon
      if(row==='front'||row==='back')x.row=row
      return true
    },
    upgrade(index){const c=cost(index);if(c.reason)return c.reason;s.gold-=c.gold;s.ships[index].lv=(s.ships[index].lv??1)+1;return ''},
    challenge(id){
      const no=bar(),foe=foes().find(o=>o.id===id)
      if(no||!foe)return no||'对手已离开'
      s.power-=duelCost();a.fights++;day()
      return {foe,battle:createBattle({form:a.form,ships:ready()},foe,foe.seed*31+a.fights)}
    },
    settle(foe,win){
      if(!win)return {win,foe,gold:0,up:false}
      const gold=Math.round(foe.loot*share());let up=false
      day().fleets++;a.wins++;a.mark+=foe.stars
      if(a.mark>=3&&a.rank<TOP){a.mark-=3;a.rank++;up=true}else a.mark=Math.min(a.mark,3)
      earn({gold});refresh()
      return {win,foe,gold,up}
    }}
}
