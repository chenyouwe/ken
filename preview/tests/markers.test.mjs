import test from 'node:test'
import assert from 'node:assert/strict'
import {packMarkers} from '../game/markers.js'

test('nearby bases keep accessible targets when they cannot fit side by side',()=>{
  for(const [w,h] of [[320,568],[390,844],[568,320],[844,390],[1366,768]]){
    for(let x=28;x<(w>h?w*.48:w-20);x+=25){
      const points=Array.from({length:6},(_,id)=>({x:x+id*5,y:h*.5+id*7,id}))
      const groups=packMarkers(points,w,h)
      assert.deepEqual(groups.flatMap(g=>g.members.map(p=>p.id)).sort(),[0,1,2,3,4,5])
      for(const g of groups){
        assert.ok(g.x>=0&&g.x+96<=w&&g.y>=0&&g.y+36<=h)
        for(const f of groups)if(f!==g)assert.ok(Math.abs(f.x-g.x)>=100||Math.abs(f.y-g.y)>=40)
      }
    }
  }
})
test('far apart bases keep independent labels',()=>{
  assert.equal(packMarkers([{x:45,y:355},{x:355,y:327}],390,844).length,2)
})
