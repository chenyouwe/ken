// Estimate sustained load only during continuous rendering. Ignore long
// pauses (tab switches, compiling a shader, opening a sheet). Decrease fast,
// recover slowly and in small steps to avoid resizing every few frames.
export const qualities={auto:'自适应',fine:'精细',eco:'省电'}
export function frameBudget(){
  let grade='auto',scale=1,total=0,frames=0,good=0
  const restart=()=>{total=frames=good=0}
  function sample(ms){
    if(grade!=='auto'||ms<=0||ms>=130){restart();return false}
    total+=ms;frames++
    if(total<1200)return false
    const mean=total/frames,previous=scale
    total=frames=0
    if(mean>22.5){scale=Math.max(.6,scale-(mean>32?.16:.1));good=0}
    else if(mean<18.5){
      if(++good>=5){scale=Math.min(1,scale+.06);good=0}
    }else good=0
    return previous!==scale
  }
  return {
    select(name){grade=Object.hasOwn(qualities,name)?name:'auto';scale=1;restart()},
    sample,restart,
    get grade(){return grade},
    get scale(){return scale},
    ratio(w,h,dpr){
      const pixels=grade==='eco'?540000:grade==='fine'?2200000:1360000
      const max=grade==='eco'?1:grade==='fine'?2.5:2
      return Math.min(dpr,max,Math.sqrt(pixels/Math.max(1,w*h)))*scale
    }
  }
}

// Count submitted scene frames, not every animation callback. Keep only the
// last 180 intervals. Sort and allocate a copy only when settings are opened.
export function frameMeter(){
  const spans=new Float32Array(180),calls=new Uint16Array(180),faces=new Uint32Array(180)
  let previous=null,index=0,count=0
  const pause=()=>{previous=null}
  const reset=()=>{pause();index=count=0}
  function frame(now,render){
    if(previous!==null&&now>previous){
      spans[index]=now-previous
      calls[index]=render.calls
      faces[index]=render.triangles
      index=(index+1)%spans.length
      count=Math.min(count+1,spans.length)
    }
    previous=now
  }
  function read(){
    if(!count)return null
    const sorted=spans.slice(0,count).sort()
    const mean=a=>a.subarray(0,count).reduce((s,n)=>s+n,0)/count
    return {count,fps:Math.round(1000/mean(spans)),p95:Math.round(sorted[Math.ceil(count*.95)-1]),
      calls:Math.round(mean(calls)),triangles:Math.round(mean(faces))}
  }
  return {pause,reset,frame,read,get live(){return previous!==null}}
}
