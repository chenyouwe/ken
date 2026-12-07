import os
import pathlib
import subprocess as sp
import json
import time
import urllib.request
import re
import sys
def run(*a, **kw): return sp.run(a,check=True, text=True,**kw)
def notice(s): print('::notice::'+s[:1800], flush=True)
def failure(kind,value,trace):
    notice(f'Capture failed: {kind.__name__}: {value}')
    sys.__excepthook__(kind,value,trace)
sys.excepthook=failure
def retry(*args):
    for attempt in range(3):
        try:
            return run(*args,timeout=45,capture_output=True)
        except (sp.CalledProcessError,sp.TimeoutExpired) as e:
            notice(f'{args[2]} attempt {attempt+1}: {str(e)} {str(e.stderr)[:200]}')
            time.sleep(3)
    raise RuntimeError(f'{args} failed on simulator')
available=json.loads(sp.check_output(['xcrun','simctl','list','devices','available','-j']))['devices']
target=next(d for k,ds in reversed(list(available.items())) if '.iOS-' in k for d in ds if 'iPhone' in d['name'])
udid=target['udid']
notice(str(target))
run('xcrun','simctl','boot',udid)
run('xcrun','simctl','bootstatus',udid,'-b',timeout=340)
sp.run(['open','-g','-a','Simulator'])
time.sleep(3)
dest=pathlib.Path('evidence')
dest.mkdir(exist_ok=True)
url='https://chenyouwe.github.io/ken/'
entry=sp.check_output(['curl','-sSL','--retry','2',url],text=True)
notice('Public entry JS '+str(re.findall(r'<script[^>]+src="([^"]+)',entry)))
before=time.monotonic()
retry('xcrun','simctl','openurl',udid,url)
samples=[]
for t in (2,7,15,28,45,65):
    time.sleep(max(0,t-time.monotonic()+before))
    path=dest/f'screen-{t:02d}.png'
    retry('xcrun','simctl','io',udid,'screenshot',str(path))
    samples.append((path,round(time.monotonic()-before,1)))
for path,t in samples:
    result=sp.run([os.environ['RUNNER_TEMP']+'/recognize',str(path)],timeout=35,text=True,capture_output=True)
    text=result.stdout or result.stderr
    notice(f'Capture at {t}s OCR '+text.strip())
