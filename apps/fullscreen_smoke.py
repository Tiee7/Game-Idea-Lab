"""Check phone fullscreen, touch ownership and scrollable instructions."""
import shutil
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright

from arcade_smoke import Project


def drag_up(page, selector):
    box = page.locator(selector).bounding_box()
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    assert 100 < y < page.viewport_size['height'], (selector, box)
    touch = page.context.new_cdp_session(page)
    try:
        for dy in (0, 12, 34, 58, 78, 90, 94, 96):
            touch.send('Input.dispatchTouchEvent', dict(
                type='touchMove' if dy else 'touchStart', touchPoints=[dict(x=x, y=y - dy)]))
            page.evaluate('new Promise(requestAnimationFrame)')
        touch.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
        page.evaluate('new Promise(requestAnimationFrame)')
    finally:
        touch.detach()


def check_mode(page, active, native=False):
    page.wait_for_function("""([active, native]) =>
        document.documentElement.classList.contains('play-focus') === active &&
        document.querySelector('#fullscreen')?.getAttribute('aria-pressed') === String(active) &&
        !!document.fullscreenElement === native""", arg=[active, native])
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    box = page.locator('#fullscreen').bounding_box()
    assert box and min(box['width'], box['height']) >= 44, box
    for axis, size in [('x', 'width'), ('y', 'height')]:
        assert 0 <= box[axis] <= page.viewport_size[size] - box[size] + 1, box


def guide(page, scroller):
    # A short phone has enough overflow to catch a gesture going to the wrong target.
    page.tap('#game-guide')
    pane = page.locator(scroller)
    assert pane.evaluate('el => el.scrollHeight > el.clientHeight && !el.scrollTop')
    for selector in ['#matrix', '#restart']:
        drag_up(page, selector)
        assert pane.evaluate('el => el.scrollTop === 0 && !scrollY'), selector
    drag_up(page, '.how')
    page.wait_for_function('selector => document.querySelector(selector).scrollTop > 0', arg=scroller)
    if scroller == 'main':
        assert page.evaluate('scrollY === 0')
    page.tap('#game-guide')


def prism(page, root):
    page.goto(root + 'apps/prism/')
    page.wait_for_selector('[data-mirror]')
    page.evaluate('document.fonts.ready')
    guide(page, 'html')
    page.tap('[data-mirror="0"]')
    check_mode(page, False)
    page.tap('#fullscreen')
    check_mode(page, True, native=True)
    guide(page, 'main')
    page.evaluate('document.exitFullscreen()')
    check_mode(page, False)
    assert page.is_enabled('#back')
    print('PASS touch on board, controls and guide, browser exit, preserved puzzle', flush=True)


def reef(page, root, native):
    page.goto(root + 'apps/reef/')
    page.wait_for_selector('#start:enabled')
    page.evaluate('document.fonts.ready')
    check_mode(page, False)
    page.tap('#fullscreen')
    check_mode(page, True, native)
    page.tap('#start')
    page.wait_for_selector('#prompt', state='hidden')
    drag_up(page, '#board')
    drag_up(page, '#left')
    assert page.evaluate('scrollY === 0')
    page.set_viewport_size(dict(width=667, height=375))
    check_mode(page, True, native)
    page.tap('#left')
    page.set_viewport_size(dict(width=320, height=568))
    check_mode(page, True, native)
    assert not page.is_visible('#prompt')
    page.tap('#help')
    drag_up(page, '#instructions')
    page.wait_for_function('document.querySelector("#instructions").scrollTop > 0')
    if native:
        page.tap('#instructions button')
        page.tap('#fullscreen')
    else:
        page.keyboard.press('Escape')
        page.wait_for_selector('#instructions', state='hidden')
        check_mode(page, True)
        page.keyboard.press('Escape')
    check_mode(page, False)
    print('PASS reef, scrolling help and toggle exit, native =', native, flush=True)


def fallback(page, root):
    page.set_viewport_size(dict(width=375, height=812))
    page.add_init_script("""
        if (location.pathname.endsWith('/orbit/')) {
            Element.prototype.requestFullscreen = () =>
                Promise.reject(new TypeError('Blocked by embedded browser'));
        } else if (location.pathname.endsWith('/reef/')) {
            Element.prototype.requestFullscreen = Element.prototype.webkitRequestFullscreen = undefined;
        }
    """)
    page.goto(root + 'apps/orbit/')
    page.wait_for_selector('#launch:enabled')
    page.tap('#fullscreen')
    check_mode(page, True)
    page.tap('#launch')
    page.tap('#switch')
    page.tap('#fullscreen')
    check_mode(page, False)
    page.tap('a[href="../../#games"]')
    page.wait_for_selector('.game')
    assert not page.locator('html.play-focus').count()
    print('PASS rejected request, play and return to catalog', flush=True)
    page.set_viewport_size(dict(width=320, height=568))
    reef(page, root, native=False)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        root = f'http://127.0.0.1:{server.server_port}/Game-Idea-Lab/'
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        try:
            errors = []
            page = browser.new_page(has_touch=True, is_mobile=True, viewport=dict(width=320, height=568))
            page.on('pageerror', lambda e: errors.append(str(e)))
            prism(page, root)
            reef(page, root, native=True)
            fallback(page, root)
            assert not errors, errors
        finally:
            browser.close()
            server.shutdown()
