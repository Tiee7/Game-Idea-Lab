"""Capture the live playfield after actual inputs, without compositing."""
from functools import partial
from argparse import ArgumentParser
from http.server import ThreadingHTTPServer
from threading import Thread
import shutil
from playwright.sync_api import sync_playwright
from smoke import Quiet, ROOT
from check import read


def capture(browser, base, doc):
    page = browser.new_page(viewport={'width': 1280, 'height': 830})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(8000)
    page.goto(base + 'apps/' + doc['prototype'], wait_until='networkidle')
    page.evaluate('document.fonts.ready')
    stage = page.locator('.stage')
    for i, item in enumerate(doc['arcade']['screens']):
        for selector in item['steps']:
            if selector.startswith('wait:'):
                page.locator(selector[5:]).first.wait_for()
            else:
                page.locator(selector).first.click()
        stage.screenshot(animations='disabled', path=str(ROOT / 'apps' / item['file']))
        assert not errors, errors
        print(item['file'], item['caption'])
    page.close()


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    ids = {doc['prototype'].split('/')[0]: doc for doc in read('ideas/designs') if doc['prototype']}
    parser.add_argument('games', nargs='*', help='game directories to capture (defaults to all)')
    selected = parser.parse_args().games or list(ids)
    for name in selected:
        if name not in ids:
            parser.error(f'Unknown game: {name}')
    handler = partial(Quiet, directory=str(ROOT))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        try:
            for name in selected:
                capture(browser, f'http://127.0.0.1:{server.server_port}/', ids[name])
        finally:
            browser.close()
            server.shutdown()
