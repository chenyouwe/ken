import {readFile} from 'node:fs/promises'

// Keep the playable build self-contained for sharing via a single HTML file.
// The tryout server embeds exactly the same textures and styles.
const file=name=>new URL(name,import.meta.url)
export async function campaignAssets(){
  const styles=await Promise.all(['menu','hud','officers','flight','finish'].map(name=>readFile(file(name+'.css'),'utf8')))
  const url=async name=>'data:image/webp;base64,'+(await readFile(file('../assets/'+name+'.webp'))).toString('base64')
  const [atlas,sky,planet,rock,meadow]=await Promise.all(['officers','nebula','planet','rock','meadow'].map(url))
  return '<style>'+styles.join('\n')+'\n.portrait::before{background-image:url('+atlas+')}</style>'+
    '<img id="meadowMap" alt="" hidden loading="lazy" src="'+meadow+'">'+
    '<img id="deepSky" alt="" hidden src="'+sky+'">'+
    '<img id="rockMap" alt="" hidden loading="lazy" src="'+rock+'">'+
    '<img id="farWorld" alt="" hidden loading="lazy" src="'+planet+'">'
}
