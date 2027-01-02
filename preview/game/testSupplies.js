import {sectors} from './sectors.js'

// A playtest has a separate save. Virtual balances never enter its JSON
// (JSON.stringify would turn Infinity into null). Reapply on each load.
// Ordinary prices, earned cargo, mission counters and progression stay real.
export function supplyPlaytest(state){
  const fill=(account,keys)=>{
    for(const key of keys)Object.defineProperty(account,key,{
      configurable:true,enumerable:false,get:()=>Infinity,set(){}
    })
  }
  fill(state,['gold','power','food'])
  fill(state.ores,sectors.map(x=>x.id))
  fill(state.officers,['tickets','medals'])
  state.hunger=0
}
