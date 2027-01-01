// A continuous rock profile is sampled at several resolutions. Shared edge
// vertices and a common noise field keep crater rims in place at LOD changes.
const phi=(1+Math.sqrt(5))*.5
const normalize=([x,y,z])=>{const k=1/Math.hypot(x,y,z);return [x*k,y*k,z*k]}
const seedVertices=[[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],
  [phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]].map(normalize)
const seedFaces=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,
  3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1]
const grids=[{vertices:seedVertices,faces:seedFaces}]
export function icosphere(level){
  if(grids[level])return grids[level]
  const last=icosphere(level-1),vertices=[...last.vertices],faces=[],mid=new Map()
  function split(i,j){
    const key=Math.min(i,j)*65536+Math.max(i,j)
    if(mid.has(key))return mid.get(key)
    const a=vertices[i],b=vertices[j],id=vertices.length
    vertices.push(normalize([a[0]+b[0],a[1]+b[1],a[2]+b[2]]))
    mid.set(key,id)
    return id
  }
  for(let i=0;i<last.faces.length;i+=3){
    const [a,b,c]=last.faces.slice(i,i+3),x=split(a,b),y=split(b,c),z=split(c,a)
    faces.push(a,x,z,x,b,y,z,y,c,x,y,z)
  }
  return grids[level]={vertices,faces}
}

const frac=n=>n-Math.floor(n)
function hash(n){return frac(Math.sin(n*12.9898+29.821)*4131.713)}
function mix(a,b,k){return a+(b-a)*k}
function noise(x,y,z){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z)
  x-=i;y-=j;z-=k
  x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z)
  const a=i+57*j+113*k
  const slice=t=>mix(mix(hash(t),hash(t+1),x),mix(hash(t+57),hash(t+58),x),y)
  return mix(slice(a),slice(a+113),z)-.5
}
const profiles=[
  [1.07,.87,.91,.43], [.85,1.04,.96,-.23], [1.08,.94,.78,.71], [.92,.94,1.03,-.67]
]
export function rockData(variant,level){
  const {vertices,faces}=icosphere(level)
  const positions=[],strata=[],shadows=[]
  const [sx,sy,sz,slope]=profiles[variant],seed=6+variant*17
  const pits=Array.from({length:13},(_,i)=>{
    const n=seed+i*91
    const v=normalize([hash(n+19)-.5,hash(n+21)-.5,hash(n+1)-.5])
    return [...v,i===0?.5:.11+.32*hash(n+33)]
  })
  for(const [x,y,z] of vertices){
    const sample=f=>noise(seed+x*f,y*f,z*f)
    const ridge=sample(2.45),mass=sample(1.55),grain=sample(6.8),fine=sample(14.6)
    const vein=z+x*slope-.34*y+ridge*.51+grain*.09
    const layer=vein*5.1
    const edge=2*Math.abs(frac(layer)-.5)
    let relief=1+mass*.34+ridge*.21+grain*.12+fine*.055+.045*edge
    // Cleavage planes and a sheared shelf give each shard a different spine.
    relief-=Math.max(0,x*.88-y*.39+z*.48-.69)*.58
    relief-=Math.max(0,-z*.96+x*.51+y*slope-.80)*.43
    relief+=.038*Math.tanh(vein*13)
    let cavity=0
    for(const [a,b,c,r] of pits){
      const d2=(2-2*(a*x+b*y+c*z))/(r*r)
      if(d2>1.64)continue
      const bowl=Math.max(0,1-d2)
      relief+=r*(.135*Math.exp(-((d2-.85)**2)*14)-.44*bowl)
      cavity+=bowl*.78
    }
    relief=Math.max(.66,Math.min(1.17,relief))
    positions.push(x*sx*relief,y*sy*relief,z*sz*relief)
    strata.push(vein,mass+.45*grain+.27*fine)
    shadows.push(Math.max(.24,Math.min(1.,.84+grain*.26+(relief-1)*.63-cavity)))
  }
  // Curvature-based ambient occlusion is evaluated once per vertex, never
  // per pixel. It also catches the shoulders of fresh fractures.
  const sums=new Float32Array(vertices.length),count=new Uint8Array(vertices.length)
  for(let i=0;i<faces.length;i++){
    const a=faces[i],b=faces[i%3===2?i-2:i+1]
    const [x,y,z]=vertices[a]
    sums[a]+=x*(positions[3*b]-positions[3*a])+y*(positions[3*b+1]-positions[3*a+1])+z*(positions[3*b+2]-positions[3*a+2])
    count[a]++
  }
  const geology=[]
  for(let i=0;i<count.length;i++){
    const shade=Math.min(.36,Math.max(0,sums[i]/count[i])*5)
    geology.push(strata[2*i],strata[2*i+1],Math.max(.13,shadows[i]-shade))
  }
  return {positions,geology,indices:faces}
}
export function rockLevel(r,d,eco=false,last=0){
  // Two different thresholds avoid flicker if the camera hovers on a boundary.
  const ratio=r/Math.max(.001,d)
  if(!eco&&ratio>(last===4?.22:.26))return 4
  if(!eco&&ratio>(last>=3?.082:.099))return 3
  return ratio>(eco?.09:last>=2?.031:.038)?2:1
}
