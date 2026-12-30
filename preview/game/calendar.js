// One game day is ten real minutes. The calendar runs while the player is away.
export const DAY=600000
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
export const today=(epoch,time)=>epoch==null?0:Math.floor((time-epoch)/DAY)
// 0 is first light. Dawn and dusk last a minute each, the night two.
export const hour=(epoch,time)=>epoch==null?.4:((time-epoch)/DAY%1+1)%1
export function date(day,at=null){
  const name=at===null?'':at<.1?'清晨':at<.7?'白天':at<.8?'傍晚':'夜晚'
  return Math.floor(day/360)+1+' 年 '+(Math.floor(day/30)%12+1)+' 月 '+(day%30+1)+' 日'+(name&&'　'+name)
}
export function sky(at){
  const night=at<.1?1-smooth(at/.1):at<.7?0:smooth((at-.7)/.1)
  const glow=at<.18?smooth(at/.05)*(1-smooth((at-.07)/.11)):smooth((at-.6)/.12)*(1-smooth((at-.74)/.08))
  return {night,glow}
}
