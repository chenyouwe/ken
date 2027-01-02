import assert from 'node:assert/strict'
import {test} from 'node:test'
import {simulate} from '../balance/progression.mjs'
import {chapters} from '../game/story.js'

test('a new colony can complete every quest without a draw or a freight shipment',()=>{
  const {progress,history,details,record}=simulate({visits:3,staff:false,days:25,seed:51})
  assert.equal(progress.next,'done')
  assert.equal(details.draws,0)
  assert.equal(progress.orders,0)
  assert.equal(progress.chart,4)
  assert.ok(progress.level>=30)
  assert.ok(history.every(h=>h.gold>=0&&h.power>=0))
  assert.deepEqual(history.map(h=>h.id).sort(),chapters.map(c=>c.id).sort())
  assert.ok(history.every(h=>h.level>=chapters.find(c=>c.id===h.id).level))
  for(const c of chapters.filter(x=>x.duel||x.siege))assert.ok(record[c.id]?.wins,c.id)
  assert.ok(Object.values(details.ore).every(n=>n>=0))
})
