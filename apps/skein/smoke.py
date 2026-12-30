"""Collect a blueprint, send and equip it."""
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
        p.goto(base+'apps/skein/')
        p.wait_for_selector('#reset:enabled')
    pair(a,b)
    a.set_viewport_size(dict(width=320,height=800))
    a.tap('#launch')
    for i in range(6):
        a.tap(f'#hand button:nth-child({1+i%2})')
        for _ in range(3):
            if a.inner_text("#hand button[aria-pressed=true] i")==a.inner_text("#current")[0]:
                break
            a.keyboard.press("f")
        a.tap('#launch')
    a.wait_for_selector('.stage[data-state=won]')
    a.tap('#next')
    a.tap('#collection button:nth-child(5)')
    a.tap('#hand button:nth-child(1)')
    a.tap('#send')
    b.wait_for_selector('#collection button:nth-child(5):enabled')
    b.click('#collection button:nth-child(5)')
    assert "铁脊" in b.inner_text('#hand')
    disconnect(a,b)
    b.reload()
    b.wait_for_selector('#collection button:nth-child(5):enabled')
    assert not errors,errors
    browser.close()
    print("PASS skein: first victory, team, shared blueprint, mobile, reload")
