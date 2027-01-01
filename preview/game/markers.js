// The camera gives us projected base centres. Reserve a full touch target
// for each label, trying both sides before grouping close neighbours.
// No DOM measurements in the camera loop. Keep these dimensions in sync
// with .campaign .marker button.
const width=96,height=36,gap=4
export function packMarkers(points,w,h){
  const wide=w>h
  const right=wide?w-Math.min(428,w*.49):w-10
  const groups=[]
  for(const p of points){
    const y=Math.round(Math.max(wide?76:137,Math.min(h-(wide?63:203),p.y-height/2)))
    const min=y<(wide?174:207)?(wide?155:132):10
    const max=(!wide&&y<300?right-52:right)-width
    const x=Math.round(p.x)
    // Close to the rim, pull the label in towards the planet.
    const choices=x>(right+min)/2?[x-width+10,x-10]:[x-10,x-width+10]
    let near=null,d=Infinity
    for(const start of choices){
      const left=Math.max(min,Math.min(max,Math.round(start)))
      const found=groups.find(q=>Math.abs(q.x-left)<width+gap&&Math.abs(q.y-y)<height+gap)
      if(!found){
        groups.push({x:left,y,members:[p]})
        near=null
        break
      }
      const distance=Math.hypot(found.x+width/2-x,found.y-y)
      if(distance<d){near=found;d=distance}
    }
    if(near)near.members.push(p)
  }
  return groups
}
