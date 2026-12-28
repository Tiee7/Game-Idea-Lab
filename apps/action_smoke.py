"""Check the three playable builds through the catalog, mixer and archive."""
import shutil
import sys
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright
from arcade_smoke import Project
from check import read


def check_loading(page, root):
    """Hold each module until the game has actually displayed its initial controls."""
    for slug, start in [('beacon', '#start'), ('blade', '#launch'), ('ember', '#start')]:
        pending = []
        page.route('**/play.js', lambda route: pending.append(route), times=1)
        page.goto(root + 'apps/' + slug + '/', wait_until='commit')
        button = page.locator(start)
        button.wait_for(state='attached')
        assert button.is_hidden() or button.is_disabled(), slug
        assert pending, slug
        pending[0].continue_()
        page.wait_for_load_state()
        page.wait_for_selector(start + ":enabled")
        assert button.is_visible() and button.is_enabled(), slug
    print('PASS startup with delayed game modules', flush=True)


def firefight(p):
    p.click('#start')
    p.wait_for_selector('.stage[data-status="running"]')
    p.keyboard.down('Space')
    try:
        p.wait_for_selector('#kills:text("1 / 9")')
    finally:
        p.keyboard.up('Space')
    p.click('#reload')
    p.wait_for_selector('#ammo:text("换弹")')
    p.click('#pause')
    p.wait_for_selector('.stage[data-status="paused"]')
    p.click('#pause')
    p.wait_for_selector('#ammo:text("8 / 8")')
    p.click('#east')
    assert p.inner_text('#kills') == '0 / 9'
    p.click('#start')
    p.click('#restart')
    p.wait_for_selector('.stage[data-status="ready"]')


def duel(p):
    p.click('#launch')
    p.wait_for_selector('#court[data-phase="windup"]')
    p.click('#pause')
    p.wait_for_selector('#court[data-state="paused"]')
    p.click('#launch')
    p.click('#restart')
    p.wait_for_function('document.querySelector("#court").dataset.lit === "true"')
    p.keyboard.press('l')
    p.wait_for_selector('#court[data-phase="stunned"]')
    p.click('#slash')
    p.wait_for_selector('#log:text("破防追击")')
    p.click('#restart')
    p.click('#dodge')
    p.wait_for_function('document.querySelector("#court").dataset.action === "dodge"')


def dungeon(p):
    p.click('#start')
    p.click('#dash')
    p.wait_for_selector('#dash:disabled')
    p.click('#pause')
    p.wait_for_selector('#hall[data-state="paused"]')
    p.click('#start')
    p.wait_for_selector('#offers button')
    choices = p.locator('#offers strong').all_text_contents()
    assert len(set(choices)) == 3
    p.locator('#offers button').first.click()
    p.wait_for_selector('#hall[data-room="2"]')
    assert choices[0] in p.inner_text('#log')
    p.click('#pause')
    p.click('#retry')
    p.wait_for_selector('#hall[data-room="1"]')
    assert choices[0] not in p.inner_text('#log')


def verify(p, root):
    errors = []
    p.on('pageerror', lambda err: errors.append(str(err)))
    p.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    p.set_default_timeout(30000)
    examples = {i['id']: i for i in read('ideas/catalog')}
    genes = {g['id']: g for g in read('genes/catalog')}
    for slug, genre, play in [('beacon', '第一人称射击', firefight),
                              ('blade', '第三人称动作', duel),
                              ('ember', '肉鸽动作', dungeon)]:
        item = examples['idea.' + slug]
        p.goto(root)
        p.wait_for_selector('.game')
        p.fill('#search', genre + '游戏')
        game = p.locator(f'.game[href="apps/{slug}/"]')
        assert game.count() == 1 and game.get_attribute('href') == f'apps/{slug}/'
        p.click(f'[data-view="gdd.{slug}"]')
        p.click('#viewer .next')
        p.wait_for_function('document.querySelector("#shot").naturalWidth > 0')
        assert '2 / 2' in p.inner_text('#caption')
        p.click('#start')
        p.wait_for_selector('.stage canvas')
        for width in [1280, 320, 375]:
            p.set_viewport_size(dict(width=width, height=825))
            assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'), (slug, width)
        play(p)
        p.click(f'a[href="../?preset={slug}#mix"]')
        p.wait_for_selector(f'[data-preset={slug}][aria-current=true]')
        assert p.is_checked('#genreBox [data-op=lock]')
        assert p.inner_text('#pick-genre') == genre
        for key in item['gene_refs']:
            dim = genes[key]['dimension']
            assert p.input_value(f'[data-id={dim}] select') == key
        for dim, text in item['custom'].items():
            assert p.input_value(f'[data-id={dim}] input[type=text]') == text
        assert len(item['gene_refs']) + len(item['custom']) == 16
        p.click('#undo')
        assert p.inner_text('#pick-genre') == '推理解谜'
        p.click(f'[data-preset={slug}]')
        assert item['title'] in p.inner_text('#lineage')
        p.click(f'#presets a[href="{slug}/index.html"]')
        p.click('a[href="../../#games"]')
        p.wait_for_selector('.game')
        p.click('a[href="apps/"]')
        p.click('a[href="#archive"]')
        p.fill('#query', item['title'])
        p.click('#saved a.play')
        p.wait_for_selector('.stage canvas')
        assert item['title'] in p.title()
        assert not errors, errors
        print('PASS', slug, 'play, reset, navigation, 16 dimensions, undo, archive', flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        try:
            public = 'https://tiee7.github.io/Game-Idea-Lab/'
            local = f'http://127.0.0.1:{server.server_port}/Game-Idea-Lab/'
            if '--public' not in sys.argv:
                check_loading(browser.new_page(), local)
            verify(browser.new_page(has_touch=True), public if '--public' in sys.argv else local)
        finally:
            browser.close()
