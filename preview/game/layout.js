// EDGE is the radius of a new base. Cities reach farther as they rise, so
// every function here takes the edge it should respect.
// Building plots inside a base. One cell is one block unit and every
// building covers 3 x 3 cells with a one-cell gap, so a road always fits.
export const EDGE=9.9
// The orbital silhouette and street-level model share their tower positions.
const towers=[[-.92,.88,1.25,.62],[.9,.92,.95,.7],[-.95,-.86,.72,.66],[.92,-.84,.86,.6],[0,.12,1.5,.72],[.02,1.12,.8,.5],[-1.05,.05,.55,.44],[1.08,.06,.62,.46]]
export const housing=level=>towers.slice(0,Math.floor(4+level*1.4))
const key=(x,y)=>x+','+y
export const fits=(buildings,x,y,edge=EDGE)=>Math.hypot(Math.abs(x)+1.5,Math.abs(y)+1.5)<=edge&&
  buildings.every(b=>Math.abs(b.x-x)>=4||Math.abs(b.y-y)>=4)
// Snap a tap to the closest free plot, or return null if nothing fits nearby.
export function snap(buildings,x,y,reach=2.6,edge=EDGE){
  let best=null,near=reach
  for(let i=Math.floor(x-reach);i<=x+reach+1;i++)for(let j=Math.floor(y-reach);j<=y+reach+1;j++){
    // Lining up with a neighbour wins over the nearest cell.
    const far=Math.hypot(i-x,j-y),d=far-(buildings.some(b=>b.x===i&&Math.abs(b.y-j)===4||b.y===j&&Math.abs(b.x-i)===4)?1:0)
    if(far<reach&&d<near&&fits(buildings,i,j,edge)){near=d;best={x:i,y:j}}
  }
  return best
}
export const hash=(x,y,k=0)=>{const v=Math.sin(x*127.1+y*311.7+k*74.7)*43758.5453;return v-Math.floor(v)}
// Roads grow outwards from the first building, joining each new front door
// (and each railway gate) to the closest existing street.
export function streets(buildings,gates=[],edge=EDGE){
  const solid=new Set(),used=new Set(),edges=[]
  for(const b of buildings)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)solid.add(key(b.x+i,b.y+j))
  const doors=[...buildings.map(b=>[b.x,b.y-2]),...gates]
  doors.forEach(([x,y],n)=>{
    if(!n){used.add(key(x,y));return}
    const from=new Map([[key(x,y),null]]),queue=[[x,y]]
    while(queue.length){
      const [a,b]=queue.shift()
      if(used.has(key(a,b))){
        for(let at=[a,b];at;){const last=from.get(key(...at));used.add(key(...at));if(last)edges.push([...at,...last]);at=last}
        break
      }
      for(const [i,j] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const k=key(a+i,b+j)
        if(from.has(k)||solid.has(k)||Math.hypot(a+i,b+j)>edge+1)continue
        from.set(k,[a,b]);queue.push([a+i,b+j])
      }
    }
  })
  return {edges,cells:used,solid}
}
// Small unowned houses that follow the streets. They never block a plot.
// rise lifts every roof, for a city that has outgrown its first blocks.
export function houses(buildings,{edges,cells,solid},edge=EDGE,rise=0){
  const out=[]
  if(!edges.length)return out
  const far=Math.floor(edge)
  for(let x=-far;x<=far;x++)for(let y=-far;y<=far;y++){
    if(Math.hypot(x,y)>edge-.8||cells.has(key(x,y))||solid.has(key(x,y)))continue
    if(![[1,0],[-1,0],[0,1],[0,-1]].some(([i,j])=>cells.has(key(x+i,y+j)))||hash(x,y)>.42)continue
    out.push({x,y,seed:Math.floor(hash(x,y,1)*999),w:.42+hash(x,y,2)*.26,h:.35+hash(x,y,3)**2*.9+Math.min(.6,buildings.length*.05)+rise*(.25+hash(x,y,4))})
  }
  return out
}
