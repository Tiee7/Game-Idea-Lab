"""Headless interaction and viewport checks for citadel."""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def verify(page, url):
    errors = []
    page.set_default_timeout(30000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.goto(url)
    page.wait_for_selector('#activate:enabled')
    for width in (320, 375, 740, 821, 1280):
        page.set_viewport_size({'width': width, 'height': 830})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('#activate')
    page.wait_for_selector('#launch:enabled')
    page.click('#undo')
    page.locator('#field').tap(position={'x': page.locator('#field').bounding_box()['width'] * .5,
                                        'y': page.locator('#field').bounding_box()['height'] * .5})
    page.click('#launch')
    page.wait_for_function('document.querySelector("#arena").dataset.ready==="yes"')
    page.keyboard.press('Space')
    page.keyboard.press('p')
    page.reload()
    page.wait_for_selector('#arena[data-status=paused]')
    page.click('#again')
    for wave in (1,2):
        page.wait_for_function('i => document.querySelector("#arena").dataset.ready==="yes" && '
                               'Number(document.querySelector("#arena").dataset.wave)===i',arg=wave)
        page.keyboard.press('Space')
    page.wait_for_selector('#arena[data-status=won]')
    assert '剩余装甲 3 点' in page.inner_text('#reason')
    page.click('#again')
    page.wait_for_selector('#arena[data-level="1"]')
    assert not errors, errors
    print('PASS citadel, desktop, tablet and mobile')
if __name__ == '__main__':
    root = Path(__file__).resolve().parents[2]
    handler = partial(Quiet, directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        try:
            verify(browser.new_page(has_touch=True), f'http://127.0.0.1:{server.server_port}/apps/citadel/')
        finally:
            browser.close()
            server.shutdown()
