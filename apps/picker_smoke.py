"""Use the same picker interactions locally and under the public Pages prefix."""
import shutil
import sys
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright
from arcade_smoke import Project
from check import read


def portrait(browser, root):
    p = browser.new_page(viewport={'width': 320, 'height': 640},
                         has_touch=True, is_mobile=True)
    p.set_default_timeout(8000)
    p.goto(root + 'apps/#mix')
    p.wait_for_selector('#pick-genre')

    def touch_targets():
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert p.evaluate("""() => [...document.querySelectorAll(
          'header a, main button, main summary, main input:not([type=checkbox]), main textarea, .play'
        )].filter(el => el.offsetHeight).every(el => el.offsetHeight >= 44 && el.offsetWidth >= 44)""")

    def unobstructed(selector):
        assert p.eval_on_selector(selector, """el => {
          const r = el.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight &&
            el.contains(document.elementFromPoint(r.left + r.width/2, r.top + r.height/2));
        }"""), selector

    touch_targets()
    p.tap('[data-jump=settings]')
    unobstructed('#roll')
    p.tap('#pick-mode')
    p.tap('[data-value=random]')
    p.tap('#batch')
    p.tap('[data-batch="2"]')
    unobstructed('#save')
    p.tap('a[href="#library"]')
    p.tap('[data-jump=cases]')
    unobstructed('[data-jump=genes]')
    unobstructed('#find')
    p.tap('[data-jump=genes]')
    p.locator('#catalog summary').first.tap()
    touch_targets()
    p.tap('a[href="#archive"]')
    p.fill('#query', 'idea.tide')
    p.tap('.gdd summary')
    touch_targets()
    p.eval_on_selector('.play', 'el => el.scrollIntoView()')
    unobstructed('#query')
    unobstructed('nav a[aria-current=page]')
    p.close()
    print('PASS portrait touch targets, search, navigation and jumps')


def verify(p, root):
    errors = []
    p.on('pageerror', lambda err: errors.append(str(err)))
    p.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    p.set_default_timeout(12000)
    p.goto(root)
    p.wait_for_selector('.game')
    p.fill('#search', 'MOBA')
    assert p.is_visible('#empty') and p.is_visible('.explore')
    for term, slug in [('第三人人称动作游戏', 'blade'), ('动作肉鸽游戏', 'ember')]:
        p.fill('#search', term)
        assert p.locator(f'.game[href="apps/{slug}/"]').count() == 1
    p.fill('#search', 'FPS')
    expected = set()
    for game in read('ideas/designs'):
        if not game.get('prototype'):
            continue
        arcade = game['arcade']
        fields = [game['title'], *arcade['categories'], arcade['pitch'], arcade['mode']]
        if any('fps' in field.lower() for field in fields):
            expected.add('apps/' + game['prototype'].removesuffix('index.html'))
    found = p.locator('.game').evaluate_all('links => links.map(a => a.getAttribute("href"))')
    assert expected and len(found) == len(expected) and set(found) == expected
    p.click('.explore')
    p.wait_for_selector('#pick-genre')
    fps = 'gene.fps'
    current = lambda: p.input_value('#genreBox select')
    assert current() == fps
    p.click('#pick-genre')
    options = p.locator('#pickList [role=option]')
    genres = {g['id'] for g in read('genes/catalog')
              if g['dimension'] == 'genre' and g['status'] == 'active'}
    assert set(options.evaluate_all('rows=>rows.map(r=>r.dataset.value)')) == genres
    p.click('[data-family="射击竞技"]')
    assert options.count() >= 8
    for term, expected in [('FPS', fps), ('第一人称', fps),
                           ('第三人称动作游戏', 'gene.third-person-action'),
                           ('第三人人称动作游戏', 'gene.third-person-action'),
                           ('肉鸽动作', 'gene.action-roguelike'),
                           ('动作肉鸽', 'gene.action-roguelike'),
                           ('first-person shooter', fps), ('搜打撤', 'gene.extraction'),
                           ('MMORPG', 'gene.mmorpg'), ('实时战略', 'gene.rts'),
                           ('Counter-Strike 2', None), ('MOBA', 'gene.moba')]:
        p.fill('#pickQuery', term)
        if term == 'Counter-Strike 2':
            assert p.locator('[data-value="gene.fps"]').count()
        elif expected:
            assert options.first.get_attribute('data-value') == expected, term
    p.fill('#pickQuery', '没有这个类型xyz')
    assert not options.count()
    p.click('.noMatch button')
    assert options.count() == len(genres)
    p.fill('#pickQuery', '射击')
    p.keyboard.press('ArrowDown')
    selected = p.locator('.cursor').get_attribute('data-value')
    p.keyboard.press('Enter')
    assert current() == selected
    assert p.evaluate('document.activeElement.id') == 'pick-genre'
    p.click('#pick-genre')
    p.fill('#pickQuery', 'fps')
    p.keyboard.press('Enter')
    assert current() == fps
    p.check('[data-id=mood] [data-op=lock]')
    p.uncheck('[data-id=scene] [data-op=on]')
    p.click('#applyCase')
    assert '瞄准射击' in p.inner_text('#summary')
    assert '视线判定' in p.inner_text('#summary')
    assert '对战场地' not in p.inner_text('#summary')
    p.click('#batch')
    assert p.locator('#results article').count() == 5
    p.click('[data-batch="1"]')
    assert p.is_checked('#genreBox [data-op=lock]')
    p.click('#roll')
    assert current() == fps
    p.click('#genreBox [data-evidence]')
    p.wait_for_selector('#catalog details[open]')
    p.click('[data-ref="case.steam-730"]')
    assert '/app/730/' in p.locator('#catalog details[open] a').first.get_attribute('href')
    p.fill('#find', 'MOBA')
    p.locator('#catalog summary').first.click()
    p.click('[data-use="gene.moba"]')
    assert current() == 'gene.moba'
    p.click('#pick-genre')
    p.keyboard.press('Escape')
    assert current() == 'gene.moba'
    p.click('#undo')
    assert current() == fps
    for width,height in [(320,640),(375,810),(844,390),(768,1024),(1440,900)]:
        p.set_viewport_size({'width':width,'height':height})
        assert p.evaluate('document.body.scrollWidth<=innerWidth'), width
        p.click('#pick-genre')
        p.click('[data-family="策略战术"]')
        assert p.evaluate("""() => [...document.querySelectorAll('#pickList,#families,#picker')]
          .every(el=>el.scrollWidth<=el.clientWidth+1)"""), width
        assert p.evaluate("""() => [...document.querySelectorAll('#families button, #picker .pickHead button, #customPick, #pick-genre')]
          .every(b=>b.offsetHeight>=44 && b.offsetWidth>=44)"""), width
        p.click('[data-value="gene.rts"]')
        assert current() == 'gene.rts'
    p.click('#pick-genre')
    p.click('#customPick')
    p.fill('#genreBox input[type=text]', '自定义<追逐>')
    p.keyboard.press('Tab')
    p.click('#roll')
    assert '自定义<追逐>' in p.inner_text('#summary')
    assert not errors, errors
    print('PASS',root,len(genres),'genres, aliases, keyboard, cases, batch, library, 5 sizes')


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        try:
            root = ('https://tiee7.github.io/Game-Idea-Lab/' if '--public' in sys.argv else
                    f'http://127.0.0.1:{server.server_port}/Game-Idea-Lab/')
            verify(browser.new_page(has_touch=True), root)
            portrait(browser, root)
        finally:
            browser.close()
            server.shutdown()
