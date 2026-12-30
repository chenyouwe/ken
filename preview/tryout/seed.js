// A tryout starts with a ship and every route open, so flying comes first.
import {createColony,storageKey} from '../game/colony.js'
if(!localStorage.getItem(storageKey)){
  const c=createColony(null,Date.now(),7),s=c.state
  c.found('city',[0,0,1]);for(const b of s.bases)delete b.at
  s.ships.push({kind:0,base:1});s.power=20000;s.gold=20000;s.scouted=true;s.charted=4;s.voyages.any=1
  localStorage.setItem(storageKey,JSON.stringify(s))
}
