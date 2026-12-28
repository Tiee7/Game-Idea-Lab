"""Test the catalog and all gameplay through the GitHub Pages project prefix."""
import shutil
import sys
from threading import Thread
from http.server import ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from check import read
from smoke import Quiet, ROOT


class Project(Quiet):
    def translate_path(self, path):
        prefix = '/Game-Idea-Lab/'
        route = urlsplit(path).path
        if not route.startswith(prefix):
            return str(ROOT / 'missing')
        file = (ROOT / route[len(prefix):]).resolve()
        return str(file if file.is_relative_to(ROOT) else ROOT / 'missing')


def arcade(p, root):
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    p.set_default_timeout(12000)
    p.goto(root)
    p.wait_for_selector('.game')
    games = [g for g in read('ideas/designs') if g.get('prototype') and g.get('arcade')]
    expected = ['apps/' + g['prototype'].removesuffix('index.html') for g in games]
    links = p.locator('#cards a.game').evaluate_all("cards => cards.map(a => a.getAttribute('href'))")
    assert len(links) >= 51 and sorted(links) == sorted(expected)
    assert links[0] == 'apps/reef/'
    assert p.inner_text('#count') == f'{len(links)} 款'
    card = p.locator('#cards article:has([data-view="gdd.reef"])')
    assert card.locator('h3').inner_text() == '白俄罗斯方块'
    assert card.locator('a.game').get_attribute('href') == 'apps/reef/'
    cover = card.locator('a.game img')
    assert cover.get_attribute('src') == 'apps/covers/reef.webp'
    cover.evaluate('img => img.decode()')
    p.evaluate('document.fonts.ready')
    for width in (1360, 900, 768, 640, 420, 375, 320):
        p.set_viewport_size({'width': width, 'height': 830})
        assert p.evaluate('document.body.scrollWidth <= innerWidth'), width
    p.set_viewport_size({'width': 375, 'height': 830})
    p.click('#more')
    p.click('#kinds button:text-is("集换式卡牌")')
    assert p.locator('.game[href="apps/skein/"]').is_visible()
    assert p.is_hidden('#kinds')
    p.click('#more')
    p.keyboard.press('Escape')
    assert p.is_hidden('#kinds')
    p.click('#filters button:text-is("解谜")')
    assert p.locator('.game').count() >= 2
    p.fill('#search', '折光')
    assert p.locator('.game').count() == 1
    p.click('#cards .keep')
    p.reload()
    p.wait_for_selector('.game')
    p.click('#favs')
    assert p.locator('.game').count() == 1
    p.click('[data-view="gdd.prism"]')
    p.keyboard.press('ArrowRight')
    p.wait_for_function('document.querySelector("#shot").naturalWidth > 0')
    assert '2 / 2' in p.inner_text('#caption')
    p.click('#start')
    p.wait_for_selector('[data-mirror]')
    for _ in range(3):
        p.click('[data-mirror="0"]')
    assert '用尽' in p.inner_text('#voyage')
    p.click('#restart')
    for mirrors in [[2,3,4],[0,1,2,5],[2,4,8,9],[3,4,5,6,8],[2,3,5,7,8],[2,3,4,5,7,11]]:
        for i in mirrors:
            p.click(f'[data-mirror="{i}"]')
        assert '双束就位' in p.inner_text('#voyage')
        p.click('#next')
    print('PASS catalog, filters, favorites, screenshots, six mirror levels', flush=True)
    p.click('a[href="../../#games"]')
    p.wait_for_selector('.game[href="apps/prism/"]')
    assert p.get_attribute('#favs', 'aria-pressed') == 'true'
    assert p.locator('.game').count() == 1
    p.click('#all')
    p.click('a[href="apps/tide/"].game')
    for route in ('BHD','EGDI','BEJH','BMDJF','GLIEB','BLPIRO'):
        for k in route:
            p.click(f'[data-island="{ord(k)-65}"]')
        assert '全岛送达' in p.inner_text('#voyage'), route
        assert p.evaluate('document.body.scrollWidth <= innerWidth')
        if route != 'BHD':
            assert not p.is_visible('#response')
        p.click('#next')
    print('PASS six island levels, mobile navigation', flush=True)
    p.click('a[href="../../#games"]')
    p.click('a[href="apps/orbit/"].game')
    p.click('#launch')
    p.wait_for_selector('#launch', state='hidden')
    p.click('#switch')
    p.wait_for_function("document.querySelector('#voyage').textContent.includes('10 分')")
    p.keyboard.press('p')
    assert '继续' in p.inner_text('#launch')
    p.click('#launch')
    p.wait_for_function("document.querySelector('#voyage').textContent.includes('航行结束')")
    p.click('#launch')
    assert '3/3' in p.inner_text('#voyage')
    p.click('#pause')
    p.click('a[href="../../#games"]')
    p.click('a[href="apps/"]')
    p.wait_for_selector('#board article')
    assert not errors, errors
    print('PASS orbit switch, score, pause, loss, retry, lab entry', flush=True)


