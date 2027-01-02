// Optional end-to-end checks against the actual single-file builds.
// Use throwaway profiles and loopback ports. Never use a player's saves.
import {spawn} from 'node:child_process'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {storageKey} from '../game/colony.js'
import {beasts} from '../game/sectors.js'

const require=createRequire(import.meta.url)
const {chromium}=require('playwright-core')
const cwd=fileURLToPath(new URL('../',import.meta.url))
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})
const play=storageKey+'.playtest',errors=[]
async function withServer(unlimited,check){
  const args=['tryout/mobile.mjs',...(unlimited?['--unlimited']:[]),'127.0.0.1','0']
  const server=spawn(process.execPath,args,{cwd,windowsHide:true,stdio:['ignore','pipe','inherit']})
  const exit=once(server,'exit')
  try{
    const origin=await new Promise((resolve,reject)=>{
      let buffer=''
      server.stdout.on('data',chunk=>{
        buffer+=chunk
        const match=buffer.match(/http:\/\/127\.0\.0\.1:\d+\//)
        if(match)resolve(match[0])
      })
      exit.then(()=>reject(Error('Test server exited before opening a port')),reject)
    })
    await check(origin)
  }finally{
    if(server.exitCode===null)server.kill()
    await exit
  }
}
async function session(url){
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'zh-CN'})
  page.setDefaultTimeout(12000)
  page.on('pageerror',error=>errors.push(error.stack?.slice(0,380)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-360))})
  const go=async path=>{
    const response=await page.goto(url+path)
    assert.equal(response.status(),200)
    await page.waitForSelector('#launch:not(.preparing)')
  }
  const save=key=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  const tap=s=>page.locator(s).first().tap()
  const size=(width,height)=>page.setViewportSize({width,height})
  const onscreen=async s=>{
    const b=await page.locator(s).first().boundingBox(),v=page.viewportSize()
    assert.ok(b&&b.x>=-1&&b.y>=-1&&b.x+b.width<=v.width+1&&b.y+b.height<=v.height+1,s+' '+JSON.stringify(b))
  }
  return {page,go,save,tap,size,onscreen}
}
async function checkTestServer(url){
  const {page,go,save,tap,size,onscreen}=await session(url)
  try{
    await go('index.html')
    assert.equal(await page.locator('#wildlife').isVisible(),false)
    await tap('#enter')
    for(const s of ['.primary','.extra','.extra:last-of-type'])await onscreen('article '+s)
    await tap('article .primary')
    await tap('.landingChoice button')
    const original=await save(storageKey)
    assert.equal(original.bases[0].zone,'land')
    assert.ok(Number.isFinite(original.gold))
    await go('')
    await tap('#wildlife')
    const names=new Set()
    for(let i=0;i<Object.keys(beasts).length;i++){
      names.add(await page.locator('#speciesName').innerText())
      await tap('[data-step="1"]')
    }
    assert.equal(names.size,Object.keys(beasts).length)
    await tap('.atlasExit')
    await tap('#enter')
    assert.match(await page.locator('#resources').innerText(),/∞/)
    await tap('#dispatch')
    await tap('[data-do="go:bases"]')
    await tap('#details button:has-text("曙光城")')
    await tap('button[data-offer]:has-text("聚光电站")')
    const root=await save(play)
    assert.equal(root.buildings.length,1)
    assert.equal(root.bases[0].zone,'land')
    assert.deepEqual((await save(storageKey)).buildings,[])
    console.log('Normal, unlimited and 3D gallery passed')
    const originals={}
    for(const [zone,width,height] of [['sea',320,568],['coast',568,320]]){
      const key=play+'.'+zone
      await size(width,height)
      await go(zone)
      assert.equal(await save(key),null)
      await tap('#enter')
      await page.waitForSelector('.landingChoice button')
      await onscreen('.landingChoice .bill')
      await onscreen('article .aside')
      await tap('article .aside')
      await tap('#details button:has-text("寻找'+(zone==='sea'?'海上':'海岸')+'")')
      await tap('.landingChoice button')
      const s=await save(key)
      assert.equal(s.bases.length,1)
      assert.equal(s.bases[0].zone,zone)
      assert.equal(s.buildings.length,0)
      assert.equal(s.gold,undefined)
      await tap('button[data-offer]:has-text("'+(zone==='sea'?'聚光电站':'精炼工厂')+'")')
      await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).buildings[0]?.level===1,key)
      originals[zone]=(await save(key)).bases[0]
      await tap('#eye')
      assert.equal(await page.locator('#hud.hidden').count(),1)
      await size(height,width)
      await onscreen('#eye')
      await tap('#eye')
      await go(zone)
      await tap('#enter')
      assert.deepEqual((await save(key)).bases[0],originals[zone])
      assert.equal((await save(key)).buildings[0].level,1)
      assert.equal((await save(play)).bases[0].zone,'land')
      assert.deepEqual((await save(storageKey)).buildings,[])
    }
    for(const [zone,base] of Object.entries(originals))assert.deepEqual((await save(play+'.'+zone)).bases[0],base)
    console.log('Offshore and coastal sites, rotation and reloading passed')
  }finally{await page.close()}
}
async function checkReleaseServer(url){
  for(const path of ['sea','coast','panel.html','model.html']){
    const response=await fetch(url+path)
    assert.equal(response.status,404)
  }
  const {page,go,tap}=await session(url)
  try{
    await go('')
    assert.equal(await page.locator('html[data-unlimited]').count(),0)
    await tap('#tryFlight')
    await page.waitForSelector('#swap')
    await tap('#swap')
    await tap('article .primary')
    await page.waitForSelector('#enter')
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),storageKey),null)
    console.log('Release routes and guest flight passed')
  }finally{await page.close()}
}
try{
  await withServer(true,checkTestServer)
  await withServer(false,checkReleaseServer)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
