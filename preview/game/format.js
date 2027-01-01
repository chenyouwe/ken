// Shared wording for amounts.
export const balance=v=>v===Infinity?'∞':v
export const amount=v=>{
  if(v===Infinity)return '∞'
  const n=Math.floor(Math.abs(v)),sign=v<0?'−':''
  const short=(x,unit)=>sign+(x>=100?Math.floor(x):Math.floor(x*10)/10)+unit
  return n>=1e8?short(n/1e8,'亿'):n>=1e4?short(n/1e4,'万'):sign+n
}
