import test from 'node:test'
import assert from 'node:assert/strict'
import {FEEL,lean} from '../game/feel.js'
import {createVoyage,stepVoyage} from '../game/voyage.js'
const pilot=foes=>{const v=createVoyage({seed:3});Object.assign(v,{view:'cockpit',depth:1,foes,gems:[],rocks:[]});v.ship.turn=0;return v}
const fly=(v,input,s)=>{for(let t=0;t<s;t+=.02)stepVoyage(v,{x:0,y:0,throttle:0,...input},.02);return v}
test('a stick starts from zero past its dead zone and never exceeds full',()=>{
  const r=FEEL.reach,edge=r*FEEL.dead
  assert.deepEqual(lean(edge*.9,0),{x:0,y:0});assert.ok(lean(edge*1.05,0).x<.02)
  assert.ok(Math.abs(lean(r*3,0).x-1)<1e-9);assert.ok(lean(0,-r).y>.99)
  assert.ok(lean(r*.5,0,2).x<lean(r*.5,0,1).x)
})
test('strafing slides sideways and keeps the nose still',()=>{
  const v=fly(pilot([]),{strafe:1},1)
  assert.ok(v.ship.y<-3&&Math.abs(v.ship.x)<.1&&Math.abs(v.ship.turn)<1e-9)
  assert.ok(fly(pilot([]),{throttle:-.6},1).ship.x<-1)
})
test('assist slows aim over a target and only helps thumbs that steer',()=>{
  const foe=()=>({id:5,kind:'mite',hp:1e9,max:1e9,x:9,y:0,z:0,lift:0,turn:0,wait:9,phase:0,bite:9,awake:false,seen:0})
  const turned=input=>Math.abs(fly(pilot([foe()]),input,.25).ship.turn)
  assert.ok(turned({x:.4,assist:true})<turned({x:.4}));assert.ok(turned({assist:true})<1e-9)
})
