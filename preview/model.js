import {WebGLRenderer} from 'three'
import {corvette} from './craft.js'
import {createInspection} from './inspection.js'

let renderer
try{
 renderer=new WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true,alpha:true})
}catch(error){
 document.getElementById('unsupported').hidden=false
 throw error
}
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(2200000/(innerWidth*innerHeight))))
 renderer.setSize(innerWidth,innerHeight)
}
resize()
addEventListener('resize',resize)
createInspection(renderer,corvette()).show()
