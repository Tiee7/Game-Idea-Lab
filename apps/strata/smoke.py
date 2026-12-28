"""Fly the first chapter, pause and recover a snapshot through the public controls."""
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
    page.wait_for_selector('#launch:enabled')
    for width in (320, 375, 740, 821, 1280):
        page.set_viewport_size({'width': width, 'height': 830})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('#launch')
    page.wait_for_selector('#realm[data-ready=yes]')
    page.keyboard.press('Space')
    page.wait_for_selector('#realm[data-lit="1"]')
    page.keyboard.press('p')
    page.wait_for_selector('#realm[data-status=pause]')
    page.reload()
    page.wait_for_selector('#realm[data-status=pause][data-lit="1"]')
    page.click('#next')
    rect = page.locator('#air').bounding_box()
    for x in (4, -4):
        page.mouse.move(rect['x'] + rect['width'] * (.5 + x / 16),
                        rect['y'] + rect['height'] * (.5 - .42 / 10))
        page.mouse.down()
        page.wait_for_selector('#realm[data-ready=yes]')
        page.mouse.up()
    page.wait_for_selector('#realm[data-status=won]')
    page.click('#next')
    assert '折光' in page.inner_text('#chapter')
    assert not errors, errors
    print('PASS strata, five widths, parry, resume, drag, coverage and unlock')


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[2]
    handler = partial(Quiet, directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        try:
            verify(browser.new_page(has_touch=True), f'http://127.0.0.1:{server.server_port}/apps/strata/')
        finally:
            browser.close()
            server.shutdown()
