import * as T from 'three'
import {Parts,glow,iron,gray,amber,yellow,cyan,armor} from '../machinery.js'
export function battlefield(model){
 const scene=new T.Scene(),root=new T.Group()
 root.rotation.x=-Math.PI/2;scene.add(root)
 const player=model.clone()
 player.rotation.z=Math.PI/2;player.scale.setScalar(.85);root.add(player)
 const enemies=[],rays=[]
 const station=new Parts()
 station.box(0,-3.3,-.35,6,.54,.55,iron)
 for(let i=-1;i<=1;i++){
   const x=i*2,p=new Parts()
   station.tube(x,-3.3,.02,.31,.51,gray,'z')
   station.box(x,-3,.34,.14,1,.13,armor)
   station.box(x,-2.52,.34,.16,.13,.15,cyan)
   p.hull([[-.95,0,0,.38,.14],[.05,0,0,.58,.34],[1,0,0,.06,.07]],[iron,gray,iron,gray])
   for(let k of [-1,1]){
     p.box(0,k*.51,0,1.42,.18,.26,yellow,k*.32)
     p.box(.22,k*.44,.18,.85,.09,.09,amber)
   }
   for(let k of [-1,1]){
     p.box(-.22,k*.36,.29,.84,.12,.1,iron,k*.32)
     p.box(-.2,k*.36,.35,.63,.042,.03,amber,k*.32)
     p.box(.17,k*.23,.3,.46,.045,.06,yellow,-k*.32)
     p.strut([-.71,k*.42,.21],[-.8,k*.63,.59],.085,gray)
   }
   for(let j=0;j<5;j++)p.box(-.65+j*.11,0,.31,.055,.37,.075,j===2?amber:iron)
   const enemy=p.mesh()
   enemy.rotation.z=-Math.PI/2
   enemy.scale.setScalar(i?.64:1)
   glow(enemy,[.55,0,.19],0xff3000,1.54)
   root.add(enemy);enemies.push(enemy)
   const ray=new T.Mesh(new T.BoxGeometry(.04,1,.04),new T.MeshBasicMaterial({color:0x63ffff}))
   root.add(ray);rays.push(ray)
 }
 root.add(station.mesh())
 return {scene,update({lane,hp,running},t){
   player.position.set((lane-1)*2,-1.6,.1)
   enemies.forEach((e,i)=>{
     const y=2.12+.25*Math.sin(t*2+i)
     e.visible=hp[i]>0;e.position.set(2*(i-1),y,.05)
     const r=rays[i]
     r.visible=running&&e.visible&&Math.sin(t*9+i)>.05
     r.position.set(e.position.x,(y-2.52)/2,.2)
     r.scale.y=y+2.52
     r.material.color.set(Math.sin(t*4)>0?0x40edff:0xff5d32)
   })
 }}
}
