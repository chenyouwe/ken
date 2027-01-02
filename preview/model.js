import * as G from './render/index.js'
import {corvette} from './craft.js'
import {createInspection} from './inspection.js'

let renderer
try{
 renderer=G.createDevice(document.querySelector('canvas'))
}catch(error){
 document.getElementById('unsupported').hidden=false
 throw error
}
function resize(){
 renderer.resize(innerWidth,innerHeight,Math.min(devicePixelRatio,2,Math.sqrt(2200000/(innerWidth*innerHeight))))
}
resize()
addEventListener('resize',resize)
createInspection(renderer,corvette()).show()
