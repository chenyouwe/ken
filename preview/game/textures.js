import * as G from '../render/index.js'

// One decoded image and one GPU copy per embedded atlas. Model-only pages
// have no campaign images and keep their procedural shader variants.
const maps=new Map()
export function imageTexture(id){
  if(maps.has(id))return maps.get(id)
  const tex=G.picture(id)
  maps.set(id,tex)
  return tex
}
export function meadowTexture(){
  const atlas=imageTexture('meadowMap')
  atlas.wrapU=atlas.wrapV=G.mirror
  return atlas
}
