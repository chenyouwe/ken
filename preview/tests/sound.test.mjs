import test from 'node:test'
import assert from 'node:assert/strict'
import {engine,createSound} from '../game/sound.js'
// Just enough of the browser's audio to count what is played.
function rig(){
  const made=[],param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(x){this.value=x}})
  const node=kind=>{const n={kind,connect(){},disconnect(){},start(){},stop(){}};for(const k of ['gain','frequency','Q','threshold','ratio'])n[k]=param();made.push(n);return n}
  class Context{
    state='running';currentTime=1;sampleRate=100;destination={}
    constructor(){Context.last=this}
    createGain(){return node('gain')}createOscillator(){return node('tone')}createBiquadFilter(){return node('filter')}
    createDynamicsCompressor(){return node('limit')}createBufferSource(){return node('noise')}
    createBuffer(c,n){return {getChannelData:()=>new Float32Array(n)}}
    async resume(){this.state='running'}async suspend(){this.state='suspended'}
  }
  return {Context,count:k=>made.filter(n=>n.kind===k).length}
}
globalThis.document??={hidden:false,addEventListener(){}}
const trip=()=>({view:'cockpit',over:false,ship:{vx:5,vy:0,vz:0,hull:100}})
test('the engine rises with speed and is quieter from above',()=>{
  const slow=engine(0,true),fast=engine(10,true)
  for(const k of ['pitch','bright','hum','wind'])assert.ok(fast[k]>slow[k])
  assert.ok(slow.hum>0&&engine(10,false).hum<fast.hum);assert.deepEqual(engine(99,true),fast)
})
test('shots and hits sound once each, and steady damage is spaced out',()=>{
  const r=rig(),s=createSound({Context:r.Context}),v=trip();s.start();s.fly(v,[])
  let n=r.count('tone');s.fly(v,[]);assert.equal(r.count('tone'),n)
  s.fly(v,[{type:'shot'}]);assert.ok(r.count('tone')>n);n=r.count('tone')
  v.ship.hull-=9;s.fly(v,[]);const hit=r.count('tone');assert.ok(hit>n)
  v.ship.hull-=1;s.fly(v,[]);assert.equal(r.count('tone'),hit)
  r.Context.last.currentTime+=1;s.fly(v,[]);assert.ok(r.count('tone')>hit)
})
test('switched off, nothing is created, and it can be switched on in flight',()=>{
  const r=rig(),s=createSound({on:false,Context:r.Context}),v=trip()
  s.start();s.fly(v,[{type:'shot'}]);assert.equal(r.count('tone'),0)
  s.set(true);s.fly(v,[{type:'shot'}]);assert.ok(r.count('tone')>0)
  s.set(false);const n=r.count('tone');s.fly(v,[{type:'shot'}]);assert.equal(r.count('tone'),n)
})
test('building and tapping sound without a flight, and stay silent when switched off',()=>{
  const r=rig(),s=createSound({Context:r.Context})
  let n=0
  for(const name of ['tap','back','pick','deny','place','upgrade','move','remove','done','coin','note','gather','fuse','tier']){s.touch(name);const now=r.count('tone')+r.count('noise');assert.ok(now>n,name);n=now}
  s.set(false);s.touch('place');assert.equal(r.count('tone')+r.count('noise'),n)
})
test('a sound without a recent tap is dropped while the browser keeps audio asleep',()=>{
  const r=rig(),s=createSound({Context:r.Context});s.touch('tap');const n=r.count('tone')
  const c=r.Context.last;c.state='suspended';c.resume=async()=>{};s.touch('done');assert.equal(r.count('tone'),n)
  c.state='running';s.touch('done');assert.ok(r.count('tone')>n)
})