def reef(p, root):
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    p.set_default_timeout(8000)
    p.goto(root)
    p.wait_for_selector('#feature [data-keep="gdd.reef"]')
    assert '本期精选' in p.inner_text('#feature small')
    assert p.inner_text('#feature h1') == '白俄罗斯方块'
    game = next(g for g in read('ideas/designs') if g['id'] == 'gdd.reef')
    banner = root + 'apps/' + game['arcade']['banner']
    assert p.locator('#feature').evaluate("""async (feature, src) => {
        if (!getComputedStyle(feature).backgroundImage.includes(src)) return false;
        const image = new Image();
        image.src = src;
        await image.decode();
        return image.naturalWidth > 0 && image.naturalHeight > 0;
    }""", banner), banner
    launch = p.locator('#feature a.hot')
    assert launch.inner_text() == '开始游戏' and launch.get_attribute('href') == 'apps/reef/'
    p.set_viewport_size({'width': 320, 'height': 568})
    keep = p.locator('#feature .keep')
    keep.tap()
    assert p.get_attribute('#cards [data-keep="gdd.reef"]', 'aria-pressed') == 'true'
    assert keep.inner_text() == '已收藏'
    assert keep.bounding_box()['y'] == launch.bounding_box()['y']
    for button in (keep, launch):
        box = button.bounding_box()
        assert box['height'] >= 44 and box['y'] + box['height'] <= 568, box
    keep.tap()
    assert p.get_attribute('#cards [data-keep="gdd.reef"]', 'aria-pressed') == 'false'
    launch.tap()
    p.wait_for_url(root + 'apps/reef/')
    p.wait_for_selector('#start:enabled')
    assert '白俄罗斯方块' in p.title()
    p.evaluate('document.fonts.ready')
    for width, height in ((360, 683), (375, 830), (320, 568)):
        p.set_viewport_size({'width': width, 'height': height})
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
        board = p.locator('#board').bounding_box()
        assert board['width'] >= 180, (width, board)
        for selector in ('#board', '#left', '#right', '#down', '#rotate', '#drop'):
            box = p.locator(selector).bounding_box()
            assert box['width'] >= 44 and box['height'] >= 44, (width, selector, box)
            assert 0 <= box['x'] <= width - box['width'], (width, selector, box)
            assert 0 <= box['y'] <= height - box['height'], (height, selector, box)
        start = p.locator('#start').bounding_box()
        for axis, size in (('x', 'width'), ('y', 'height')):
            assert 0 <= start[axis] - board[axis] <= board[size] - start[size], (width, start)
        assert p.locator('#start span').evaluate("""label => {
            const text = document.createRange();
            text.selectNodeContents(label);
            return text.getClientRects().length === 1;
        }"""), width
    p.set_viewport_size({'width': 1280, 'height': 720})
    p.click('#start')
    p.wait_for_selector('#board[data-x="18"]')
    p.keyboard.press('a')
    p.wait_for_selector('#board[data-x="17"]')
    p.keyboard.press('ArrowRight')
    p.wait_for_selector('#board[data-x="18"]')
    p.keyboard.down('ArrowRight')
    try:
        p.wait_for_function("Number(document.querySelector('#board').dataset.x) >= 21")
    finally:
        p.keyboard.up('ArrowRight')

    p.reload()
    p.click('#start')
    p.keyboard.press('Enter')
    p.wait_for_function("Number(document.querySelector('#lines').textContent) === 6")
    p.keyboard.press('p')
    p.wait_for_selector('#pause[aria-pressed="true"]')
    p.keyboard.press('p')
    p.wait_for_selector('#pause[aria-pressed="false"]')
    for turn, key in enumerate(('ArrowUp', 'w', 'Space', 'j'), 1):
        p.keyboard.press(key)
        p.wait_for_selector(f'#board[data-turn="{turn}"]')

    p.set_viewport_size({'width': 375, 'height': 830})
    assert p.evaluate('document.body.scrollWidth <= innerWidth')
    x = int(p.get_attribute('#board', 'data-x'))
    p.tap('#left')
    p.wait_for_selector(f'#board[data-x="{x - 1}"]')
    p.tap('#board')
    p.wait_for_selector('#board[data-turn="5"]')
    x = int(p.get_attribute('#board', 'data-x'))
    # Playwright's touchscreen only supports tapping. Send moves while the
    # real touch pointer is down, so the board still gets native capture.
    p.locator('#board').evaluate("""board => {
        board.addEventListener('pointerdown', e => {
            for (const dx of [12, 24, 36, 48]) {
                board.dispatchEvent(new PointerEvent('pointermove', {
                    bubbles: true, cancelable: true, pointerType: 'touch',
                    pointerId: e.pointerId, isPrimary: true, buttons: 1,
                    clientX: e.clientX + dx, clientY: e.clientY
                }));
            }
        }, {once: true});
    }""")
    p.tap('#board')
    assert int(p.get_attribute('#board', 'data-x')) >= x + 3
    assert p.get_attribute('#board', 'data-turn') == '5'
    p.click('a[href="../../#games"]')
    p.wait_for_url(root + '#games')
    p.wait_for_selector('a.game[href="apps/reef/"]')
    reef_challenge(p)
    assert not errors, errors
    print('PASS reef microsteps, repeat, six rows, pause, turns, portrait, tap, drag, return', flush=True)


