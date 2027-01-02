import {test} from 'node:test'
import assert from 'node:assert/strict'
import {frameMeter} from '../game/frameBudget.js'

test('flight performance excludes the first frame, pauses, and time before a resize',()=>{
  const report=frameMeter(),frame={calls:37,triangles:8500}
  assert.equal(report.read(),null)
  report.frame(5050,frame)
  assert.ok(report.live)
  assert.equal(report.read(),null)
  report.frame(5070,frame)
  report.pause()
  assert.equal(report.live,false)
  report.frame(75020,frame)
  report.frame(75040,{calls:39,triangles:9500})
  assert.deepEqual(report.read(),{count:2,fps:50,p95:20,calls:38,triangles:9000})
  report.reset()
  assert.equal(report.read(),null)
  assert.equal(report.live,false)
})
test('rolling frame times include slow frames, not old scenes or duplicate timestamps',()=>{
  const report=frameMeter(),frame={calls:32,triangles:16000}
  let time=0
  for(let i=0;i<210;i++)report.frame(time+=100,{calls:101,triangles:34100})
  for(let i=0;i<170;i++)report.frame(time+=16,frame)
  for(let i=0;i<10;i++)report.frame(time+=224,frame)
  report.frame(time,frame)
  assert.deepEqual(report.read(),{count:180,fps:36,p95:224,calls:32,triangles:16000})
})
