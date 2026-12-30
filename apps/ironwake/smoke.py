"""Drive all six pickups through the real 3D UI at desktop and mobile sizes."""
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import math, shutil, sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from arcade_smoke import Project


def steer_to(page, target, index, collect=True):
    page.set_default_timeout(7000)
    page.wait_for_function("document.querySelector('#arena').dataset.status==='live'")
    dx0, dz0 = target
    for _ in range(170):
        if collect and int(page.get_attribute('#arena', 'data-total')) > index:
            return
        x = float(page.get_attribute('#arena', 'data-x'))
        z = float(page.get_attribute('#arena', 'data-z'))
        dx, dz = dx0 - x, dz0 - z
        if math.hypot(dx, dz) < 0.78:
            page.wait_for_timeout(170)
            if not collect or int(page.get_attribute('#arena', 'data-total')) > index:
                return
        codes=[]
        if abs(dx)>.20: codes.append('d' if dx>0 else 'a')
        if abs(dz)>.20: codes.append('s' if dz>0 else 'w')
        if not codes:
            page.wait_for_timeout(100)
            continue
        for key in codes: page.keyboard.down(key)
        page.wait_for_timeout(95)
        for key in codes: page.keyboard.up(key)
        page.wait_for_timeout(90)
    raise AssertionError((target, page.get_attribute('#arena','data-x'),page.get_attribute('#arena','data-z'),page.get_attribute('#arena','data-total')))


def verify(page, base, flat=False):
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:errors.append((r.status,r.url)) if r.status>=400 else None)
    page.set_default_timeout(12000)
    page.goto(base+'apps/ironwake/')
    page.wait_for_selector('#launch:enabled')
    page.wait_for_selector('#arena[data-engine="flat"]' if flat else '#arena[data-engine="three"]')
    for width in (1280,1024,820,768,375,320):
        page.set_viewport_size({'width':width,'height':850})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        assert all(page.locator('#'+k).bounding_box()['height']>=44 for k in ('fire','ram','pulse','launch'))
    page.set_viewport_size({'width':1190,'height':820})
    page.click('#hard')
    assert page.inner_text('#clock')=='01:10'
    page.click('#launch')
    page.keyboard.down('Space')
    page.wait_for_function("parseFloat(document.querySelector('#heat').style.width)>0")
    page.keyboard.up('Space')
    page.keyboard.press('q')
    page.wait_for_function("document.querySelector('#pulses').textContent==='1'")
    page.keyboard.press('p')
    page.wait_for_selector('#arena[data-status="paused"]')
    frozen=page.inner_text('#clock')
    page.wait_for_timeout(300)
    assert frozen==page.inner_text('#clock')
    page.click('#normal')
    assert page.inner_text('#clock')=='01:30'
    page.click('#launch')
    page.keyboard.down('Space')
    page.keyboard.down('e')
    page.wait_for_selector('#arena[data-ramming=true]')
    page.keyboard.up('e')
    coords=[(-9.5,-4.3),(-7.7,-1.4),(9.5,-4.2),(7.7,-1.3),(-1.1,8.5),(1.2,9.6)]
    for i,c in enumerate(coords):
        if i==4: steer_to(page,(0,0),i,False)
        steer_to(page,c,i)
        assert page.inner_text('#total')==f'{i+1} / 6', (i,page.inner_text('#total'))
        if i in (1,3,5): assert float(page.get_attribute('#arena','data-range'))>7.5
        print('PASS pickup',i+1,page.inner_text('#clock'),flush=True)
    page.keyboard.up('Space')
    page.wait_for_selector('#arena[data-status="won"]')
    assert page.inner_text('#resultTitle')=='六枚电芯全部接入'
    assert not errors, errors
    print('PASS 3D/fallback, six pickups, northern route, shield and victory',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),Project) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--disable-webgl'] if '--flat' in sys.argv else [])
        try: verify(browser.new_page(has_touch=True),f'http://127.0.0.1:{server.server_port}/Game-Idea-Lab/', '--flat' in sys.argv)
        finally: browser.close();server.shutdown()
