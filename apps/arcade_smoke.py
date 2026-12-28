"""Test the catalog and all gameplay through the GitHub Pages project prefix."""
import shutil
import sys
from threading import Thread
from http.server import ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from smoke import Quiet, ROOT


class Project(Quiet):
    def translate_path(self, path):
        prefix = '/Game-Idea-Lab/'
        route = urlsplit(path).path
        if not route.startswith(prefix):
            return str(ROOT / 'missing')
        file = (ROOT / route[len(prefix):]).resolve()
        return str(file if file.is_relative_to(ROOT) else ROOT / 'missing')


def arcade(p, root):
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    p.set_default_timeout(12000)
    p.goto(root)
    p.wait_for_selector('.game')
    assert p.locator('.game').count() >= 3
    p.evaluate('document.fonts.ready')
    for width in (1360, 900, 768, 640, 420, 375, 320):
        p.set_viewport_size({'width': width, 'height': 830})
        assert p.evaluate('document.body.scrollWidth <= innerWidth'), width
    p.set_viewport_size({'width': 375, 'height': 830})
    p.click('#filters button:text-is("解谜")')
    assert p.locator('.game').count() >= 2
    p.fill('#search', '折光')
    assert p.locator('.game').count() == 1
    p.click('#cards .keep')
    p.reload()
    p.wait_for_selector('.game')
    p.click('#favs')
    assert p.locator('.game').count() == 1
    p.click('[data-view="gdd.prism"]')
    p.keyboard.press('ArrowRight')
    p.wait_for_function('document.querySelector("#shot").naturalWidth > 0')
    assert '2 / 2' in p.inner_text('#caption')
    p.click('#start')
    p.wait_for_selector('[data-mirror]')
    for _ in range(3):
        p.click('[data-mirror="0"]')
    assert '用尽' in p.inner_text('#voyage')
    p.click('#restart')
    for mirrors in [[2,3,4],[0,1,2,5],[2,4,8,9],[3,4,5,6,8],[2,3,5,7,8],[2,3,4,5,7,11]]:
        for i in mirrors:
            p.click(f'[data-mirror="{i}"]')
        assert '双束就位' in p.inner_text('#voyage')
        p.click('#next')
    print('PASS catalog, filters, favorites, screenshots, six mirror levels', flush=True)
    p.click('a[href="../../#games"]')
    p.click('a[href="apps/tide/"].game')
    for route in ('BHD','EGDI','BEJH','BMDJF','GLIEB','BLPIRO'):
        for k in route:
            p.click(f'[data-island="{ord(k)-65}"]')
        assert '全岛送达' in p.inner_text('#voyage'), route
        assert p.evaluate('document.body.scrollWidth <= innerWidth')
        if route != 'BHD':
            assert not p.is_visible('#response')
        p.click('#next')
    print('PASS six island levels, mobile navigation', flush=True)
    p.click('a[href="../../#games"]')
    p.click('a[href="apps/orbit/"].game')
    p.click('#launch')
    p.wait_for_selector('#launch', state='hidden')
    p.click('#switch')
    p.wait_for_function("document.querySelector('#voyage').textContent.includes('10 分')")
    p.keyboard.press('p')
    assert '继续' in p.inner_text('#launch')
    p.click('#launch')
    p.wait_for_function("document.querySelector('#voyage').textContent.includes('航行结束')")
    p.click('#launch')
    assert '3/3' in p.inner_text('#voyage')
    p.click('#pause')
    p.click('a[href="../../#games"]')
    p.click('a[href="apps/"]')
    p.wait_for_selector('#board article')
    assert not errors, errors
    print('PASS orbit switch, score, pause, loss, retry, lab entry', flush=True)


def reef(p, root):
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    p.set_default_timeout(8000)
    p.goto(root)
    p.click('a.game[href="apps/reef/"]')
    p.click('#start')
    p.wait_for_selector('#board[data-x="18"]')
    p.keyboard.press('a')
    p.wait_for_selector('#board[data-x="17"]')
    p.keyboard.press('ArrowRight')
    p.wait_for_selector('#board[data-x="18"]')
    p.keyboard.down('ArrowRight')
    try:
        p.wait_for_function("Number(document.querySelector('#board').dataset.x) >= 21")
    finally:
        p.keyboard.up('ArrowRight')

    p.reload()
    p.click('#start')
    p.keyboard.press('Enter')
    p.wait_for_function("Number(document.querySelector('#lines').textContent) === 6")
    p.keyboard.press('p')
    p.wait_for_selector('#pause[aria-pressed="true"]')
    p.keyboard.press('p')
    p.wait_for_selector('#pause[aria-pressed="false"]')
    for turn, key in enumerate(('ArrowUp', 'w', 'Space', 'j'), 1):
        p.keyboard.press(key)
        p.wait_for_selector(f'#board[data-turn="{turn}"]')

    p.set_viewport_size({'width': 375, 'height': 830})
    assert p.evaluate('document.body.scrollWidth <= innerWidth')
    x = int(p.get_attribute('#board', 'data-x'))
    p.tap('#left')
    p.wait_for_selector(f'#board[data-x="{x - 1}"]')
    p.click('a[href="../../#games"]')
    p.wait_for_selector('a.game[href="apps/reef/"]')
    assert not errors, errors
    print('PASS reef microsteps, repeat, six rows, pause, turns, touch, return', flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        try:
            public = 'https://tiee7.github.io/Game-Idea-Lab/'
            local = f'http://127.0.0.1:{server.server_port}/Game-Idea-Lab/'
            arcade(browser.new_page(), public if '--public' in sys.argv else local)
            if '--public' not in sys.argv:
                reef(browser.new_page(has_touch=True), local)
        finally:
            browser.close()
            server.shutdown()
