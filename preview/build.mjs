import { build } from 'esbuild'
import {campaignAssets,hullAssets} from './entry/assets.mjs'
import { readFile, writeFile } from 'node:fs/promises'

const read=async path=>(await readFile(path,'utf8')).replaceAll('\r\n','\n')
const license=await read('BABYLON-LICENSE.txt')
const inspector=await read('inspection.html')

async function bundle(entry,html,output){
 const {outputFiles}=await build({entryPoints:[entry],bundle:true,minify:!process.env.DEBUG_BUILD,target:"es2022",supported:{'template-literal':false},write:false})
 await writeFile(output,html+await hullAssets()+inspector+'<script>\n/*\n'+license+'*/\n'+outputFiles[0].text+'</script></html>\n')
}

await bundle('model.js',`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>逐光号 · 自由检视</title>
<canvas aria-label="逐光号三维模型"></canvas>
<p id="unsupported" hidden>请在支持 WebGL 的浏览器中打开此文件并开启硬件加速。</p>`,'model.html')
const shell=await read('shell.html')
const menu=await read('entry/menu.html')
const assets=await campaignAssets()
await bundle('entry/app.js',shell,'panel.html')
await bundle('entry/app.js',shell+assets+menu,'index.html')
