"""Exercise the relay at mobile and desktop widths on a local HTTP origin."""
from pathlib import Path
from threading import Thread
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from shutil import which
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def verify(page, url):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.set_default_timeout(30000)
    page.goto(url)
    page.wait_for_selector('#track[data-status="ready"]')
    for w in (320, 375, 740, 821, 1280):
        page.set_viewport_size({'width': w, 'height': 830})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('#team')
    page.click('#launch')
    page.wait_for_selector('#track[data-status="handoff"][data-turn="1"]')
    assert 'B 车手' in page.inner_text('#outcome')
    page.click('#resume')
    page.keyboard.press('ArrowLeft')
    page.wait_for_selector('#track[data-status="handoff"][data-turn="2"]')
    assert '11 / 12' in page.inner_text('#crew')
    assert page.inner_text('#level') == '88'
    page.click('#resume')
    page.wait_for_selector('#track[data-status="lost"]')
    assert '红色路障' in page.inner_text('#reason')
    page.click('#reset')
    page.set_viewport_size({'width': 320, 'height': 820})
    page.click('#solo')
    page.click('#launch')
    page.keyboard.press('p')
    page.wait_for_selector('#track[data-status="pause"]')
    page.click('#resume')
    page.wait_for_selector('#track[data-status="drive"]')
    assert not errors, errors
    print('PASS relay, 5 widths, handoff, extension, hazard, retry and pause')


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[2]
    handler = partial(Quiet, directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        try:
            verify(browser.new_page(has_touch=True), f'http://127.0.0.1:{server.server_port}/apps/relay/')
        finally:
            browser.close()
            server.shutdown()
