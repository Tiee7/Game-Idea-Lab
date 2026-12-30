"""Collect, unload, wait through a red beam and test a blocked crossing."""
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
    page.wait_for_selector('#east:enabled')
    for width in (320, 375, 740, 821, 1280):
        page.set_viewport_size({'width': width, 'height': 830})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('#east')
    page.wait_for_selector('#yard[data-pos="4-3"][data-moving=no]')
    page.keyboard.press('p')
    page.wait_for_selector('#yard[data-status=paused]')
    page.click('#again')
    page.wait_for_function("""() => {
        const field = document.querySelector('#yard');
        const seconds = parseFloat(document.querySelector('#time').textContent);
        return field.dataset.danger === 'live' && field.dataset.done === '1' && seconds >= 1.1;
    }""")
    page.keyboard.press('ArrowUp')
    page.wait_for_selector('#yard[data-status=lost]')
    assert '射线' in page.inner_text('#reason')
    page.click('#again')
    page.wait_for_selector('#yard[data-status=ready]')
    assert not errors, errors
    print('PASS foundry, five widths, motion, delivery, pause, laser and retry')


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[2]
    handler = partial(Quiet, directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        try:
            verify(browser.new_page(has_touch=True), f'http://127.0.0.1:{server.server_port}/apps/foundry/')
        finally:
            browser.close()
            server.shutdown()
