// The moment three buildings become a landmark, played inside a base. Parts
// slide together, burst into light and rise as one. Chains follow on.
import * as T from 'three'
import {glow} from '../machinery.js'
import {monument} from './landmarks.js'
export const GATHER=.6,RISE=.95,BEAT=GATHER+RISE*.8,LEAD=.12
const gold=0xffd257,plain=(color,opacity)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false})
const spring=k=>k>=1?1:1-Math.cos(k*Math.PI*2.4)*(1-k)**2.2
const ghosts=new Map()
function ghost(kind,level){
  const key=kind+'/'+level
  if(!ghosts.has(key)){const g=monument(kind,level);g.userData={};ghosts.set(key,g)}
  return ghosts.get(key).clone()
}
const frame=new T.Shape([[-1.6,-1.6],[1.6,-1.6],[1.6,1.6],[-1.6,1.6]].map(p=>new T.Vector2(...p)))
frame.holes.push(new T.Path([[-1.42,-1.42],[-1.42,1.42],[1.42,1.42],[1.42,-1.42]].map(p=>new T.Vector2(...p))))
let outline,sheet
export function createFusing(root){
  const live=new T.Group(),marks=new T.Group(),hidden=new Map();root.add(live,marks)
  let fx=[],last=0,shown=''
  const effect=(time,step,{delay=0,start,end}={})=>fx.push({age:-delay,time,step,start,end,on:false})
  function flash(x,y,z,color,width,time,delay){
    let s;effect(time,k=>{s.scale.setScalar(width*(.35+.65*k));s.material.opacity=(1-k)**1.5},{delay,start(){s=glow(live,[x,y,z],color,.1)},end(){live.remove(s);s.material.dispose()}})
  }
  function wave(x,y,color,far,time,delay){
    let m;effect(time,k=>{m.scale.setScalar(.6+far*(1-(1-k)**3));m.material.opacity=.85*(1-k)},{delay,start(){m=new T.Mesh(new T.RingGeometry(.9,1,64),plain(color,.8));m.position.set(x,y,.12);live.add(m)},end(){live.remove(m);m.geometry.dispose();m.material.dispose()}})
  }
  const put=(kind,level,x,y)=>{const g=ghost(kind,level);g.position.set(x,y,.05);live.add(g);return g}
  return {hidden,
    // chain comes from one building. Returns how long the show takes.
    play(id,chain){
      let standing=put(chain[0].from.kind,chain[0].from.level,chain[0].x,chain[0].y);hidden.set(id,(hidden.get(id)??0)+1)
      chain.forEach((e,n)=>{
        const begin=n*BEAT+LEAD,movers=e.used.map(u=>({m:put(u.kind,u.level,u.x,u.y),u})),core=standing,now=put(e.kind,e.level,e.x,e.y),big=e.kind===27;now.visible=false
        effect(GATHER,k=>{const q=k*k;for(const {m,u} of movers){m.position.set(u.x+(e.x-u.x)*q,u.y+(e.y-u.y)*q,.05+Math.sin(k*Math.PI));m.scale.setScalar(1-.55*q);m.rotation.z=q*2.2};core.scale.setScalar(1-.3*q)},{delay:begin,end(){for(const {m} of movers)live.remove(m);live.remove(core);now.visible=true}})
        effect(RISE,k=>{const w=.8+.2*Math.min(1,k*3);now.scale.set(w,w,Math.max(.02,spring(k)))},{delay:begin+GATHER,end(){now.scale.setScalar(1);if(n===chain.length-1){live.remove(now);const left=hidden.get(id)-1;if(left)hidden.set(id,left);else hidden.delete(id)}}})
        const hit=begin+GATHER;flash(e.x,e.y,1.6,0xfff0c8,big?26:15,.75,hit);flash(e.x,e.y,3.4,gold,big?16:8,1.3,hit);wave(e.x,e.y,gold,big?20:9,1.1,hit);wave(e.x,e.y,0xffffff,big?12:5,.7,hit+.08)
        standing=now
      })
      return LEAD+chain.length*BEAT
    },
    glory(delay=0){wave(0,0,gold,15,1.8,delay);flash(0,0,3,0xffe2a8,34,1.2,delay)},
    // Free plots where one more building completes a landmark.
    mark(spots,t){
      const key=spots.map(s=>[s.x,s.y]).join(';')
      if(key!==shown){
        shown=key;for(const m of marks.children)for(const c of m.children)c.material.dispose()
        marks.clear();outline??=new T.ShapeGeometry(frame);sheet??=new T.PlaneGeometry(2.84,2.84)
        for(const s of spots){const m=new T.Group();m.add(new T.Mesh(outline,plain(gold,.95)),new T.Mesh(sheet,plain(gold,.2)));m.position.set(s.x,s.y,.09);marks.add(m)}
      }
      for(const m of marks.children)m.children[1].material.opacity=.16+.16*(.5+.5*Math.sin(t*4))
    },
    busy:()=>fx.length>0,
    update(now){
      const dt=fx.length&&last?Math.min(1.5,now-last):0;last=fx.length?now:0
      for(const f of [...fx]){f.age+=dt;if(f.age<0)continue;if(!f.on){f.on=true;f.start?.()}
        if(f.age>=f.time){f.step(1);f.end?.();fx.splice(fx.indexOf(f),1)}else f.step(f.age/f.time)}
    }}
}
