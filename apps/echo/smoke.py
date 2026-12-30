"""Connected sonar and timed counter."""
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
        p.goto(base+'apps/echo/')
        p.wait_for_selector('#reset:enabled')
    pair(a,b)
    a.set_viewport_size(dict(width=320,height=800))
    a.tap("#net button:nth-child(2)")
    a.keyboard.press("p")
    a.wait_for_selector(".stage[data-state=pause]")
    a.tap("#next")
    a.wait_for_function("document.querySelector('.stage').dataset.hit==='true'")
    a.keyboard.press("Space")
    b.wait_for_selector('#net button.trap')
    assert b.inner_text('#net button:nth-child(2)')=='!'
    b.click('#seal')
    b.click('#net button:nth-child(2)')
    assert b.inner_text('#left')=='步数 12'
    b.click('#reset')
    disconnect(a,b)
    assert not errors,errors
    browser.close()
    print("PASS echo: mobile, pause, timed defense, sonar, remote lock and reset")
