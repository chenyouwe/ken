// Serve just the built single-file game. The tuning page, seeded save,
// source files, touch traces and POST endpoints belong to serve.mjs only.
import {createServer} from 'node:http'
import {readFile,stat} from 'node:fs/promises'
import {networkInterfaces} from 'node:os'
import {gzipSync} from 'node:zlib'

const args=process.argv.slice(2),unlimited=args.includes('--unlimited')
const [address='127.0.0.1',port='4611']=args.filter(arg=>arg!=='--unlimited')
const privateIPs=Object.values(networkInterfaces()).flat().filter(x=>
  x.family==='IPv4'&&!x.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address)
).map(x=>x.address)
const host=address==='lan'?privateIPs[0]:address
if(host!=='127.0.0.1'&&!privateIPs.includes(host)){
  console.error('请指定这台电脑连接手机所在 Wi-Fi 的 IPv4 地址。')
  process.exit(1)
}
const source=new URL('../index.html',import.meta.url)
const pack=page=>({page,gzip:gzipSync(page)})
// A refresh picks up a new build without interrupting a running flight.
let cache
async function versions(){
  const {mtimeMs,size}=await stat(source)
  if(cache?.mtimeMs===mtimeMs&&cache.normal.page.length===size)return cache
  const page=await readFile(source)
  if(!page.toString('utf8',Math.max(0,page.length-128)).includes('</html>')){
    if(cache)return cache
    throw Error('请先运行 npm run build')
  }
  const normal=pack(page)
  const game=unlimited?pack(Buffer.from(page.toString('utf8').replace('<html lang="zh-CN">','<html lang="zh-CN" data-unlimited>'))):normal
  return cache={normal,game,mtimeMs}
}
await versions()
const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  if(req.url!=='/'&&req.url!=='/index.html'&&!(unlimited&&['/sea','/coast'].includes(req.url))){res.statusCode=404;return res.end()}
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'});return res.end()}
  const gzip=/(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers['accept-encoding']??'')
  try{await versions()}catch{/* Serve the last complete build during a rebuild. */}
  const version=req.url==='/index.html'?cache.normal:cache.game
  const body=gzip?version.gzip:version.page
  res.setHeader('Content-Type','text/html; charset=utf-8')
  res.setHeader('Vary','Accept-Encoding')
  if(gzip)res.setHeader('Content-Encoding','gzip')
  res.setHeader('Content-Length',body.length)
  res.end(req.method==='HEAD'?undefined:body)
})
server.on('error',e=>{console.error(e.message);process.exitCode=1})
server.listen(Number(port),host,()=>{
  const target=server.address().port
  console.log('http://'+host+':'+target+'/')
  if(unlimited)console.log('∞ 无限资源测试 · /sea 海上开局 · /coast 海岸开局 · /index.html 普通版，各自保存进度。')
  if(host==='127.0.0.1')console.log('当前仅本机可访问。在可信网络中使用 npm run mobile -- lan 开放给同一局域网。')
  else console.log('手机和电脑请连接同一网络。游戏进度留在手机浏览器，按 Ctrl+C 停止分享。')
  if(privateIPs.length>1)console.log('如需指定其他网卡，请使用 npm run mobile -- <IP>，可选地址有 '+privateIPs.join('、'))
})
