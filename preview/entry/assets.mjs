import {readFile} from 'node:fs/promises'

// Keep the playable build self-contained for sharing via a single HTML file.
// The tryout server embeds exactly the same textures and styles.
const file=name=>new URL(name,import.meta.url)
const url=async name=>'data:image/webp;base64,'+(await readFile(file('../assets/'+name+'.webp'))).toString('base64')
export async function hullAssets(){
  return '<img id="alloyMap" alt="" hidden src="'+await url('alloy')+'">'
}
export async function campaignAssets(){
  const styles=await Promise.all(['menu','hud','officers','flight','finish','atlas'].map(name=>readFile(file(name+'.css'),'utf8')))
  const [atlas,sky,planet,rock,meadow,veil,cinder,scutes]=await Promise.all(['officers','nebula','planet','rock','meadow','veil','cinder','scutes'].map(url))
  return '<style>'+styles.join('\n').replaceAll('\r\n','\n')+'\n.portrait::before{background-image:url('+atlas+')}</style>'+
    '<img id="veilMap" alt="" hidden loading="lazy" src="'+veil+'">'+
    '<img id="cinderMap" alt="" hidden loading="lazy" src="'+cinder+'">'+
    '<img id="meadowMap" alt="" hidden loading="lazy" src="'+meadow+'">'+
    '<img id="deepSky" alt="" hidden src="'+sky+'">'+
    '<img id="scaleMap" alt="" hidden loading="lazy" src="'+scutes+'">'+
    '<img id="rockMap" alt="" hidden loading="lazy" src="'+rock+'">'+
    '<img id="farWorld" alt="" hidden loading="lazy" src="'+planet+'">'
}
