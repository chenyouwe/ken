import * as G from '../render/index.js'
import {Parts,armor,gray,iron,dark,amber,cyan,tau} from '../machinery.js'
import {TOWN,angle,fb,dot,step} from './terrain.js'
import {EDGE} from './layout.js'
import {forest,groveShade} from './materials.js'

export function orient(object,at,radius,turn=0){
  const n=new G.V3(...at)
  object.position.copyFrom(n).scaleInPlace(radius)
  G.Quaternion.FromUnitVectorsToRef(new G.V3(0,0,1),n,object.orientation)
  object.rotateZ(turn)
}
function relic(index){
  const p=new Parts(.7)
  if(index===0){
    for(let i=0;i<9;i++){
      const a=Math.PI*i/9,b=Math.PI*(i+1)/9
      p.strut([2.1*Math.cos(a),0,2.5*Math.sin(a)-.2],[2.1*Math.cos(b),0,2.5*Math.sin(b)-.2],.52,i%3?iron:gray,.6)
      p.strut([1.78*Math.cos(a),-.05,2.16*Math.sin(a)-.2],[1.78*Math.cos(b),-.05,2.16*Math.sin(b)-.2],.07,amber)
    }
  }else if(index===1){
    p.box(0,0,1.7,1,.36,3.8,dark,.2)
    p.box(0,0,.02,1.9,1.2,.16,iron,.2)
  }else if(index===2){
    p.strut([-3,0,.1],[2.6,0,.9],.3,gray)
    for(let i=0;i<8;i++)for(let k of [-1,1]){
      const x=-2.5+i*.66,h=.4+i*.17
      p.strut([x,0,.25+i*.09],[x,k*.9,h+.35],.12,i%2?iron:armor)
      if(i!==4)p.strut([x,k*.9,h+.35],[x,k*.72,h+1.05],.1,iron)
    }
  }else if(index===3){
    p.tube(0,0,.1,2.3,.26,iron,'z',24);p.tube(0,0,.27,.8,.2,gray,'z',18)
    for(let i=0;i<6;i++){const a=tau*i/6;p.box(1.9*Math.cos(a),1.9*Math.sin(a),i===2?.5:1.1,.34,.34,i===2?.7:2,gray,a)}
    p.arc(1.2,.06,.25,.03,0,tau,cyan,32)
  }else{
    for(let i=0;i<6;i++)p.strut([i*.2,0,i*.75-.2],[(i+1)*.2,0,(i+1)*.75-.2],.95-i*.14,i%2?iron:gray)
    p.box(1.26,0,4.45,.12,.12,.2,cyan)
  }
  return p.mesh()
}
export function createGround(globe,material,planet){
  const root=new G.Group()
  globe.add(root)
  const relics=planet.relics.map((r,i)=>{
    const mesh=relic(i)
    orient(mesh,r.at,1+planet.height(r.at),r.turn)
    mesh.scaling.setAll(TOWN*1.15);mesh.metadata.relic=i
    root.add(mesh)
    return mesh
  })
  const ringParts=new Parts()
  ringParts.arc(1,.05,0,.05,0,tau,cyan,48)
  for(let i=0;i<4;i++)ringParts.box(1.25*Math.cos(i*tau/4),1.25*Math.sin(i*tau/4),.03,.34,.06,.05,cyan,i*tau/4)
  const marker=ringParts.mesh()
  marker.visible=false;root.add(marker)
  // Trace a full city on the sampled terrain, not a camera-sized reticle.
  // The same dynamic buffer is reused on subsequent taps. There is no
  // surveying work per frame while the player is rotating the planet.
  const segments=96,vertices=new G.Stream(new Float32Array(segments*6),3).dynamic(),faces=[]
  for(let i=0;i<segments;i++)if(i%4!==3){
    const a=i*2,b=(i+1)%segments*2
    faces.push(a,b,b+1,a,b+1,a+1)
  }
  const plot=new G.Body(new G.Shape().setAttribute('position',vertices).setIndex(faces),
    new G.Flat({color:0x69f6ff,side:G.Both,transparent:true,depthWrite:false,opacity:.8}))
  plot.alwaysSelectAsActiveMesh=true;plot.visible=false;root.add(plot)
  function outline(at,blocked){
    plot.surface.color=G.rgb(blocked?0xff684f:0x69f6ff)
    for(let i=0;i<segments;i++){
      const a=tau*i/segments
      for(let k=0;k<2;k++){
        const d=EDGE*TOWN+(k-.5)*.00078,n=step(at,d*Math.cos(a),d*Math.sin(a))
        const r=planet.radius(n,towns)+.00056
        vertices.setXYZ(i*2+k,n[0]*r,n[1]*r,n[2]*r)
      }
    }
    vertices.needsUpdate=true
  }
  // Woodland is planted on a fixed lattice, so a tree never moves between visits.
  const woods=forest(3600,true);woods.instanceMatrix.dynamic();root.add(woods)
  const contacts=groveShade(woods);root.add(contacts)
  const seat=new G.Pose(),zed=new G.V3(0,0,1),spot=new G.V3(),CELL=.0034
  const chance=(a,b,c)=>{const x=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return x-Math.floor(x)}
  // Keep the line of every railway clear of trees.
  let lines=[]
  const onTrack=n=>lines.some(([a,b,side])=>Math.abs(n[0]*side[0]+n[1]*side[1]+n[2]*side[2])<.0032&&angle(n,a)+angle(n,b)<angle(a,b)+.004)
  function plant(at,dist,low){
    woods.visible=dist<.4
    contacts.visible=!low&&dist<.25
    if(!woods.visible)return
    const reach=Math.min(.125,.055+dist*.35),limit=low?1100:coarse?2200:3600,lat=Math.asin(at.y),lon=Math.atan2(at.z,at.x)
    const budget=Math.min(1,limit*CELL*CELL/(2*Math.PI*reach*reach))
    let count=0
    for(let j=Math.ceil((lat-reach)/CELL);j*CELL<lat+reach&&count<limit;j++){
      const y=j*CELL,c=Math.cos(y)
      if(c<.02)continue
      const around=Math.round(2*Math.PI*c/CELL),mid=Math.round(lon/(2*Math.PI)*around),span=Math.min(around>>1,Math.ceil(reach/CELL))
      for(let i=mid-span;i<=mid+span&&count<limit;i++){
        const id=((i%around)+around)%around
        const a=(id+chance(id,j,1))/around*2*Math.PI,b=y+(chance(id,j,2)-.5)*CELL
        spot.set(Math.cos(b)*Math.cos(a),Math.sin(b),Math.cos(b)*Math.sin(a))
        const d=spot.distanceToSquared(at)/(reach*reach)
        if(d>1||chance(id,j,7)>Math.min(1,budget*2.15*(1-d)))continue
        const n=[spot.x,spot.y,spot.z]
        if(towns.some(t=>dot(n,t.at)>Math.cos(.049))||onTrack(n))continue
        const f=planet.fields(n)
        if(f.inland<.09||f.ridge>.45||f.canyon>.1||f.rain<.005)continue
        const grove=fb(n[0]*46+planet.offset[0],n[1]*46+planet.offset[1],n[2]*46+planet.offset[2])
        if(chance(id,j,3)>.12+(f.rain+(grove-.5)*.5)*7)continue
        const size=TOWN*(.4+.42*chance(id,j,4)),r=planet.radius(n,towns,f.height)-.0001
        for(let k=0;k<(f.rain>.07?2:1)&&count<limit;k++){
          seat.position.copyFrom(spot).scaleInPlace(r)
          if(k){
            // Offset along the tangent plane so the second tree stays rooted.
            seat.position.x-=CELL*.54*Math.sin(a)
            seat.position.z+=CELL*.54*Math.cos(a)
          }
          G.Quaternion.FromUnitVectorsToRef(zed,spot,seat.orientation);seat.rotateZ(chance(id,j,5)*6)
          seat.scaling.set(size,size,size*(1-k*.25));seat.compose();woods.setMatrixAt(count++,seat.matrix)
        }
      }
    }
    contacts.count=woods.count=count;woods.instanceMatrix.needsUpdate=true
  }
  const coarse=matchMedia('(pointer: coarse)').matches
  let mesh,size=0,index=null,towns=[],stale=true
  const center=new G.V3(9,9,9);let reach=0
  function allocate(n){
    size=n
    const g=new G.Shape()
    g.setAttribute('position',new G.Stream(new Float32Array((n+1)**2*3),3).dynamic())
    g.setAttribute('biome',new G.Stream(new Float32Array((n+1)**2*4),4).dynamic())
    g.setAttribute('altitude',new G.Stream(new Float32Array((n+1)**2),1).dynamic())
    index=[]
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1
      index.push(a,b,d,a,d,c)
    }
    g.setIndex(index)
    if(mesh)mesh.shape=g
    else{mesh=new G.Body(g,material);mesh.alwaysSelectAsActiveMesh=true;mesh.alphaIndex=-1;root.add(mesh)}
  }
  // A single patch follows the view. Its grid is densest under the aim point.
  function follow(at,dist,low){
    // At orbital distances the globe already paints the same terrain.
    // Keep the marker available without resampling the dense surface patch.
    if(mesh)mesh.visible=dist<1.08
    if(dist>=1.08){contacts.visible=woods.visible=false;return}
    const want=Math.min(1.4,Math.max(.1,1.12*Math.acos(1/(1+dist))))
    const n=low?88:coarse?104:136
    contacts.visible=!low&&dist<.25
    if(!stale&&woods.visible===(dist<.4)&&n===size&&center.distanceTo(at)<reach*.07&&want<reach*1.2&&want>reach*.72)return
    if(n!==size)allocate(n)
    stale=false;center.copyFrom(at);reach=want
    const q=G.Quaternion.FromUnitVectorsToRef(new G.V3(0,0,1),at,new G.Quaternion())
    const {position,biome,altitude}=mesh.shape.attributes,p=new G.V3(),warp=s=>s*(.18+.82*s*s)
    for(let j=0,k=0;j<=n;j++)for(let i=0;i<=n;i++,k++){
      const u=2*i/n-1,v=2*j/n-1
      const x=warp(u),y=warp(v),r=Math.hypot(x,y)||1e-9,a=r*want/Math.max(1,r)
      p.set(x/r*Math.sin(a),y/r*Math.sin(a),Math.cos(a)).applyQuaternion(q)
      const edge=G.smoothstep(1-Math.max(Math.abs(u),Math.abs(v)),0,.06)
      const point=[p.x,p.y,p.z],f=planet.fields(point)
      biome.setXYZW(k,Math.max(-2,Math.min(1,f.inland)),f.rain,f.ridge,f.canyon);altitude.setX(k,f.height)
      p.scaleInPlace(1+(planet.radius(point,towns,f.height,f.inland)-1)*edge)
      position.setXYZ(k,p.x,p.y,p.z)
    }
    position.needsUpdate=biome.needsUpdate=altitude.needsUpdate=true
    plant(at,dist,low)
    mesh.shape.computeVertexNormals().attributes.normal.dynamic()
  }
  return {
    root,relics,follow,
    settle(value,tracks){towns=value;lines=tracks;stale=true},
    radius:v=>planet.radius([v.x,v.y,v.z],towns),
    mark(site){
      marker.visible=!!site
      if(site){
        const {at,reason}=site
        orient(marker,at,planet.radius(at,towns)+.0012)
        outline(at,!!reason)
      }
    },
    scaleMark(dist){
      marker.scaling.setAll(Math.min(.05,Math.max(.0035,dist*.045)))
      plot.visible=marker.visible&&dist<.57
    }
  }
}
