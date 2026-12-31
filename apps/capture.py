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
    page.set_default_timeout(30000)
    page.goto(base + 'apps/' + doc['prototype'], wait_until='networkidle')
    page.evaluate('document.fonts.ready')
    stage = page.locator('.stage')
    for i, item in enumerate(doc['arcade']['screens']):
        # Each capture starts from a fresh live game page so an animation cue
        # held for the preceding screenshot cannot affect the next run.
        if i:
            page.goto(base + 'apps/' + doc['prototype'], wait_until='networkidle')
            page.evaluate('document.fonts.ready')
            page.wait_for_function("document.querySelector('#arena')?.dataset.engine !== 'loading'")
        # Hold the next animation frame at a transient cue, without changing
        # state or compositing a screenshot. Only actual game controls are used.
        cue = next((step[6:] for step in item['steps'] if step.startswith('frame:')), None)
        holding_preview = False
        if cue:
            page.evaluate("""cue => {
              const native = window.requestAnimationFrame.bind(window);
              let held = false;
              window.requestAnimationFrame = callback => native(function tick(t) {
                if (held || document.querySelector(cue)) {
                  held = true;
                  return native(tick);
                }
                callback(t);
              });
              window.resumeCapture = () => {
                window.requestAnimationFrame = native;
                cue = ':not(*)';
                held = false;
              };
            }""", cue)
        for selector in item['steps']:
            if selector.startswith('key:'):
                page.keyboard.press(selector[4:])
            elif selector.startswith('select:'):
                target, value = selector[7:].split('=', 1)
                page.locator(target).select_option(value)
            elif selector.startswith('range:'):
                target, value = selector[6:].split('=', 1)
                control = page.locator(target)
                current = int(control.input_value())
                destination = int(value)
                control.focus()
                key = 'ArrowRight' if destination > current else 'ArrowLeft'
                for _ in range(abs(destination - current)):
                    page.keyboard.press(key)
                if int(control.input_value()) != destination:
                    raise RuntimeError(f'range input did not reach {destination}: {target}')
            elif selector.startswith('down:'):
                page.keyboard.down(selector[5:])
            elif selector.startswith('up:'):
                page.keyboard.up(selector[3:])
            elif selector.startswith('delay:'):
                page.wait_for_timeout(int(selector[6:]))
            elif selector.startswith('drag:'):
                target, distance = selector[5:].rsplit(':', 1)
                box = page.locator(target).first.bounding_box()
                if not box:
                    raise RuntimeError(f'cannot drag missing target: {target}')
                x = box['x'] + box['width'] / 2
                y = box['y'] + box['height'] / 2
                page.mouse.move(x, y)
                page.mouse.down()
                page.mouse.move(x + int(distance), y, steps=8)
                page.mouse.up()
            elif selector.startswith('preview:'):
                target, distance = selector[8:].rsplit(':', 1)
                box = page.locator(target).first.bounding_box()
                if not box:
                    raise RuntimeError(f'cannot preview missing target: {target}')
                x = box['x'] + box['width'] / 2
                y = box['y'] + box['height'] / 2
                page.mouse.move(x, y)
                page.mouse.down()
                page.mouse.move(x + int(distance), y, steps=5)
                page.wait_for_timeout(100)
                holding_preview = True
            elif selector.startswith('cell:'):
                col, row = (int(value) for value in selector[5:].split(',', 1))
                board = page.locator('#field').evaluate("""el => ({
                  rect: el.getBoundingClientRect().toJSON(),
                  x: Number(el.dataset.gridX), y: Number(el.dataset.gridY),
                  tile: Number(el.dataset.tileSize), gap: Number(el.dataset.tileGap)
                })""")
                pitch = board['tile'] + board['gap']
                page.mouse.click(board['rect']['x'] + board['x'] + col * pitch + board['tile'] / 2,
                                 board['rect']['y'] + board['y'] + row * pitch + board['tile'] / 2)
            elif selector.startswith('cue:'):
                # Check each frame for a short reaction window, then continue input.
                page.wait_for_function("s => !!document.querySelector(s)", arg=selector[4:])
            elif selector.startswith(('wait:', 'frame:')):
                page.locator(selector.split(':', 1)[1]).first.wait_for()
            else:
                page.locator(selector).first.click()
        stage.screenshot(animations='disabled', path=str(ROOT / 'apps' / item['file']))
        if holding_preview:
            page.mouse.up()
        if cue:
            page.evaluate('window.resumeCapture()')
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
