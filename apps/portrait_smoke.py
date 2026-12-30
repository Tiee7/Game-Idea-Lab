"""Exercise touch navigation and check each game at three phone sizes."""
import shutil
import sys
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright

from arcade_smoke import Project
from check import read


def catalog(page, root):
    page.goto(root)
    page.wait_for_selector('#home.active')
    page.tap('#all')
    assert page.locator('#all.active').count()
    for width, height in [(320, 568), (375, 812), (430, 932)]:
        page.set_viewport_size(dict(width=width, height=height))
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        targets = '.nav > *, #filters button, #cards .try, #cards .keep, #cards [data-view]'
        assert page.locator(targets).evaluate_all(
            'els => els.every(el => el.offsetWidth >= 44 && el.offsetHeight >= 44)')
    page.set_viewport_size(dict(width=320, height=568))
    page.tap('#more')
    page.tap('#kinds [data-kind="卡牌"]')
    assert page.locator('.game[href="apps/skein/"]').is_visible()
    assert page.locator('.game').count() >= 1
    page.tap('#home')
    page.tap('#find')
    assert page.evaluate('document.activeElement.id') == 'search'
    page.keyboard.insert_text('星')
    page.keyboard.press('Enter')
    page.tap('[data-view="gdd.orbit"]')
    page.locator('#shot').evaluate('img => img.decode()')
    box = page.locator('#shot').bounding_box()
    touch = page.context.new_cdp_session(page)
    # Move over several frames like a real finger, slowing down before release.
    gesture = [('touchStart', .85)] + [('touchMove', x) for x in (.75, .62, .48, .34, .23, .16, .15)]
    for event, x in gesture + [('touchEnd', None)]:
        points = [] if x is None else [dict(x=box['x'] + box['width'] * x, y=box['y'] + box['height']/2)]
        touch.send('Input.dispatchTouchEvent', dict(type=event, touchPoints=points))
        page.evaluate('new Promise(requestAnimationFrame)')
    assert page.inner_text('#caption').startswith('2 /')
    page.locator('#shot').evaluate('img => img.decode()')
    page.tap('#viewer #start')
    page.wait_for_selector('#launch:enabled')
    page.tap('a[href="../../#games"]')
    page.wait_for_selector('.game')
    assert page.input_value('#search') == '星'
    page.tap('#all')
    card = page.locator('article:has([data-view="gdd.prism"])')
    card.evaluate("el => el.scrollIntoView({block: 'center'})")
    y = card.bounding_box()['y']
    card.locator('.try').tap()
    page.wait_for_selector('[data-mirror]')
    page.tap('a[href="../../#games"]')
    card.wait_for()
    assert abs(card.bounding_box()['y'] - y) < 4
    print('PASS portrait tabs, targets, categories, search, swipe and return position', flush=True)


def games(page, root, selected):
    designs = [d for d in read('ideas/designs') if d.get('prototype')]
    checked = set()
    for design in designs:
        name = design['prototype'].split('/')[0]
        if selected and name not in selected:
            continue
        page.goto(root + 'apps/' + name + '/')
        page.wait_for_selector('.stage')
        page.evaluate('document.fonts.ready')
        guide = page.locator('#game-guide')
        if guide.count():
            content = page.locator('#' + guide.get_attribute('aria-controls'))
            assert not content.is_visible(), name
            guide.tap()
            assert content.is_visible(), name
            guide.tap()
            assert not content.is_visible(), name
        for width, height in [(320, 568), (375, 812), (430, 932)]:
            page.set_viewport_size(dict(width=width, height=height))
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (name, width)
            for target in ('a[href="../../#games"]', '#fullscreen'):
                box = page.locator(target).first.bounding_box()
                assert box and min(box['width'], box['height']) >= 44, (name, width, target, box)
                assert 0 <= box['x'] <= width - box['width'] + 1, (name, width, target, box)
            rect = page.locator('.stage').first.bounding_box()
            assert rect and 0 <= rect['x'] <= width - rect['width'] + 1, (name, width, rect)
            assert 0 <= rect['y'] < height * .7, (name, width, rect)
            if width == 375:
                assert rect['y'] + rect['height'] <= height or name in ('archivist', 'cipher'), (name, rect)
        checked.add(name)
        print('PASS', name, flush=True)
    assert checked == (selected or {d['prototype'].split('/')[0] for d in designs})


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        root = f'http://127.0.0.1:{server.server_port}/Game-Idea-Lab/'
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        try:
            errors = []
            page = browser.new_page(is_mobile=True, has_touch=True, viewport=dict(width=320, height=568))
            page.on('pageerror', lambda err: errors.append(str(err)))
            catalog(page, root)
            games(page, root, set(sys.argv[1:]))
            assert not errors, errors
        finally:
            browser.close()
            server.shutdown()
