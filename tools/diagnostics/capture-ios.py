import os
import pathlib
import subprocess as sp
import json
import time
import urllib.request
import re
def run(*a, **kw): return sp.run(a,check=True, text=True,**kw)
def notice(s): print('::notice::'+s[:1800], flush=True)
available=json.loads(sp.check_output(['xcrun','simctl','list','devices','available','-j']))['devices']
target=next(d for k,ds in reversed(list(available.items())) if '.iOS-' in k for d in ds if 'iPhone' in d['name'])
udid=target['udid']
notice(str(target))
run('xcrun','simctl','boot',udid)
run('xcrun','simctl','bootstatus',udid,'-b',timeout=340)
dest=pathlib.Path('evidence')
dest.mkdir(exist_ok=True)
url='https://chenyouwe.github.io/ken/'
entry=urllib.request.urlopen(url).read().decode()
notice('Public entry JS '+str(re.findall(r'<script[^>]+src="([^"]+)',entry)))
before=time.monotonic()
run('xcrun','simctl','openurl',udid,url)
samples=[]
for t in (2,7,15,28,45,65):
    time.sleep(max(0,t-time.monotonic()+before))
    path=dest/f'screen-{t:02d}.png'
    run('xcrun','simctl','io',udid,'screenshot',str(path),timeout=35)
    samples.append((path,round(time.monotonic()-before,1)))
for path,t in samples:
    text=sp.check_output([os.environ['RUNNER_TEMP']+'/recognize',str(path)],text=True)
    notice(f'Capture at {t}s OCR '+text.strip())
