import test from 'node:test'
import assert from 'node:assert/strict'
import {createSession} from '../game/session.js'

test('a satellite delivery can be claimed only once per session', () => {
  const session = createSession()
  assert.equal(session.collect(), true)
  assert.equal(session.collect(), false)
  assert.equal(session.resources[2][1], '35.8K')
})

test('sessions have independent balances', () => {
  const a = createSession(), b = createSession()
  a.collect()
  assert.equal(b.collected, false)
  assert.equal(b.resources[2][1], '34.6K')
})