def reef_challenge(p):
    p.click('a.game[href="apps/reef/"]')
    p.click('#start')
    assert p.inner_text('#power') == '6'
    p.click('#items')
    for item in ('swap', 'freeze', 'patch', 'tide'):
        p.wait_for_selector(f'#kit #{item}')
    assert p.is_disabled('#tide')
    p.click('#freeze')
    p.wait_for_selector('#kit', state='hidden')
    assert p.inner_text('#power') == '3'

    p.click('#recover')
    p.wait_for_selector('#rescue')
    assert p.is_disabled('#seal')
    # The opening reef has one track, at most 15 steps right of a solution.
    for _ in range(15):
        p.click('#back')
        if p.is_enabled('#seal'):
            break
    assert p.is_enabled('#seal')
    p.click('#forward')
    assert p.is_disabled('#seal')
    p.click('#back')
    p.click('#seal')
    p.wait_for_selector('#rescue', state='hidden')
    assert p.inner_text('#power') == '3' and int(p.inner_text('#lines')) == 0

    p.click('#pause')
    p.click('#choose')
    p.locator('#stages button').first.click()
    p.click('#start')
    p.keyboard.press('Enter')
    p.wait_for_selector('#board[data-x="24"]')
    assert p.inner_text('#power') == '7'
    p.click('#recover')
    p.wait_for_selector('#board[data-x="18"]')
    assert p.inner_text('#power') == '6'
    for turns, target in [(1, 12), (0, 36), (0, 12), (0, 30)]:
        for _ in range(turns):
            p.keyboard.press('ArrowUp')
        dx = target - int(p.get_attribute('#board', 'data-x'))
        for _ in range(abs(dx)):
            p.keyboard.press('ArrowRight' if dx > 0 else 'ArrowLeft')
        p.wait_for_selector(f'#board[data-x="{target}"]')
        p.keyboard.press('Enter')
    p.wait_for_selector('#summary')
    assert '通关' in p.inner_text('#summary')
    p.click('#choose')
    p.click('#endless')
    p.click('#start')
    assert int(p.inner_text('#lines')) == 0 and p.inner_text('#power') == '6'
    print('PASS reef tools, manual rescue, undo, first dive, endless restart', flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        try:
            public = 'https://tiee7.github.io/Game-Idea-Lab/'
            local = f'http://127.0.0.1:{server.server_port}/Game-Idea-Lab/'
            root = public if '--public' in sys.argv else local
            arcade(browser.new_page(), root)
            reef(browser.new_page(has_touch=True), root)
        finally:
            browser.close()
            server.shutdown()
