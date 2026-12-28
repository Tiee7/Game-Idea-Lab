"""Headless interaction and viewport checks for caravan."""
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
    page.wait_for_selector('#water:enabled')
    for width in (320, 375, 740, 821, 1280):
        page.set_viewport_size({'width': width, 'height': 830})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('#spice')
    page.wait_for_selector('#arena[data-status=lost]')
    page.click('#again')
    page.wait_for_selector('#arena[data-turn="0"]')
    page.keyboard.press('1')
    page.wait_for_selector('#arena[data-turn="1"][data-busy=no]')
    page.reload()
    page.wait_for_selector('#arena[data-turn="1"][data-busy=no]')
    for name in ['water','spice','water','spice','spice','spice','silk','silk','silk']:
        page.click('#' + name)
    page.wait_for_selector('#arena[data-status=won][data-busy=no]')
    page.click('#again')
    page.wait_for_selector('#arena[data-level="1"]')
    page.click('#wait')
    page.wait_for_selector('#arena[data-turn="1"]')
    assert not errors, errors
    print('PASS caravan, desktop, tablet and mobile')
if __name__ == '__main__':
    root = Path(__file__).resolve().parents[2]
    handler = partial(Quiet, directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        try:
            verify(browser.new_page(has_touch=True), f'http://127.0.0.1:{server.server_port}/apps/caravan/')
        finally:
            browser.close()
            server.shutdown()
