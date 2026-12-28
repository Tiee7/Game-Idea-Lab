"""Validate controls, mobile layout, and a paired aid transfer."""
from pathlib import Path
from shutil import which
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "apps"))
from partner_smoke import local_room, pair, disconnect


def verify(browser, base):
    errors = []
    leaving = False
    page = browser.new_page(has_touch=True)
    other = browser.new_page(has_touch=True, viewport={'width':760,'height':810})
    for p in [page, other]:
        p.set_default_timeout(30000)
        p.on('pageerror', lambda err: errors.append(str(err)))
        p.on('response', lambda r: errors.append(r.url) if r.status >= 400 and not (leaving and r.url == base + "room" and r.status == 400) else None)
    page.goto(base + 'apps/lumen/')
    page.wait_for_selector('#up:enabled')
    for width in (320, 375, 740, 821, 1280):
        page.set_viewport_size({'width': width, 'height': 830})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('#up')
    page.wait_for_selector('#arena[data-status=play][data-moving=no]')
    page.keyboard.press('ArrowRight')
    page.wait_for_selector('#arena[data-status=lost]')
    page.click('#again')
    page.click('#up')
    page.click('#pause')
    page.wait_for_selector('#arena[data-status=paused]')
    page.click('#again')
    page.wait_for_function('document.querySelector("#arena").dataset.safe==="yes"')
    page.keyboard.press('ArrowRight')
    page.wait_for_selector('#arena[data-status=won][data-moving=no]')
    page.click('#again')
    page.wait_for_selector('#arena[data-level="1"]')
    page.reload()
    page.wait_for_selector('#arena[data-level="1"]')
    other.goto(base + 'apps/lumen/')
    other.wait_for_selector('#up:enabled')
    pair(page, other)
    other.click('#up')
    page.wait_for_selector('#arena[data-aid="1"][data-shields="1"]')
    # The peer polling a closed room receives a 400 and resets its controls.
    leaving = True
    disconnect(page, other)
    assert not errors, errors
    print('PASS lumen, five widths, gameplay and online play')


if __name__ == '__main__':
    with local_room() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which('chromium'))
        try:
            verify(browser, base)
        finally:
            browser.close()
