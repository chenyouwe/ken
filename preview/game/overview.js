// The planet as seen from afar. Measured against its cities it is five times
// smaller in the full view than at street level: silhouettes swell as the
// lens backs away. Only the drawing changes. Building, plots, battles and
// saves keep the true size. Nothing here draws.
import {TOWN,angle} from './terrain.js'
export const NEARBY=.3,SHRINK=5,MOST=6,CROWD=2.2
// bases: [{at, edge}]. Returns a factor and a place for each. Settlements
// from older saves can stand very close, so those drift apart a little.
export function overview(bases,dist,home){
  const plain=bases.map(b=>({swell:1,at:b.at}))
  if(dist<=NEARBY)return plain
  const k=Math.log(dist/NEARBY)/Math.log(Math.max(1.2,home/NEARBY)),full=bases.map((b,i)=>{
    let most=SHRINK
    bases.forEach((o,j)=>{if(j!==i)most=Math.min(most,angle(b.at,o.at)/((b.edge+o.edge)*TOWN)*.97)})
    return Math.max(CROWD,most)
  })
  const out=full.map((f,i)=>({swell:Math.min(f*MOST/SHRINK,f**k),at:bases[i].at}))
  for(let n=0;n<10;n++){
    let moved=false
    for(let i=0;i<out.length;i++)for(let j=0;j<i;j++){
      const a=out[i],b=out[j],want=(bases[i].edge*a.swell+bases[j].edge*b.swell)*TOWN,gap=angle(a.at,b.at)
      if(gap>=want-1e-4)continue
      moved=true;const push=(want-gap)*.5
      a.at=away(a.at,b.at,push);b.at=away(b.at,a.at,push)
    }
    if(!moved)break
  }
  return out
}
function away(a,b,by){
  const d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2],v=[a[0]*d-b[0],a[1]*d-b[1],a[2]*d-b[2]],l=Math.hypot(...v)||1,c=Math.cos(by),s=Math.sin(by)/l
  return [a[0]*c+v[0]*s,a[1]*c+v[1]*s,a[2]*c+v[2]*s]
}
// Lights of a city from orbit, by level: how wide, and how bright.
export const lights=(level,dist)=>({wide:2+.2*level,power:(.14+.07*level)*Math.max(0,Math.min(1,(dist-.6)/.9))})
