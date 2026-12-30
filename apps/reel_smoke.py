"""Roll, lock, edit and recover an idea through the mobile and desktop UI."""
import json
import shutil
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright

from arcade_smoke import Project
from check import check, check_design, load, read


def snapshot(page):
    page.wait_for_selector('#studio:not([aria-busy=true]) [data-reel=genre] [data-value]')
    reels = page.locator('#studio [data-reel]')
    assert reels.count() == 6
    labels = reels.evaluate_all("""els => Object.fromEntries(els.map(el =>
        [el.dataset.reel, el.querySelector('[data-value]').innerText.trim()]))""")
    assert set(labels) == {'genre', 'action', 'goal', 'twist', 'world', 'feel'}
    title = page.inner_text('#reelTitle').strip()
    pitch = [page.inner_text(key).strip() for key in ('#reelPitch', '#reelChoice', '#reelRecovery')]
    assert title and all(pitch) and all(labels.values())
    return labels, title, pitch


def advanced(page):
    page.wait_for_selector('#mix [data-id=genre]')
    values = page.locator('#mix [data-id]').evaluate_all("""els => Object.fromEntries(
        els.map(el => {
            const select = el.querySelector('[data-op=pick]');
            const custom = el.querySelector('[data-op=custom]');
            return [el.dataset.id, custom ? '+' + custom.value : select?.value];
        }))""")
    assert len(values) == 16 and all(values.values()), values
    return values


def verify(browser, root, mobile):
    page = browser.new_page(is_mobile=mobile, has_touch=mobile,
                            permissions=['clipboard-read', 'clipboard-write'],
                            reduced_motion='no-preference' if mobile else 'reduce')
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.set_default_timeout(8000)
    press = page.tap if mobile else page.click
    sizes = [(375, 812), (430, 932), (320, 568)] if mobile else [(1280, 800)]
    page.goto(root + 'apps/')
    initial, _, _ = snapshot(page)
    page.evaluate('document.fonts.ready')
    for width, height in sizes:
        page.set_viewport_size(dict(width=width, height=height))
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
        assert page.is_visible('#spin') and page.is_hidden('#mix')
        assert page.locator('#studio button:visible').evaluate_all(
            'els => els.every(el => el.offsetWidth >= 44 && el.offsetHeight >= 44)'), width

    press('#studio [data-lock=genre]')
    assert page.get_attribute('[data-lock=genre]', 'aria-pressed') == 'true'
    # With a genre locked the UI should offer exactly its supported actions.
    reels = {r['id']: r['items'] for r in read('taxonomy/reels')}
    genre = next(item for item in reels['genre'] if item['title'] == initial['genre'])
    press('#studio [data-choose=action]')
    actions = page.locator('#reelPicker[open] button[data-item]:enabled')
    actions.first.wait_for()
    assert set(actions.evaluate_all('els => els.map(e => e.dataset.item)')) == set(genre['actions'])
    page.keyboard.press('Escape')
    page.wait_for_selector('#reelPicker', state='hidden')
    assert page.evaluate("document.activeElement.matches('[data-choose=action]')")

    press('#studio [data-choose=world]')
    page.wait_for_selector('#reelPicker[open] button[data-item]')
    choice = max((item for item in reels['world'] if item['title'] != initial['world']),
                 key=lambda item: len(item['title']))
    press(f'#reelPicker button[data-item="{choice["id"]}"]')
    page.wait_for_selector('#reelPicker', state='hidden')
    assert page.get_attribute('[data-lock=world]', 'aria-pressed') == 'true'
    before = snapshot(page)
    assert before[0] == dict(initial, world=choice['title'])
    assert page.locator('[data-reel=world] [data-value]').evaluate(
        'el => el.offsetHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1')
    press('#spin')
    rolled, _, _ = snapshot(page)
    assert rolled['genre'] == initial['genre'] and rolled['world'] == choice['title']
    assert rolled != before[0], 'no unlocked reel changed'
    press('#reelUndo')
    assert snapshot(page) == before

    press('#reelCopy')
    prompt = page.evaluate('navigator.clipboard.readText()')
    assert all(text in prompt for text in [before[1], *before[2]])
    press('#reelLink')
    url = page.evaluate('navigator.clipboard.readText()')
    assert url.startswith(root + 'apps/?roll=') and url.endswith('#studio')
    other = browser.new_page()
    other.goto(url)
    assert snapshot(other) == before
    assert set(other.locator('[data-lock][aria-pressed=true]').evaluate_all(
        'els => els.map(el => el.dataset.lock)')) == {'world', 'genre'}
    other.goto(root + 'apps/?roll=broken#studio')
    assert snapshot(other)[0] == initial
    other.close()
    press('#reelEdit')
    values = advanced(page)
    field = '[data-id=action] input[type=text]'
    assert page.is_checked('[data-id=action] [data-op=lock]') and page.is_editable(field)
    page.fill(field, '手动调整核心动作')
    page.keyboard.press('Tab')
    press('#roll')
    assert page.input_value(field) == '手动调整核心动作'
    press('header a[href="#studio"]')
    assert snapshot(page) == before
    press('#reelSave')
    press('header a[href="#archive"]')
    page.wait_for_selector('#saved [data-open]')
    page.reload()
    with page.expect_download() as event:
        press('#export')
    local = json.loads(event.value.path().read_text())
    assert len(local) == 1 and local[0]['title'] == before[1], local
    data = load()
    data['idea'] += local
    check(data, read('taxonomy/dimensions'))
    entry = f'#saved article:has([data-open="{local[0]["id"]}"])'
    press(entry + ' .gdd summary')
    assert page.input_value(entry + ' [data-field=core]') == before[2][0]
    loop = page.input_value(entry + ' [data-field=loop]')
    assert all(text in loop for text in before[2][1:])
    with page.expect_download() as handoff:
        press(entry + ' [data-gdd]')
    package = json.loads(handoff.value.path().read_text())
    check_design(package['design'], package['idea'])
    assert package['idea'] == local[0]
    assert values['growth'][1:] in package['design']['resources']
    assert values['scene'][1:] in package['design']['scope']
    press(entry + ' [data-open]')
    assert snapshot(page) == before
    press('#reelEdit')
    assert advanced(page) == values
    press('header a[href="#studio"]')
    if not mobile:
        press('#lever')
        assert snapshot(page)[0] != before[0]
    for key in initial:
        selector = f'#studio [data-lock="{key}"]'
        if page.get_attribute(selector, 'aria-pressed') == 'false':
            press(selector)
    assert page.is_disabled('#spin')
    press('#reelUnlock')
    assert page.is_enabled('#spin')
    assert not page.locator('#studio [data-lock][aria-pressed=true]').count()
    if mobile:
        old = snapshot(page)
        page.evaluate("""() => {
          const spin = document.querySelector('#spin');
          spin.click();
          spin.click();
          location.hash = 'library';
        }""")
        page.wait_for_selector('#library')
        press('header a[href="#studio"]')
        assert snapshot(page) == old
        assert not page.locator('.strip').count()
    assert not errors, errors
    page.close()
    print('PASS', 'portrait touch' if mobile else 'desktop reduced motion',
          'six reels, locks, spin, undo, editor, export and restore', flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        root = f'http://127.0.0.1:{server.server_port}/Game-Idea-Lab/'
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        try:
            verify(browser, root, mobile=True)
            verify(browser, root, mobile=False)
        finally:
            browser.close()
            server.shutdown()
