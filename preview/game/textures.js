import * as T from 'three'

// One decoded image and one GPU copy per embedded atlas. Model-only pages
// have no campaign images and keep their procedural shader variants.
const maps=new Map()
export function imageTexture(id){
  if(maps.has(id))return maps.get(id)
  const image=document.getElementById(id),tex=new T.Texture(image)
  if(image){
    if(image.complete&&image.naturalWidth)tex.needsUpdate=true
    else image.addEventListener('load',()=>{tex.needsUpdate=true},{once:true})
    image.loading='eager'
  }
  maps.set(id,tex)
  return tex
}
export function meadowTexture(){
  const atlas=imageTexture('meadowMap')
  atlas.wrapS=atlas.wrapT=T.MirroredRepeatWrapping
  return atlas
}
