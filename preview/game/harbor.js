import * as G from '../render/index.js'
import {TOWN} from './terrain.js'
import {tau,amber,cyan,white} from '../machinery.js'

// The city plane is tangent to its actual position on the globe. Cache the
// water tests in block space, so quays stay on the wet side after a reload.
export function createHarbor(world,town){
  // Quays follow the rim outwards and widen with it.
  const k=(town.edge??9.9)/9.9,out=(town.edge??9.9)-9.9,rimmed=(town.edge??9.9)**2+5
  if(town.zone==='land')return null
  const sea=town.zone==='sea',at=new G.V3(...town.at),basis=new G.Quaternion(),point=new G.V3()
  G.Quaternion.FromUnitVectorsToRef(new G.V3(0,0,1),at,basis)
  const cache=new Map()
  function wet(x,y){
    if(sea&&x*x+y*y<rimmed)return true
    const key=Math.round(x*64)+Math.round(y*64)*4096
    if(cache.has(key))return cache.get(key)
    point.set(x*TOWN,y*TOWN,town.radius).applyQuaternion(basis).normalize()
    const value=world.fields(point.asArray()).inland<.018
    cache.set(key,value)
    return value
  }
  // Prefer an open approach for the ferry landing. No scenery occupies a
  // construction plot, including the five outermost rows of a full city.
  const spokes=24,angle=i=>i*tau/spokes
  const open=Array.from({length:spokes},(_,i)=>{
    const a=angle(i),c=Math.cos(a),s=Math.sin(a)
    let score=0
    for(const r of [4,7,9.6,11.8,13.2])if(wet(r*k*c,r*k*s))score+=r
    return score
  })
  const rank=open.map((n,i)=>n*3+open[(i+1)%spokes]+open[(i+spokes-1)%spokes])
  const dock=rank.indexOf(Math.max(...rank))
  const material=0x8496a4,rubber=0x112735,frame=0x305565,deck=0x557586,trim=0xb0c9cb,copper=0xd8802d
  // A narrow concrete spine and two slipways grow from the landing hub.
  // All static details are appended to the same mesh as the boundary.
  function rim(p,far=false){
    const box=(a,r,u,z,l,w,h,color,turn=0)=>{
      const c=Math.cos(a),s=Math.sin(a)
      p.box(c*r-s*u,s*r+c*u,z,l,w,h,color,a+turn)
    }
    if(sea||wet(0,0)){
      p.tube(0,0,-.16,2.06,.30,frame,'z',12)
      if(!far){
        p.tube(0,0,-.06,1.92,.11,material,'z',12)
        p.arc(1.69,.039,-.012,.011,0,tau,cyan,32)
        for(let i=0;i<12;i++)box(angle(i*2),1.56,0,-.006,.32,.13,.01,i%2?trim:copper)
      }
    }
    const piers=sea?[dock,dock+6,dock+12,dock+18]:[dock]
    for(const i of piers){
      const a=angle(i)
      box(a,5.46*k,0,-.13,9.72*k,.76,.238,deck)
      if(far)continue
      for(const s of [-1,1]){
        box(a,5.49*k,.35*s,-.06,9.53*k,.073,.108,trim)
        box(a,5.49*k,.43*s,-.16,9.58*k,.086,.18,rubber)
        for(let j=0;j<5;j++)box(a,(2.27+j*1.78)*k,.351*s,-.002,.7,.04,.009,j===4?amber:cyan)
      }
      for(let j=0;j<6;j++){
        const r=(2.42+j*1.27)*k
        box(a,r,0,-.23,.32,1.04,.35,frame)
        box(a,r,0,-.009,.045,.58,.015,material)
      }
    }
    for(let i=0;i<spokes;i++){
      const a=angle(i),c=Math.cos(a),s=Math.sin(a)
      if(!sea&&!wet((9.88+out)*c,(9.88+out)*s))continue
      const span=tau/spokes*.46
      p.arc(9.96+out,.46,-.32,.31,a-span,a+span,deck,2)
      if(far)continue
      box(a,10.24+out,0,-.164,.18,1.86*k,.17,rubber)
      box(a,9.96+out,0,-.004,.32,2.03*k,.02,material)
      box(a,10.12+out,0,.009,.043,1.14*k,.016,i%4?cyan:amber)
      for(const side of [-1,1])box(a,10.18+out,side*.94*k,-.099,.32,.115,.26,copper)
      if(i%3===0){
        box(a,10.23+out,0,.14,.32,.36,.51,frame)
        box(a,10.23+out,0,.39,.21,.23,.09,white)
      }
    }
    const a=angle(dock)
    if(far||open[dock]<18)return
    box(a,10.5+out,0,-.12,1.34,2.51,.34,frame)
    box(a,10.58+out,0,.061,1.15,2.33,.06,material)
    for(const s of [-1,1]){
      const y=s*1.07
      box(a,11.78+out,y,-.13,2.45,.29,.33,deck)
      box(a,11.78+out,y,.047,2.38,.14,.03,trim)
      box(a,12.85+out,y,.116,.15,.15,.38,frame)
      box(a,12.85+out,y,.31,.12,.12,.08,s===1?0x1fc5d4e:0x150ffbe)
    }
    // Survey launch with an armoured prow, glazed bridge and running lights.
    box(a,12.07+out,.27,-.083,1.49,.66,.28,rubber)
    box(a,12.12+out,.27,.032,1.47,.69,.12,trim)
    for(const s of [-1,1]){
      box(a,12.9+out,.27+s*.17,-.027,.57,.27,.226,trim,-s*.55)
      box(a,12.31+out,.27+s*.345,.04,.92,.035,.036,cyan)
    }
    box(a,12.05+out,.27,.17,.61,.5,.19,0x226414d)
    box(a,12.04+out,.27,.29,.62,.51,.05,trim)
    box(a,11.93+out,.27,.44,.038,.038,.31,material)
    box(a,11.93+out,.27,.6,.055,.055,.04,amber)
    // Lighthouse outside the plot edge, visible from orbit.
    const x=(10.49+out)*Math.cos(a)+.84*Math.sin(a),y=(10.49+out)*Math.sin(a)-.84*Math.cos(a)
    p.cone(x,y,.09,1.03,.36,.21,trim,8)
    p.cone(x,y,.55,.74,.31,.26,copper,8)
    p.tube(x,y,1.07,.35,.102,frame,'z',8)
    p.tube(x,y,1.23,.165,.24,amber,'z',8)
    p.tube(x,y,1.39,.26,.075,frame,'z',8)
    p.tube(x,y,1.62,.017,.43,trim,'z',5)
  }
  function slab(p,x,y,width=1){
    if(!wet(x,y)&&!(width>1&&[-1,1].some(s=>wet(x+s*1.5,y)||wet(x,y+s*1.5))))return
    p.box(x,y,-.215,width,width,.36,frame)
    p.box(x,y,-.039,width+.04,width+.04,.075,material)
    if(width<=1)return
    for(const s of [-1,1])for(const t of [-1,1]){
      const u=x+s*1.46,v=y+t*1.46
      p.box(u,v,-.19,.48,.48,.32,rubber)
      p.box(u,v,-.078,.51,.51,.067,copper)
      p.box(u,v,-.033,.42,.42,.029,cyan)
    }
  }
  function support(p,buildings,net,gates){
    for(const b of buildings)slab(p,b.x,b.y,3.32)
    for(const [a,b,c,d] of net.edges){
      const x=(a+c)*.5,y=(b+d)*.5
      if(wet(x,y))p.box(x,y,-.14,Math.abs(c-a)+.85,Math.abs(d-b)+.85,.25,frame)
    }
    for(const [,,x,y] of gates)slab(p,x,y,1.64)
  }
  return {wet,rim,slab,support}
}
