import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'

const read=path=>readFile(path,'utf8')
const license=await read('THREE-LICENSE.txt')
const inspector=await read('inspection.html')

async function bundle(entry,html,output){
 const {outputFiles}=await build({entryPoints:[entry],bundle:true,minify:true,write:false})
 await writeFile(output,html+inspector+'<script>\n/*\n'+license+'*/\n'+outputFiles[0].text+'</script></html>\n')
}

await bundle('model.js',`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>逐光号 · 自由检视</title>
<canvas aria-label="逐光号三维模型"></canvas>
<p id="unsupported" hidden>请在支持 WebGL 的浏览器中打开此文件并开启硬件加速。</p>`,'model.html')
const shell=await read('shell.html')
const menu=await read('entry/menu.html')
const styles=await read('entry/menu.css')+await read('entry/hud.css')
await bundle('entry/app.js',shell,'panel.html')
await bundle('entry/app.js',shell+'<style>'+styles+'</style>'+menu,'index.html')
