// Optional browser benchmark. Run with no argument for the current build,
// or pass a trusted earlier commit (e.g. a870988) for a paired comparison.
// No HTTP service, browser profile or existing save is used.
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {readFile} from 'node:fs/promises'
import {createColony,storageKey} from '../game/colony.js'

const require=createRequire(import.meta.url)
let chromium
try{({chromium}=require('playwright-core'))}catch{
  throw new Error('This optional benchmark needs playwright-core on the Node search path and a Chrome installation.')
}
const slowdown=Number(process.env.RENDER_CPU_RATE??1)
if(!Number.isFinite(slowdown)||slowdown<1||slowdown>20)throw new Error('RENDER_CPU_RATE must be between 1 and 20')
const versions=new Map(),commit=process.argv[2]
if(commit){
  if(!/^[a-f0-9]{7,40}$/i.test(commit))throw new Error('Supply a commit hash, such as a870988.')
  versions.set(commit,execFileSync('git',['show',commit+':preview/index.html'],{encoding:'utf8',maxBuffer:16*1024*1024}))
}
versions.set('current',await readFile(new URL('../index.html',import.meta.url),'utf8'))

function save(){
  const colony=createColony(null,Date.now(),75),s=colony.state
  const city=colony.found('city',[0,0,1])
  s.gold=5e6;s.power=3e5
  const port=colony.found('port',[.7,0,.71414])
  for(const [kind,x,y,level=1] of [[1,0,0,2],[0,4,0,2],[8,-4,0],[2,0,4],[3,0,-4],[9,4,4],[5,-4,-4],[4,0,0,2],[6,-4,0]]){
    s.buildings.push({id:s.serial++,kind,level,base:(kind===4||kind===6?port:city).id,x,y,rank:0})
  }
  s.ships.push({kind:0,base:port.id})
  Object.assign(s,{view:'above',launchGrant:true,won:true,charted:4,peak:15,ores:{belt:12,frost:5}})
  s.voyages.any=1;s.front.chapter=5;s.front.modules={shield:3,gun:2,hull:2,engine:2}
  for(const b of s.bases)delete b.at
  return s
}
// The rAF sampler records only frames that actually submitted a draw.
function instrument([key,data]){
  localStorage.setItem(key,JSON.stringify(data))
  const gl=WebGL2RenderingContext.prototype
  let calls=0,triangles=0,last=0
  for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const draw=gl[name]
    gl[name]=function(...args){
      calls++
      if(args[0]===this.TRIANGLES)triangles+=(name.includes('Elements')?args[1]:args[2])*(name.includes('Instanced')?args.at(-1):1)/3
      return draw.apply(this,args)
    }
  }
  window.samples=[]
  requestAnimationFrame(function sample(t){
    if(calls){
      window.samples.push([calls,Math.round(triangles),t-last])
      calls=triangles=0;last=t
    }
    requestAnimationFrame(sample)
  })
}
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})
const rows=[]
const errors=[]
const modes=['above','chase','cockpit','turn','ecoTurn']
async function run(version,html,seed){
  // Change only the flight seed, in memory. Fail visibly if the build
  // format changes instead of silently comparing random asteroid fields.
  const body=html.replaceAll('seed:1+Math.floor(Math.random()*2e9),power:','seed:'+seed+',power:')
  if(body===html)throw new Error('Unknown flight seed expression in '+version)
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'zh-CN'})
  page.on('pageerror',e=>errors.push(e))
  page.on('console',m=>{if(m.type()==='error')errors.push(new Error(m.text().slice(0,500)))})
  const url='https://flight.invalid/'
  await page.route('**/*',route=>route.request().url()===url?route.fulfill({body,contentType:'text/html; charset=utf-8'}):route.abort())
  await page.addInitScript(instrument,[storageKey,save()])
  if(slowdown>1){
    const cdp=await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:slowdown})
  }
  await page.goto(url)
  if(!rows.length)console.log('Chrome',browser.version(),'CPU slowdown',slowdown,await page.evaluate(()=>{
    const gl=document.querySelector('canvas').getContext('webgl2')
    const ext=gl?.getExtension('WEBGL_debug_renderer_info')
    return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'GPU unavailable'
  }))
  await page.click('#enter')
  await page.click('#dispatch')
  await page.click('[data-do="go:sail"]')
  const buttons=page.locator('#details button')
  await buttons.filter({hasText:'碎星带'}).first().click()
  if(await page.locator('[data-contract=survey]').count())await page.click('[data-contract=survey]')
  await buttons.filter({hasText:'出航'}).first().click()
  const chase=!!await page.locator('#headingAid').count()
  for(const view of modes){
    if(!chase&&['chase','turn','ecoTurn'].includes(view))continue
    if(view==='chase'||view==='cockpit'){
      if(view==='chase'||!chase)await page.setViewportSize({width:844,height:390})
      await page.click('#swap')
    }
    if(view==='turn'){
      await page.click('#swap');await page.click('#swap')
      await page.keyboard.press('w');await page.keyboard.press('w')
      await page.keyboard.down('d')
    }
    if(view==='ecoTurn'){
      await page.keyboard.up('d')
      await page.click('#settings');await page.click('[data-quality=eco]');await page.click('#dismiss')
      await page.keyboard.press('w');await page.keyboard.press('w')
      await page.keyboard.down('d')
    }
    await page.waitForTimeout(1150)
    await page.evaluate(()=>{window.samples.length=0})
    await page.waitForTimeout(2250)
    const frames=await page.evaluate(()=>window.samples)
    if(errors.length)throw errors[0]
    if(!frames.length)throw new Error('No WebGL2 frames recorded')
    const q=(k,p=.5)=>frames.map(f=>f[k]).sort((a,b)=>a-b)[Math.floor(frames.length*p)]
    const fps=+(frames.length*1000/frames.reduce((sum,f)=>sum+f[2],0)).toFixed(1)
    const speed=await page.locator('.flightTitle span').first().textContent({timeout:1500}).catch(()=>'')
    if(['turn','ecoTurn'].includes(view)&&!(parseFloat(speed)>0))throw new Error('No movement in '+view)
    rows.push({version,view,seed,frames:frames.length,fps,calls:q(0),triangles:q(1),p95ms:+q(2,.95).toFixed(1),maxms:+Math.max(...frames.map(f=>f[2])).toFixed(1),speed:parseFloat(speed)})
  }
  await page.close()
}
try{
  for(const seed of [4710737,18382012,85487131]){
    for(const [version,html] of versions)await run(version,html,seed)
  }
  console.table(rows)
  for(const version of versions.keys())for(const view of modes){
    const results=rows.filter(r=>r.version===version&&r.view===view)
    if(!results.length)continue
    const mean=k=>+(results.reduce((total,r)=>total+r[k],0)/results.length).toFixed(2)
    console.log(version,view,{fps:mean('fps'),calls:mean('calls'),triangles:mean('triangles'),p95ms:mean('p95ms')})
  }
}finally{await browser.close()}
