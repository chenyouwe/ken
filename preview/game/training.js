import {staffShip,officer,ability} from './officers.js'
import {tactics} from './tactics.js'
import {shipKit} from './refit.js'
import {createVoyage} from './voyage.js'
import {ace} from './rivals.js'
import {portrait} from './personnel.js'

// Fixed courses allow a pilot to repeat the same run with a different
// tactical officer. No part of this module reads or writes a colony.
export function trainingVoyage(id='luo',duel=false){
  const guest=officer(Object.hasOwn(tactics,id)?id:'luo')
  const hull=shipKit({level:13,modules:duel?{shield:4,gun:2,hull:1}:{shield:3}})
  const kit=staffShip(hull,guest.id,key=>guest.stat===key?guest.base:0)
  const v=createVoyage({seed:6183,power:18,kit,calm:!duel,contract:duel?null:'relay',
    duel:duel?[ace('白隼号',.85,{hull:'cruiser',size:1.1,skill:.32})]:null})
  v.view='chase';v.depth=1
  return v
}
export function trainingRoom({dialog,homeward,restart},v,best){
  const won=v.cleared&&!v.over,done=won||v.over
  const title=v.over?'训练舰损毁':won?'模拟拦截成功':'试飞机库'
  const score=done?v.time.toFixed(1)+' 秒　·　剩余船体 '+Math.ceil(v.ship.hull)+'%':
    best?'三环最佳　'+best.toFixed(1)+' 秒':'实战演练　·　逐光号'
  const tip=won?'可以更换战术指挥官，尝试更快击破敌舰。':'保持白隼号在准星圈内，破盾后发射导弹。躲不开齐射时，可以点指挥官头像。'
  const heading='<div class="course"><div><b>'+score+'</b><p>'+tip+'</p></div>'
  let chosen=v.order.id
  const list=['luo','karim','qi'].map(id=>{
    const o=officer(id)
    return '<button data-guest="'+id+'">'+portrait(o)+'<b>'+o.name+'</b><small>'+tactics[id].name+'</small></button>'
  }).join('')
  dialog(title,[['结束试飞',homeward]],heading+
    '<div class="guests">'+list+'</div><div id="specialty"></div>'+
    '<div class="trainingActions"><button id="runCourse">重飞三环</button><button id="runDuel">'+(v.duel?'再战白隼号':'开始模拟空战')+'</button></div>'+
    '<small>一星指挥官仅在训练中借用。试飞不消耗能源，收获不写入存档。</small></div>')
  const root=document.querySelector('#details .course')
  function select(id){
    chosen=id
    for(const b of root.querySelectorAll('[data-guest]'))b.setAttribute('aria-pressed',String(b.dataset.guest===id))
    root.querySelector('#specialty').innerHTML='<b>'+ability(officer(id))+'</b><br>'+tactics[id].detail
  }
  select(chosen)
  root.onclick=e=>{
    const button=e.target.closest('button')
    if(button?.dataset.guest)select(button.dataset.guest)
    if(button?.id==='runCourse'||button?.id==='runDuel')restart(chosen,button.id==='runDuel')
  }
}
