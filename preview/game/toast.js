// A faint note that fades in when a task or goal is finished, and leaves by
// itself. Tapping it opens the matching page. Notes wait their turn, and wait
// while something else needs the screen.
export function createToast({host,icon,free,open,time=3400}){
  const el=document.createElement('button'),waiting=[]
  let timer=0
  el.id='toast';el.hidden=true;el.setAttribute('aria-live','polite');host.append(el)
  function leave(){clearTimeout(timer);timer=0;el.hidden=true}
  function next(){
    if(timer||!waiting.length||!free())return
    const n=waiting.shift()
    el.innerHTML=icon+'<small></small><b></b><i></i>'
    el.querySelector('small').textContent=n.label;el.querySelector('b').textContent=n.name;el.querySelector('i').textContent=n.note
    el.classList.toggle('ready',!!n.ready);el.hidden=false
    el.onclick=()=>{leave();open(n.tab)}
    timer=setTimeout(leave,time)
  }
  return {
    push(n){waiting.push(n);next()},
    // Called often. It also takes a note away when a dialog or flight begins.
    pulse(){if(timer&&!free())leave();next()},
    // The page itself already shows what these notes would say.
    clear(tab){for(let i=waiting.length;i--;)if(waiting[i].tab===tab)waiting.splice(i,1)}}
}
