"""Exercise both input paths and deliver all six cores through the actual game UI."""
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import shutil
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from arcade_smoke import Project

def verify(p, url, flat=False):
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("response", lambda r: errors.append((r.status,r.url)) if r.status >= 400 else None)
    p.set_default_timeout(24000)
    p.goto(url)
    p.wait_for_selector("#launch:enabled")
    stage = p.locator("#sea")
    def field(pred):
        p.wait_for_selector("#sea" + pred)
        assert not errors, errors
    field('[data-engine="flat"]' if flat else '[data-engine="three"]')
    for width in [1280, 1024, 820, 768, 375, 320]:
        p.set_viewport_size(dict(width=width,height=850))
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        assert all(p.locator('#'+k).bounding_box()['height']>=44 for k in ['fire','push','pulse','launch'])
    # A short touch tap fires once; its heat decays before an ordinary assertion
    # can inspect the final style, so observe the real HUD transition.
    p.tap("#hard")
    assert p.inner_text("#clock")=="01:05"
    p.tap("#launch")
    p.evaluate("""window.fireHeatSamples=[]; const heat=document.querySelector('#heat');
      new MutationObserver(()=>window.fireHeatSamples.push(parseFloat(heat.style.width)||0))
        .observe(heat,{attributes:true,attributeFilter:['style']});""")
    p.tap("#fire")
    p.wait_for_function("window.fireHeatSamples.some(value=>value>0)")
    p.tap("#pulse")
    p.wait_for_selector('#qty:text-is("1")')
    p.tap("#launch")
    field('[data-status="paused"]')
    before=p.inner_text('#clock')
    p.wait_for_timeout(300)
    assert before==p.inner_text('#clock')
    p.tap('#again')
    field('[data-status="live"]')
    p.click('#reset')
    field('[data-status="ready"]')
    p.set_viewport_size(dict(width=1190,height=820))
    p.click('#normal')
    p.click('#launch')
    p.keyboard.down('Space')
    for i in range(3):
        if i:
            p.keyboard.down('d')
            field('[data-link="true"]')
            p.keyboard.up('d')
        field('[data-clear="true"]')
        p.keyboard.down('e')
        field('[data-mover="0"]')
        field('[data-status="won"]' if i==2 else f'[data-port="{i+1}"]')
        p.keyboard.up('e')
        assert p.inner_text('#total')==str(2*(i+1))+' / 6'
        print('PASS dock',i+1,p.inner_text('#clock'),flush=True)
    p.keyboard.up('Space')
    assert p.inner_text('#best')!='—'
    p.click('#again')
    field('[data-status="live"][data-port="0"][data-kills="0"]')
    p.keyboard.press('p')
    field('[data-status="paused"]')
    p.keyboard.press('r')
    field('[data-status="live"]')
    field('[data-status="lost"]')
    assert p.inner_text('#hp')=='0'
    p.click('#reset')
    field('[data-status="ready"]')
    assert not errors,errors
    print("PASS both difficulty settings, responsive controls, success, restart, loss",flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),Project) as srv,sync_playwright() as pw:
        Thread(target=srv.serve_forever,daemon=True).start()
        flat='--flat' in sys.argv
        browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--disable-webgl'] if flat else [])
        try:
            verify(browser.new_page(has_touch=True),f'http://127.0.0.1:{srv.server_port}/Game-Idea-Lab/apps/breakwater/',flat)
        finally:
            browser.close()
            srv.shutdown()
