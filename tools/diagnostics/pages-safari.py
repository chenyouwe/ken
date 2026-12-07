import json
import os
import pathlib
import subprocess
import time
from selenium.webdriver import Safari, SafariOptions
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.common.actions import interaction
from selenium.webdriver.common.actions.action_builder import ActionBuilder
from selenium.webdriver.common.actions.pointer_input import PointerInput
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait

mode = os.environ["MODE"]
out = pathlib.Path("evidence")
out.mkdir(exist_ok=True)
start = time.monotonic()
report = {"mode": mode}
def mark(key, value):
    report[key] = value
    (out/"results.json").write_text(json.dumps(report, ensure_ascii=False, indent=2))
    print("::notice title=Pages Safari::" + key + "=" + str(value)[:500], flush=True)
def sec(): return round(time.monotonic()-start, 2)

options = SafariOptions()
options.page_load_strategy = 'none'
driver = None
stage = 'setup'
try:
    if mode == 'ios':
        devices = json.loads(subprocess.check_output(['xcrun','simctl','list','devices','available','-j']))['devices']
        target = next(d for key, ds in reversed(list(devices.items())) if '.iOS-' in key for d in ds if 'iPhone' in d['name'])
        mark('simulator',target['name'])
        udid = target['udid']
        subprocess.run(['xcrun','simctl','boot',udid], check=False)
        subprocess.run(['xcrun','simctl','bootstatus',udid,'-b'],check=True, timeout=330)
        options.set_capability('platformName', 'iOS')
        options.set_capability('safari:useSimulator', True)
        options.set_capability('safari:deviceUDID', udid)
    stage = 'open Safari'
    driver = Safari(options=options)
    driver.set_script_timeout(65)
    mark('browser',driver.capabilities.get('browserVersion'))
    stage = 'navigate'
    start = time.monotonic()
    driver.get('https://chenyouwe.github.io/ken/')
    wait = WebDriverWait(driver, 110, poll_frequency=.2)
    wait.until(lambda d: d.execute_script('return !!document.getElementById("arcade-boot")'))
    mark('shell_s',sec())
    stage = 'first draw'
    wait.until(lambda d: d.execute_script('return !!(window.__game?.time > 0 && document.querySelector("#arcade-boot")?.hidden && __game.view.frame.batches.get("humanoid")?.count && !__game.graphicsLost)'))
    mark('draw_s',sec())
    driver.save_screenshot(str(out/'game.png'))
    mark('first_capture_s',sec())
    mark('asset', driver.execute_script('return performance.getEntriesByType("resource").map(e=>e.name).find(n=>n.includes("/assets/main-")&&n.endsWith(".js"))'))
    mark('device',driver.execute_script('return [navigator.userAgent,innerWidth,innerHeight, document.body.dataset.renderer]'))
    stage = 'input'
    x,z = driver.execute_script('return [__game.player.x,__game.player.z]')
    if mode == 'ios':
        rect=driver.execute_script('const r=document.querySelector("#stick .base").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.width]')
        cx,cy,w=rect
        actions=ActionBuilder(driver,mouse=PointerInput(interaction.POINTER_TOUCH,'finger'))
        actions.pointer_action.move_to_location(round(cx),round(cy))
        actions.pointer_action.pointer_down()
        actions.pointer_action.move_to_location(round(cx+w*.43),round(cy))
        actions.perform()
    else:
        ActionChains(driver).key_down('w').perform()
    wait.until(lambda d:d.execute_script('return Math.hypot(__game.player.x-arguments[0],__game.player.z-arguments[1])>.1',x,z))
    mark('movement_s',sec())
    if mode == 'ios':
        actions.pointer_action.release(); actions.perform()
    else:
        ActionChains(driver).key_up('w').perform()
    stage = 'sampling'
    mark('interval_ms',driver.execute_async_script('''const done=arguments[arguments.length-1], a=[];let t=performance.now();function tick(n){a.push(n-t);t=n;if(a.length<45){requestAnimationFrame(tick);return;} a.sort((x,y)=>x-y);done([Math.round(a[22]),Math.round(a[42])])}requestAnimationFrame(tick)'''))
except Exception as exc:
    mark('error',stage+': '+str(exc)[:400].replace('\n',' '))
    if driver:
        try:
            mark('dom',driver.execute_script('return [location.href,document.title,document.querySelector("#arcade-boot")?.innerText,document.querySelector("#fatal")?.innerText]'))
            driver.save_screenshot(str(out/'error.png'))
        except Exception: pass
    raise
finally:
    if driver: driver.quit()
