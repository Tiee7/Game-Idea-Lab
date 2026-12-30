"""Check two real driver inputs, shared defence, pause and solo handoff."""
from pathlib import Path
import shutil,sys
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from partner_smoke import disconnect,local_room

def verify(browser,base):
 a,b=browser.new_page(viewport={'width':1100,'height':760}),browser.new_page(viewport={'width':1100,'height':760})
 errors=[]
 for p in (a,b):
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.set_default_timeout(15000);p.goto(base+'apps/ironwake/');p.wait_for_selector('#launch:enabled');p.wait_for_selector('#arena[data-engine="flat"]');p.click('#together')
 a.click('.invite');a.wait_for_function("document.querySelector('.incoming').value.length===10")
 b.fill('.incoming',a.input_value('.incoming'));b.click('.respond')
 for p in (a,b):
  p.wait_for_selector('.partner[data-connected="true"]')
  assert not p.input_value('.incoming')
 for p in (a,b):p.wait_for_selector('#arena[data-crew="2"][data-status="ready"]')
 assert '黄车' in a.inner_text('#role') and '青车' in b.inner_text('#role')
 b.click('#role');a.click('#launch')
 for p in (a,b):p.wait_for_selector('#arena[data-crew="2"][data-status="live"]')
 ax=float(a.get_attribute('#arena','data-x'));bx=float(b.get_attribute('#arena','data-x'))
 b.keyboard.down('d')
 b.wait_for_function('(x) => parseFloat(document.querySelector("#arena").dataset.x)>x+.35',arg=bx)
 b.keyboard.up('d')
 assert abs(float(a.get_attribute('#arena','data-x'))-ax)<.25
 b.keyboard.down('e');b.wait_for_function("parseFloat(document.querySelector('#arena').dataset.ramcd2)>1");b.keyboard.up('e');assert float(a.get_attribute('#arena','data-ramcd2'))>1
 for _ in range(40):
  if a.inner_text('#total')==b.inner_text('#total'): break
  b.wait_for_timeout(200)
 assert a.inner_text('#total')==b.inner_text('#total'), (a.inner_text('#total'),b.inner_text('#total'))
 b.keyboard.down('q')
 a.wait_for_function("document.querySelector('#pulses').textContent==='1'")
 b.keyboard.up('q')
 for _ in range(35):
  if a.inner_text('#pulses')==b.inner_text('#pulses')=='1': break
  b.wait_for_timeout(200)
 assert a.inner_text('#pulses')==b.inner_text('#pulses')=='1', (a.inner_text('#pulses'),b.inner_text('#pulses'))
 a.keyboard.press('p');b.wait_for_timeout(500)
 for p in (a,b):p.wait_for_selector('#arena[data-status="paused"]')
 assert a.inner_text('#clock')==b.inner_text('#clock')
 a.click('#launch')
 for p in (a,b):p.wait_for_selector('#arena[data-status="live"]')
 disconnect(a,b)
 for p in (a,b):p.wait_for_selector('#arena[data-crew="1"][data-status="paused"]')
 assert not errors,errors
 a.click('#launch');a.wait_for_selector('#arena[data-crew="1"][data-status="live"]')
 b.click('#launch');b.wait_for_selector('#arena[data-crew="1"][data-status="live"]')
 assert not errors,errors
 print('PASS room pairing, distinct drivers, shared pulse, host pause, disconnect and solo continuation',flush=True)
 a.close();b.close()

if __name__=='__main__':
 with sync_playwright() as pw,local_room() as root:
  browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--disable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
  try:verify(browser,root)
  finally:browser.close()
