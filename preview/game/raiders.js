import * as T from 'three'
import {Parts,glow,iron,gray,amber,yellow} from '../machinery.js'
import {cityMaterial} from './materials.js'
// Enemy craft over the city, in the block units of the base they attack.
const SIZE={scout:.95,raider:.62,bomber:1,flagship:2.1},HEIGHT={scout:3.6,raider:3.1,bomber:3.9,flagship:5},red=0x1ff3a2c
const shapes={}
function shape(type){
  if(shapes[type])return shapes[type]
  const p=new Parts(.9)
  if(type==='scout'){
    p.hull([[-.8,0,0,.12,.1],[0,0,0,.24,.16],[1,0,0,.03,.03]],[0x9aa3aa,gray,0x9aa3aa,gray])
    for(const k of [-1,1]){p.strut([-.1,k*.15,0],[-.75,k*1.1,.12],.34,iron,.04);p.box(-.72,k*1.08,.13,.34,.03,.03,red)}
    p.tube(.15,0,-.16,.13,.12,red,'z',12)
  }else{
    const heavy=type!=='raider'
    p.hull([[-1,0,0,heavy?.42:.2,.16],[0,0,0,heavy?.5:.26,heavy?.3:.2],[1,0,0,.06,.05]],[iron,gray,iron,gray])
    for(const k of [-1,1]){
      p.box(-.15,k*.52,0,1.25,.16,.2,heavy?iron:yellow,k*.3);p.box(-.1,k*.52,.11,1,.04,.03,red,k*.3)
      if(heavy){p.box(-.3,k*.3,-.24,.6,.18,.16,gray);p.tube(-.95,k*.3,0,.12,.3,iron)}
    }
    p.box(.2,0,.2,.4,.16,.1,amber)
    if(type==='flagship'){p.box(-.5,0,.4,.6,.3,.3,iron);p.box(-.3,0,.58,.2,.2,.12,red)}
  }
  return shapes[type]=p.mesh(cityMaterial)
}
export function createRaiders(){
  const root=new T.Group(),craft=new Map(),beams=[],bar=new T.BoxGeometry(1,.05,.05),hot=new T.MeshBasicMaterial({color:0x8ff0ff})
  let current=null
  const height=f=>HEIGHT[f.type]+.18*Math.sin(f.id*2+f.x)
  function clear(){for(const c of craft.values())root.remove(c.g);craft.clear()}
  function make(f){
    const g=new T.Group(),m=shape(f.type).clone()
    m.scale.setScalar(SIZE[f.type]);g.add(m)
    glow(g,[-SIZE[f.type]*1.05,0,0],0xff5a2a,SIZE[f.type]*1.7)
    const blast=glow(g,[0,0,0],0xffa95a,.01);blast.visible=false
    // Health ring: a sprite-free flat bar that always faces up.
    const life=new T.Mesh(new T.BoxGeometry(.8,.05,.02),new T.MeshBasicMaterial({color:0xff6a4a}));root.add(g)
    life.position.z=SIZE[f.type]*.9;g.add(life)
    return {g,m,blast,life}
  }
  return {root,
    live:raid=>raid.foes.filter(f=>f.state==='fly'||f.state==='attack').map(f=>({id:f.id,at:[f.x,f.y,height(f)]})),
    update(raid,buildings,t){
      if(raid!==current){clear();current=raid}
      for(const f of raid.foes){
        const fallen=f.state==='down'?raid.time-f.fell:0,seen=f.state==='fly'||f.state==='attack'||f.state==='down'&&fallen<.9
        if(!seen){const c=craft.get(f.id);if(c)c.g.visible=false;continue}
        if(!craft.has(f.id))craft.set(f.id,make(f))
        const c=craft.get(f.id)
        c.g.visible=true
        c.g.position.set(f.x,f.y,height(f)-fallen*fallen*3)
        c.m.rotation.z=f.turn;c.m.rotation.x=fallen*5
        c.life.visible=!fallen&&f.hp<f.max;c.life.scale.x=Math.max(.01,1.3*f.hp/f.max)
        c.life.material.color.set(raid.focus===f.id?0xffd257:0xff6a4a)
        c.blast.visible=fallen>0||f.state==='attack'&&Math.sin(t*22)>.5
        const s=fallen?1+fallen*SIZE[f.type]*6:.8;c.blast.scale.set(s,s,1);c.blast.material.opacity=fallen?1-fallen/.95:.8
      }
      raid.shots.forEach((s,i)=>{
        if(!beams[i]){beams[i]=new T.Mesh(bar,hot);root.add(beams[i])}
        const b=buildings.find(b=>b.id===s.from),f=raid.foes.find(f=>f.id===s.to),m=beams[i]
        m.visible=!!b&&Math.sin(t*26+i*2)>-.1
        if(!m.visible)return
        const a=new T.Vector3(b.x+Math.cos(raid.aims[b.id])*1.1,b.y+Math.sin(raid.aims[b.id])*1.1,b.kind===9?1.65:3.4),z=new T.Vector3(f.x,f.y,height(f)),d=z.clone().sub(a)
        m.position.copy(a).addScaledVector(d,.5);m.scale.x=d.length();m.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),d.normalize())
      })
      for(let i=raid.shots.length;i<beams.length;i++)beams[i].visible=false
    }}
}
