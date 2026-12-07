const { chromium, devices } = require('playwright-core');
const fs = require('node:fs');
const url = 'https://chenyouwe.github.io/ken/';
const dir = 'browser-evidence';
fs.mkdirSync(dir, { recursive: true });

async function test() {
  const browser = await chromium.launch({channel:'chrome', args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page = await browser.newPage({...devices['iPhone 13'], defaultBrowserType: 'chromium'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    const session = await page.context().newCDPSession(page);
    await session.send('Network.enable');
    await session.send('Network.setCacheDisabled',{cacheDisabled:true});
    await session.send('Network.emulateNetworkConditions',{offline:false,latency:180,downloadThroughput:150000,uploadThroughput:80000});
    await session.send('Emulation.setCPUThrottlingRate',{rate:4});
    const start = Date.now();
    const response = await page.goto(url, {waitUntil:'commit',timeout:90000});
    if (response.status() !== 200) throw Error('Page HTTP '+response.status());
    const headersMs = Date.now()-start;
    await page.waitForFunction(()=>window.__game?.time>0 && document.querySelector('#arcade-boot').hidden,null,{timeout:120000});
    await page.screenshot({path:dir+'/town.png',timeout:90000});
    const shownMs = Date.now()-start;
    const box = await page.locator('#stick .base').boundingBox();
    const x = box.x+box.width/2, y = box.y+box.height/2;
    const origin = await page.evaluate(()=>[__game.player.x,__game.player.z]);
    for (const [type,dx] of [['touchStart',0],['touchMove',box.width*.45]]) {
      await session.send('Input.dispatchTouchEvent',{type,touchPoints:[{x:x+dx,y}]});
    }
    await page.waitForFunction(([x,z])=>Math.hypot(__game.player.x-x,__game.player.z-z)>.1,origin,{timeout:30000});
    const movedMs = Date.now()-start;
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const timings = await page.evaluate(async()=>{
      const times = [];
      let simulation = __game.time, last = performance.now();
      while(times.length<40) {
        await new Promise(requestAnimationFrame);
        if (__game.time!==simulation) {
          const now=performance.now();
          times.push(now-last); last=now; simulation=__game.time;
        }
      }
      times.sort((a,b)=>a-b);
      return {p50:Math.round(times[20]),p95:Math.round(times[38]),
        resources:performance.getEntriesByType('resource').map(e=>({name:e.name,duration:Math.round(e.duration),bytes:e.transferSize})),
        renderer:document.body.dataset.renderer};
    });
    const result={url,chrome:browser.version(),headersMs,shownMs,movedMs,...timings,errors};
    fs.writeFileSync(dir+'/metrics.json',JSON.stringify(result,null,2));
    const summary='HTTP 200 in '+headersMs+'ms | screenshot '+shownMs+'ms | joystick '+movedMs+'ms | frames p50 '+timings.p50+'ms p95 '+timings.p95+'ms';
    const main = timings.resources.find(entry => /\/assets\/main-[^/]+\.js$/.test(entry.name));
    console.log('::notice title=Loaded game bundle::' + main?.name);
    console.log(summary);
    fs.appendFileSync(process.env.GITHUB_OUTPUT,'result='+summary+'\n');
    if(errors.length) throw Error(errors.join('\n'));
  } finally { await browser.close(); }
}
test().catch(e=>{console.error(e);process.exitCode=1});
