// Distant colonies still follow the player's street grid. At this distance
// windows, holograms, cars and individual trees occupy less than a pixel.
// Build the silhouette as a single static mesh and project its shadow once.
import * as G from '../render/index.js'
import {Parts} from '../machinery.js'
import {TOWN} from './terrain.js'
import {housing,houses,streets,EDGE} from './layout.js'
import {orbitMaterial,castShadow} from './materials.js'
import {GARDEN,MARKET,ESTATE,VALLEY,FUSION,SKYPORT,ACADEMY,HEART} from './fusion.js'

const alloy=0x626c77,glass=0x2354251,steel=0x465061,amber=0x1ffac50,blue=0x15bcada
function block(p,{x,y,kind,level}){
  const n=Math.max(1,level),h=1.1+n*.75
  p.box(x,y,.035,3.18,3.18,.1,0x525961)
  const tower=(u,v,t,w,color=glass)=>{
    p.box(x+u,y+v,t*.5,w,w,t,color)
    p.box(x+u,y+v,t+.04,w*1.05,w*1.05,.09,alloy)
  }
  switch(kind){
    case 0:case FUSION:{
      const top=kind===FUSION?4.3:.85+h*.56
      p.cone(x,y,.08,.8,1,.55,alloy,9)
      p.cone(x,y,.8,top,.32,.28,blue,8)
      for(let i=0;i<=n;i++)p.cone(x,y,.73+i*(top-.7)/n,.85+i*(top-.7)/n,.52,.43,steel,8)
      for(let i=0;i<Math.min(4,n+1);i++)p.cone(x+(i%2?1.12:-1.12),y+(i<2?1.1:-1.12),.08,.95+n*.12,.34,.24,alloy,6)
      break
    }
    case 1:case MARKET:
      for(const [u,v,k,w] of housing(n))tower(u,v,h*k,w)
      p.box(x,y-.27,h,.52,.05,.64,0x1ff4789)
      break
    case 2:case ESTATE:
      for(let i=-1;i<=1;i++)p.box(x-.35,y+.78*i,.39,1.9,.68,.63,i?steel:0x895c49)
      for(let i=0;i<=n;i++)p.cone(x+1.12,y-1+i*.62,.08,1.25+n*.35-i*.14,.16,.11,alloy,6)
      break
    case 3:case GARDEN:case ACADEMY:
      for(const [u,v,r] of [[-.55,.5,.88],[.86,.74,.52],[.7,-.66,.7],[-.86,-.88,.46]].slice(0,n+1))
        p.cone(x+u,y+v,.09,.22+r*.65,r,r*.56,0x628b84,8)
      tower(1.2,.05,h*.62,.42)
      if(kind!==3)p.cone(x,y,.1,4.4,1,.32,kind===GARDEN?0x65915c:glass,10)
      break
    case 4:case SKYPORT:
      p.cone(x-.1,y,.08,.28,1.4,1.24,alloy,12)
      p.box(x-.1,y,.29,1.4,.1,.04,amber)
      tower(1.22,1.12,1.6+n*.4,.26,0x75503e)
      tower(-1.2,1.18,h*.72,.42)
      break
    case 5:case HEART:{
      const top=kind===HEART?7.3:h*1.75
      tower(0,.1,top,1.15)
      for(let i=0;i<=n;i++)tower(i%2?1:-1,i<2?.9:-.86,h*(.93-i*.1),.6)
      p.box(x,y-.5,h*.68,.64,.04,.9,blue)
      p.cone(x,y,top,top+(kind===HEART?2:.58),.12,.02,alloy,5)
      break
    }
    case 6:
      p.cone(x,y,.08,2.3,1.15,.25,alloy,8)
      p.cone(x,y,2.3,20,.03,.03,alloy,4)
      break
    case 8:case VALLEY:
      p.box(x,y,.15,2.9,2.9,.18,0x69934a)
      tower(.9,.55,1.2+n*.48,.9,0x758d67)
      for(let i=0;i<3;i++)p.box(x-.52,y+.15+i*.42,.32,1.6,.28,.38,0x889a85)
      break
    case 9:
      p.cone(x,y,.08,1.3,1.3,.68,steel,8)
      p.box(x+.6,y,1.48,2.15,.5,.34,0x5b6152)
      break
    default:p.box(x,y,.18,2.7,2.5,.3,alloy)
  }
}

export function createSkyline(port,harbor,edge=EDGE){
  const root=new G.Group(),skin=orbitMaterial()
  let stamp='',shade=null
  function update({buildings,gates,rise,ships}){
    const key=JSON.stringify([buildings.map(b=>[b.kind,b.x,b.y,b.level]),gates,rise,ships])
    if(key===stamp)return
    stamp=key
    root.clear()
    const p=new Parts(.8),net=streets(buildings,gates,edge)
    harbor?.rim(p,true)
    for(const [a,b,c,d] of net.edges)p.box((a+c)*.5,(b+d)*.5,.02,Math.abs(c-a)+.75,Math.abs(d-b)+.75,.04,0x232932)
    for(const b of buildings)block(p,b)
    if(!buildings.length)p.cone(0,0,.02,.85,1.2,.25,alloy,10)
    if(!port){
      for(const {x,y,h,w} of houses(buildings,net,edge,rise))p.box(x,y,h*.5,w,w,h,glass)
    }else{
      const pad=buildings.find(b=>b.kind===4)
      ships.forEach((kind,i)=>{
        const a=i*1.7,x=!i&&pad?pad.x:7*Math.cos(a),y=!i&&pad?pad.y:6*Math.sin(a)
        const z=!i&&pad?.level ? .62 : 2.6+i*.4,length=[1.8,2.1,2.5,3.1][kind]
        p.box(x,y,z,length,.52,.28,alloy)
        p.box(x-.22,y,z,.58,1.25,.09,steel)
        p.box(x-length*.5,y,z,.05,.48,.13,blue)
      })
    }
    const mesh=p.mesh(skin)
    shade=castShadow(mesh)
    root.add(mesh)
  }
  return {root,update,
    // bend is in blocks: the same drop the sphere has under this radius.
    // Near the ground the terrace is still flat, so the curve and the
    // brighter look both come in gradually.
    swell(k){const f=G.smoothstep(k,1.3,3.2);skin.uniforms.bend.value=f*k*TOWN/2;skin.uniforms.lift.value=f;if(shade)shade.visible=k<1.25}}
}
