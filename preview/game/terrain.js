// One height field shared by the planet shader and the walkable ground mesh.
export function random(seed){return ()=>((seed=seed*16807%2147483647)/2147483647)}
export const noise=random(609)
export const field=new Uint8Array(256*256*4)
for(let i=0;i<field.length;i++)field[i]=noise()*256
// Adjacent slices of the volume share the same lattice values.
for(let i=0;i<65536;i++)field[i*4+1]=field[4*((i+37)%256+256*((Math.floor(i/256)+17)%256))]

const lattice=(i,j)=>field[4*((i&255)+256*(j&255))]/255
function slice(a,b,k,u,v){
  const i=a+37*k,j=b+17*k
  return (lattice(i,j)*(1-u)+lattice(i+1,j)*u)*(1-v)+(lattice(i,j+1)*(1-u)+lattice(i+1,j+1)*u)*v
}
function tex(x,y,z){
  const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z)
  let u=x-a,v=y-b,w=z-c
  u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w)
  return slice(a,b,c,u,v)*(1-w)+slice(a,b,c+1,u,v)*w
}
const octaves=[[2.03,.25],[2.11,.128],[2.06,.066],[2.04,.036],[2.1,.018]]
// GLSL matrices are column-major: this is turn*p from the shader.
export function fb(x,y,z){
  let sum=.51*tex(x,y,z)
  for(let i=0;i<octaves.length;i++){
    const scale=octaves[i][0],weight=octaves[i][1]
    const a=-.8*y-.6*z,b=.8*x+.36*y-.48*z,c=.6*x-.48*y+.64*z
    x=a*scale+i+1;y=b*scale+i+1;z=c*scale+i+1
    sum+=weight*tex(x,y,z)
  }
  return sum
}
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)}
export const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,dot(a,b))))
export function tangents(n){
  const x=unit(Math.abs(n[1])<.98?[n[2],0,-n[0]]:[1,0,0].map((v,i)=>v-n[0]*n[i]))
  return [x,[n[1]*x[2]-n[2]*x[1],n[2]*x[0]-n[0]*x[2],n[0]*x[1]-n[1]*x[0]]]
}
export const step=(n,x,y)=>{const [a,b]=tangents(n);return unit(n.map((v,i)=>v+a[i]*x+b[i]*y))}
const smooth=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)}

