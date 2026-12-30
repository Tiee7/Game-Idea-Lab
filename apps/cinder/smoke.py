"""Exercise the opening cascades via touch and real LAN room commands."""
from pathlib import Path
from threading import Thread
from http.server import ThreadingHTTPServer
import sys,shutil
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from arcade_smoke import Project
from partner_smoke import local_room, pair, disconnect

def move(p,i,j):
    p.locator("canvas").scroll_into_view_if_needed()
    box=p.locator('canvas').bounding_box()
    for k in (i,j):
        p.touchscreen.tap(box["x"]+box["width"]*(k%7+.5)/7,box["y"]+box["height"]*(k//7+.5)/5)
    p.wait_for_selector('.stage:not([data-state="clear"])')

with sync_playwright() as pw, local_room() as base:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
    a,b=(browser.new_page(has_touch=True) for _ in range(2))
    errors=[]
    for p in (a,b):
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.set_default_timeout(10000)
        p.goto(base+'apps/cinder/')
        p.wait_for_selector('#reset:enabled')
    pair(a,b)
    a.set_viewport_size(dict(width=320,height=820))
    a.tap('#hint')
    move(a,7,8)
    assert a.inner_text('#charge')=='4 / 34', (a.inner_text('#charge'),errors)
    a.tap('#pause')
    a.wait_for_selector('.stage[data-state=pause]')
    a.tap('#next')
    move(a,17,24)
    b.wait_for_selector('#friend:text("同伴补给")')
    assert b.inner_text('#charge')=='1 / 34'
    move(a,17,24)
    move(a,16,17)
    a.wait_for_selector('.stage[data-state=won]')
    a.tap("#next")
    assert "锈岭" in a.inner_text('#area')
    disconnect(a,b)
    assert not errors, errors
    browser.close()
    print('PASS cinder: mobile, cascades, LAN room fuel transfer, pause, win, advance, disconnect')
