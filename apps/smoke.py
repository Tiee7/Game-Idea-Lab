"""Exercise the documented browser entry with a disposable localhost server."""
import json
import shutil
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial

from playwright.sync_api import sync_playwright
from check import ROOT, check, load, read


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def smoke(p):
    errors = []
    p.on("pageerror", lambda err: errors.append(str(err)))
    p.set_default_timeout(4000)
    p.goto(f'http://127.0.0.1:{server.server_port}/apps/')
    p.wait_for_selector('#board article')
    assert p.locator('#board article').count() == 16
    p.check('[data-id=genre] [data-op=lock]')
    p.uncheck('[data-id=mood] [data-op=on]')
    p.fill('#seed', 'field')
    p.click('#roll')
    assert p.input_value('[data-id=genre] select') == 'gene.puzzle'
    before = p.inner_text('#summary')
    p.click('[data-id=action] button')
    assert p.inner_text('#summary') != before
    p.click('#undo')
    assert p.inner_text('#summary') == before
    p.click('#batch')
    assert p.locator('#results article').count() == 5
    p.click('[data-batch="2"]')
    p.select_option('[data-id=role] select', '+')
    p.fill('[data-id=role] input[type=text]', '测试员<1>')
    p.keyboard.press('Tab')
    p.fill('#title', '北极星')
    p.click('#save')
    p.click('#save')
    p.reload()
    p.click('a[href="#archive"]')
    p.fill('#query', '北极')
    assert p.locator('[data-open]').count() == 1
    with p.expect_download() as event:
        p.click('#export')
    data = load()
    data['idea'] += json.loads(event.value.path().read_text())
    check(data, read('taxonomy/dimensions'))
    p.click('[data-open]')
    assert '测试员<1>' in p.inner_text('#summary')
    p.click('a[href="#library"]')
    p.fill('#find', 'gene.rotate')
    p.locator('summary').first.click()
    p.click('details[open] [data-ref="case.net"]')
    assert p.locator('details[open] a').first.get_attribute('href').endswith('/net.html')
    p.set_viewport_size({'width': 375, 'height': 820})
    p.click('a[href="#mix"]')
    assert p.evaluate('document.body.scrollWidth <= innerWidth')
    assert not errors, errors
    print('Browser OK: mix, batch, undo, custom, archive, export, evidence, mobile')


if __name__ == '__main__':
    handler = partial(Quiet, directory=str(ROOT))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        try:
            smoke(browser.new_page())
        finally:
            browser.close()
            server.shutdown()
