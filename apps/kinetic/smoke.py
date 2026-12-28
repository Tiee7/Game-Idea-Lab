"""Headless interaction and viewport checks for kinetic."""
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
    page.wait_for_selector('#fire:enabled')
    for width in (320, 375, 740, 821, 1280):
        page.set_viewport_size({'width': width, 'height': 830})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('#fire')
    page.wait_for_selector('#arena[data-points="1"]')
    page.keyboard.press('p')
    page.wait_for_selector('#arena[data-status=paused]')
    page.click('#again')
    page.wait_for_function('document.querySelector("#arena").dataset.safe==="no"')
    page.keyboard.press('Space')
    page.wait_for_selector('#arena[data-flying=no]')
    assert '扑救' in page.inner_text('#log')
    page.click('#reset')
    field = page.locator('#field').bounding_box()
    x, y = field['x'] + field['width'] * .5, field['y'] + field['height'] * .76
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x - field['width'] * .212, y - field['height'] * .12)
    page.wait_for_selector('#arena[data-status=lost]')
    page.mouse.up()
    assert '红刺' in page.inner_text('#result')
    page.click('#again')
    page.wait_for_selector('#arena[data-status=ready]')
    assert not errors, errors
    print('PASS kinetic, desktop, tablet and mobile')
if __name__ == '__main__':
    root = Path(__file__).resolve().parents[2]
    handler = partial(Quiet, directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        try:
            verify(browser.new_page(has_touch=True), f'http://127.0.0.1:{server.server_port}/apps/kinetic/')
        finally:
            browser.close()
            server.shutdown()
