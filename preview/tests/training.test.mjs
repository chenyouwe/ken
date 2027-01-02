import test from 'node:test'
import assert from 'node:assert/strict'
import {trainingVoyage} from '../game/training.js'
import {stepVoyage} from '../game/voyage.js'
import {available} from '../game/tactics.js'

test('guest officers, records and cargo are separate on every training launch',()=>{
  const first=trainingVoyage('luo'),second=trainingVoyage('qi'),third=trainingVoyage('karim')
  assert.deepEqual(first.contract.gates,second.contract.gates)
  assert.equal(first.power,18*1.1)
  assert.equal(first.ship.guard,18);assert.equal(second.ship.guard,36)
  assert.equal(third.kit.tough,1/.9);assert.equal(available(third),false)
  for(let i=0;i<900&&!first.contract.complete;i++)stepVoyage(first,{throttle:1.1,guide:true,x:0,y:0},1/60)
  assert.equal(first.contract.progress,3)
  assert.equal(first.contract.centres,3)
  assert.equal(second.contract.progress,0)
  assert.equal(second.time,0)
  assert.equal(trainingVoyage('not-an-officer').order.id,'luo')
})
test('interception drill uses one guest and can be repeated without carrying over damage or cooldowns',()=>{
  for(const guest of ['luo','karim','qi']){
    const v=trainingVoyage(guest,true)
    assert.equal(v.duel,true);assert.equal(v.foes.length,1)
    for(let i=0;i<1200&&!v.cleared&&!v.over;i++){
      stepVoyage(v,{x:0,y:0,skill:i===180?'order':i===200?'missile':i===290?'overload':null},1/60)
    }
    assert.ok(v.cleared)
    assert.equal(v.foes.length,0)
    assert.equal(v.bolts.length+v.missiles.length,0)
    const duration=v.time
    stepVoyage(v,{x:.6,y:0},1/45)
    assert.equal(v.time,duration)
    const second=trainingVoyage(guest,true)
    assert.equal(second.ship.hull,100);assert.equal(second.ready.missile,0);assert.equal(second.order.spent,false)
    assert.equal(second.time,0);assert.equal(second.foes.length,1)
  }
})
