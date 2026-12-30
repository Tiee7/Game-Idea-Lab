"""Transfer energy over the wire, build and reflect."""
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
        p.goto(base+'apps/bulwark/')
        p.wait_for_selector('#reset:enabled')
    pair(a,b)
    a.set_viewport_size(dict(width=320,height=800))
    a.tap('#ship')
    b.wait_for_selector('#energy:text("动力 11")')
    assert a.inner_text("#energy")=="动力 9"
    a.tap('#rails button:nth-child(1)')
    a.tap('#rails button:nth-child(2)')
    a.tap('#rails button:nth-child(1)')
    a.tap('#build')
    a.keyboard.press("2")
    a.keyboard.press("Space")
    a.wait_for_selector(".stage[data-state=fire]")
    a.keyboard.press("p")
    a.wait_for_selector(".stage[data-state=paused]")
    a.tap("#next")
    a.wait_for_function("document.querySelector('.stage').dataset.open==='true'")
    a.keyboard.press("Space")
    assert "拦截成功" in a.inner_text('#status')
    assert "2/6" in a.inner_text('#wall')
    disconnect(a,b)
    assert not errors,errors
    browser.close()
    print("PASS bulwark: mobile, transfer, construction, interception and pause")
