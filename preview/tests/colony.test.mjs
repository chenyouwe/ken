import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createColony} from '../game/colony.js'
import {simulate} from '../game/defense.js'
test('first power plant starts once and completion credits production only after completion',()=>{
 const c=createColony(null,0)
 assert.equal(c.start(1),false)
 assert.ok(c.start(0))
 assert.equal(c.start(0),false)
 c.tick(8000)
 assert.equal(c.state.gold,248)
 assert.equal(c.state.power,114)
 assert.equal(c.level(),2)
})
test('two concurrent builds, save restore, level six blocks next project until victory',()=>{
 let c=createColony(null,0)
 c.start(0);c.tick(6000)
 assert.ok(c.start(1));assert.ok(c.start(2))
 c=createColony(JSON.parse(JSON.stringify(c.state)))
 c.tick(100000)
 c.start(3);c.start(4)
 c.tick(112000)
 assert.equal(c.level(),5)
 assert.equal(c.battleDue(),false)
 c.tick(120000)
 assert.equal(c.level(),6)
 assert.ok(c.battleDue())
 assert.equal(c.start(5),false)
 assert.equal(simulate(0,12).result,'loss')
 assert.equal(simulate(1,12).result,'win')
 c.state.won=true
 c.tick(200000)
 assert.ok(c.start(5))
})
