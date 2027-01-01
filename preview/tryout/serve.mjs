// Serves the game to a phone on the same network, with sliders for feel.
// Usage: npm run tryout -- [address] [port]. Sent values land in tryout/feel.json.
import {createServer} from 'node:http'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {campaignAssets,hullAssets} from '../entry/assets.mjs'
const root=new URL('../',import.meta.url),read=p=>readFile(new URL(p,root),'utf8')
const [host='127.0.0.1',port='4610']=process.argv.slice(2)
async function page(){
  const {outputFiles}=await build({entryPoints:[fileURLToPath(new URL('tryout/entry.js',root))],bundle:true,minify:true,write:false})
  return await read('shell.html')+await campaignAssets()+await hullAssets()+await read('entry/menu.html')+await read('inspection.html')+'<script>\n/*\n'+await read('BABYLON-LICENSE.txt')+'*/\n'+outputFiles[0].text+'</script></html>'
}
await page()
createServer(async(q,r)=>{
  try{
    if(q.method==='GET'&&q.url==='/'){r.setHeader('content-type','text/html;charset=utf-8');r.setHeader('cache-control','no-store');return r.end(await page())}
    if(q.method==='POST'&&q.url==='/feel'){
      let body='';for await(const part of q){body+=part;if(body.length>2000){r.statusCode=413;return r.end()}}
      const sent=Object.entries(JSON.parse(body)).filter(([k,v])=>/^[a-z]{1,10}$/.test(k)&&Number.isFinite(v))
      await writeFile(new URL('tryout/feel.json',root),JSON.stringify(Object.fromEntries(sent),null,1)+'\n')
      console.log('feel',JSON.stringify(Object.fromEntries(sent)));return r.end('ok')
    }
    if(q.method==='POST'&&q.url==='/touches'){
      let body='';for await(const part of q){body+=part;if(body.length>4000){r.statusCode=413;return r.end()}}
      for(const t of JSON.parse(body).slice(0,12))console.log('touch',JSON.stringify(t).slice(0,240))
      return r.end('ok')
    }
    r.statusCode=404;r.end()
  }catch(e){console.error(e.message);r.statusCode=500;r.end()}
}).listen(+port,host,()=>console.log('http://'+host+':'+port+'/'))
