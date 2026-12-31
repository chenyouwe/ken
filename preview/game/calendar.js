// One game day is ten real minutes. The calendar runs while the player is away.
export const DAY=600000
export const today=(epoch,time)=>epoch==null?0:Math.floor((time-epoch)/DAY)
// How much of the current day has passed. Only food uses it: it is always daytime.
export const hour=(epoch,time)=>epoch==null?0:((time-epoch)/DAY%1+1)%1
export const date=day=>Math.floor(day/360)+1+' 年 '+(Math.floor(day/30)%12+1)+' 月 '+(day%30+1)+' 日'
