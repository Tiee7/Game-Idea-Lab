"""Test incoming counter, cross-page supply transfer and pause."""
from pathlib import Path
import sys,shutil
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from partner_smoke import local_room, pair, disconnect
with sync_playwright() as pw,local_room() as base:
    browser=pw.chromium.launch(executable_path=shutil.which("chromium"))
    a,b=(browser.new_page(has_touch=True) for _ in range(2))
    errors=[]
    for p in (a,b):
        p.on("pageerror",lambda e:errors.append(str(e)))
        p.set_default_timeout(16000)
        p.goto(base+'apps/aether/')
        p.wait_for_selector('#reset:enabled')
    pair(a,b)
    a.set_viewport_size(dict(width=320,height=800))
    a.tap('#field',position=dict(x=62,y=18))
    a.wait_for_selector('.stage[data-state=run]')
    a.keyboard.press('Space')
    a.wait_for_selector('.stage[data-state=pause]')
    a.tap("#next")
    b.wait_for_selector('#best:text("同伴补给 1")')
    a.wait_for_selector('#score:text("3 分")')
    assert '补给 6' in b.inner_text('#supply')
    a.tap('#reset')
    assert '城防 4' in a.inner_text('#guards')
    disconnect(a,b)
    assert not errors,errors
    browser.close()
    print("PASS aether: mobile, first loot & interception, LAN supply, pause, restart")