// Smooth three-octave noise for features meant to stay broad.
export function fl(x,y,z){
  let sum=.57*tex(x,y,z)
  for(let i=0;i<2;i++){
    const k=octaves[i][0],a=-.8*y-.6*z,b=.8*x+.36*y-.48*z,c=.6*x-.48*y+.64*z
    x=a*k+i+1;y=b*k+i+1;z=c*k+i+1
    sum+=(i?.145:.285)*tex(x,y,z)
  }
  return sum
}
export const WORLD=2      // Bump when a change moves coastlines under old saves.
const LAND=.48            // Every seed gets the same share of land.
export const TOWN=.0045   // Planet radii per city block unit.
const FLAT=.046,SKIRT=.024,BLEND=FLAT+SKIRT,NEW=9.9 // NEW is the radius of a young base, in cells.
// One block is .0045 radians. Check the whole terrace with staggered
// samples, including the far bank when the cursor is over open water.
const plots=[[0,0]]
for(let j=1;j<=4;j++)for(let i=0;i<8*j;i++){
  const a=(i+.5*(j%2))*Math.PI/(4*j),r=FLAT*j/4
  plots.push([Math.cos(a)*r,Math.sin(a)*r])
}
const relics=[
  ['沙海拱门','半埋的金属拱门，内侧刻着重复的环形纹路。'],
  ['沉默方碑','表面没有风化痕迹，影子比碑身略长。'],
  ['断裂舰脊','一段古老舰体的龙骨，断口已被矿物填满。'],
  ['环形基座','六根立柱围成圆环，中央平台指向同一片星空。'],
  ['倾斜尖塔','塔身嵌入岩层，顶端仍有微弱反光。']
]
export function createPlanet(seed=0){
  const r=random(seed*48271%2147483646+1)
  const offset=seed?[r()*16,r()*16,r()*16]:[3,7,1]
  const at=(fn,n,scale,x,y,z)=>fn(n[0]*scale+offset[0]+x,n[1]*scale+offset[1]+y,n[2]*scale+offset[2]+z)
  // Independent layers. cosmos.js holds the same recipe for the orbital view.
  const continent=n=>at(fb,n,1.9,0,0,0)
  const belt=n=>at(fl,n,3.1,11,3,5)
  const rain=n=>at(fl,n,2.4,5,19,2)
  const fault=n=>at(fl,n,3.6,23,7,13)
  const sample=Array.from({length:1600},(_,i)=>{
    const y=1-(i+.5)/800,a=i*2.399963,s=Math.sqrt(1-y*y)
    return [s*Math.cos(a),y,s*Math.sin(a)]
  })
  // Ranking makes land, ranges and rain equally common on every seed.
  const rank=(fn,share)=>sample.map(fn).sort((a,b)=>a-b)[Math.floor(1600*share)]
  const levels=[rank(continent,1-LAND),rank(belt,.62),rank(rain,.4),rank(fault,.5)]
  const [sea,range,wet,rift]=levels
  const fold=(n,scale,x,y,z)=>(1-Math.abs(2*at(tex,n,scale,x,y,z)-1))**2
  function fields(n){
    const inland=(continent(n)-sea)/.13
    if(inland<=0)return {inland,rain:0,ridge:0,canyon:0,height:0}
    const k=Math.min(1,inland),b=belt(n)
    // Ranges follow a contour of the belt field, so they enclose basins.
    const basin=smooth(range+.035,range+.075,b)
    // Noise frays the edges and opens passes, so a range is never an even band.
    const line=Math.abs(b-range)
    const ridge=line<.075?(1-smooth(.004,.05,line+.055*(at(tex,n,33,4,8,1)-.5)))*smooth(.2,.6,k)*smooth(.36,.5,at(fl,n,5.3,9,2,6)):0
    const water=rain(n)+.1*basin
    const mesa=(1-smooth(wet-.02,wet+.015,water))*smooth(.25,.5,k)*(1-ridge)
    const canyon=mesa>0?(1-smooth(.007,.02,Math.abs(fault(n)-rift)))*mesa:0
    // Folded noise gives sharp crests with spurs and gullies running off them.
    const crest=ridge>0?fold(n,19,2,9,4):0,spur=ridge>0?fold(n,43,6,2,8):0,gully=ridge>0?fold(n,97,1,7,5):0
    const height=.0007+.0028*smooth(0,.5,k)*(1-.5*basin)+.0016*smooth(0,.3,k)*at(fl,n,8,7,1,3)
      +.0072*(mesa-canyon)+ridge*(.0012+.0115*crest+.0078*spur*(.35+crest)+.003*gully)
    return {inland,rain:water-wet,ridge,canyon,height}
  }
  // Height above sea level in planet radii. Zero is water.
  const height=n=>fields(n).height
  function survey(n){
    const f=fields(n),h=f.height,[a,b]=tangents(n)
    let low=h,high=h,water=0,ridge=0,canyon=0
    for(const [x,y] of plots){
      const s=x||y?fields(unit([n[0]+a[0]*x+b[0]*y,n[1]+a[1]*x+b[1]*y,n[2]+a[2]*x+b[2]*y])):f
      if(!s.height)water++
      low=Math.min(low,s.height);high=Math.max(high,s.height)
      ridge=Math.max(ridge,s.ridge);canyon=Math.max(canyon,s.canyon)
    }
    const zone=water===0?'land':water===plots.length?'sea':'coast'
    const relief=high-low
    let walls=0
    if(!water&&f.ridge<.1)for(let i=0;i<8;i++)for(const d of [.09,.15])if(height(step(n,d*Math.cos(i*Math.PI/4),d*Math.sin(i*Math.PI/4)))>h+.005){walls++;break}
    const kind=f.canyon>.35?'峡谷':f.ridge>.3?'山脉':zone==='sea'?'开阔水面':zone==='coast'?'海岸':walls>=4?'盆地':f.rain<0?(h>.007?'荒漠高原':'荒漠'):f.rain>.085?'森林':'草原'
    const reason=sitesOf.some(s=>angle(s.at,n)<BLEND+.02)?'附近有未知结构，保留原貌':
      canyon>.35?'城区跨越峡谷，请避开沟壑':ridge>.3?'城区覆盖山脊，请移向平缓处':relief>.0075?'城区高差过大，请另选缓坡或水面':''
    return {height:h,kind,zone,water:water/plots.length,relief,build:!reason,reason,green:f.rain>.01}
  }
  let sitesOf=[]
  // Relics exist before anyone looks for them.
  const found=[]
  for(let i=0;found.length<relics.length&&i<4000;i++){
    const y=2*r()-1,a=r()*Math.PI*2,s=Math.sqrt(1-y*y),at=[s*Math.cos(a),y,s*Math.sin(a)]
    if(height(at)>.001&&found.every(f=>angle(f.at,at)>.5))found.push({at,turn:r()*6,name:relics[found.length][0],text:relics[found.length][1]})
  }
  sitesOf=found
  // Search around the camera, then the whole sphere. The common case
  // only needs a handful of full surveys. Prefer a visible stretch of
  // shore on either side and a green plain for the inland shortcut.
  function recommend(zone='land',front=unit([-.2,.08,.95]),allowed=null){
    let fallback
    const test=n=>{
      if(allowed&&!allowed(n))return
      const c=continent(n)-sea
      if(zone==='land'&&c<=0||zone==='sea'&&c>0||zone==='coast'&&Math.abs(c)>.055)return
      const s=survey(n)
      if(!s.build||zone&&s.zone!==zone)return
      if(zone==='land'&&!s.green||zone==='coast'&&(s.water<.32||s.water>.68)){
        fallback??=n
        return
      }
      return n
    }
    for(let i=0;i<192;i++){
      const d=.052*Math.sqrt(i),p=test(step(front,d*Math.cos(i*2.4),d*Math.sin(i*2.4)))
      if(p)return p
      if(fallback&&i>72)return fallback
    }
    for(const n of sample){
      const p=test(n)
      if(p)return p
      if(fallback)return fallback
    }
    return null
  }
  const landing=(front,anywhere=false,allowed=null)=>recommend(anywhere?null:'land',front,allowed)??recommend(null,front,allowed)
  // A legacy save can contain several settlements without coordinates.
  // Reserve existing valid sites before relocating a base on the old coast.
  function restoreBases(bases,spacing,verify){
    const fixed=[],displaced=[]
    for(const b of bases){
      if(b.at&&(!verify||survey(b.at).build))fixed.push(b.at)
      else displaced.push(b)
    }
    for(const b of displaced){
      const allowed=n=>fixed.every(at=>angle(n,at)>=spacing)
      b.at=landing(b.at??undefined,!!b.at,allowed)
      fixed.push(b.at)
    }
    for(const b of bases)b.zone=survey(b.at).zone
  }
  // Ground radius, with a level terrace under every base.
  function radius(n,towns=[],known=height(n),inland=null){
    const natural=1+known
    // Terraces of grown neighbours can reach into each other's slopes. The
    // nearer one weighs more, and a terrace itself is never disturbed.
    let sum=0,share=0,most=0
    for(const town of towns){
      const along=dot(n,town.at)
      if(along<=town.rim)continue
      // Pick and route on the top of the pier. The visible waterline
      // sits below the deck, with a soft transition at the beach.
      const drop=inland==null||town.zone==='land'?0:TOWN*.22*(1-smooth(-.036,.01,inland))
      const level=(town.radius-drop)/along
      if(along>=town.top)return level
      const w=1-smooth(town.flat,town.flat+SKIRT,Math.acos(along)),k=w/(1-w+1e-9)
      sum+=level*k;share+=k;most=Math.max(most,w)
    }
    return share?sum/share*most+natural*(1-most):natural
  }
  const settle=(at,zone=survey(at).zone,edge=NEW)=>{
    const flat=FLAT+(edge-NEW)*TOWN
    return {at,zone,edge,flat,clear:Math.cos(flat+.003),top:Math.cos(flat),rim:Math.cos(flat+SKIRT),radius:1+Math.max(zone==='land'?.001:.00135,height(at))}
  }
  return {seed,offset,levels,relics:found,fields,height,survey,landing,recommend,restoreBases,radius,settle}
}
