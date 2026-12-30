"""Exercise Lone Coil's Three.js scene, pipe tools, mobile input and fallback."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import shutil
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from arcade_smoke import Project


def tap(page, selector):
    item = page.locator(selector).first
    item.scroll_into_view_if_needed()
    box = item.bounding_box()
    assert box, selector
    page.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)


def cell(page, x, y, fallback=False):
    selector = f'#flat-board [data-cell="{x},{y}"]' if fallback else f'#cell-controls [data-cell="{x},{y}"]'
    page.locator(selector).click(force=True)


def responsive(page):
    for width in (1280, 1024, 900, 768, 620, 420, 375, 360, 320):
        page.set_viewport_size({"width": width, "height": 850})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.set_viewport_size({"width": 1190, "height": 820})
    for selector in ("#launch", "#scan", "#brace", "#rotate-cw", "#pause", "#restart"):
        assert page.locator(selector).bounding_box()["height"] >= 44, selector


def setup_page(browser, base, fallback=False):
    context = browser.new_context(viewport={"width": 1190, "height": 820}, has_touch=True)
    if fallback:
        context.add_init_script("""(() => { const original=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(type,...rest){ if(type==='webgl2') return null; return original.call(this,type,...rest); }; })()""")
    page = context.new_page()
    errors, bad = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: bad.append((response.status, response.url)) if response.status >= 400 else None)
    page.set_default_timeout(12000)
    page.goto(base + "apps/lonecoil/")
    page.wait_for_function("['three','flat'].includes(document.querySelector('#arena').dataset.engine)")
    assert page.locator("#arena").get_attribute("data-engine") == ("flat" if fallback else "three")
    responsive(page)
    return context, page, errors, bad


def play_three(page):
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    cell(page, 2, 2)
    page.click("#scan")
    page.wait_for_selector('#arena[data-active="1"][data-seen="25"]')
    page.click("#group-toggle")
    for x, y in ((1, 2), (1, 1), (2, 1), (3, 1)):
        cell(page, x, y)
    page.wait_for_selector("#group-rotate-ccw:enabled")
    page.click("#group-rotate-ccw")
    page.wait_for_selector('#arena[data-active="2"]')
    page.click("#brace")
    page.wait_for_selector('#arena[data-active="0"][data-core="4"]')
    tap(page, '[data-move="1,0"]')
    page.wait_for_selector('#arena[data-active="1"]')
    page.keyboard.press("p")
    page.wait_for_selector('#arena[data-phase="paused"]')
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    page.set_viewport_size({"width": 375, "height": 820})
    tap(page, '[data-move="0,1"]')
    page.wait_for_timeout(70)
    assert page.evaluate("getSelection().toString()") == ""
    page.reload()
    page.wait_for_selector('#arena[data-phase="paused"]')
    assert page.locator("#arena").get_attribute("data-active") == "2"
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')


def play_fallback(page):
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    cell(page, 2, 2, fallback=True)
    page.click("#scan")
    page.wait_for_selector('#arena[data-active="1"][data-seen="25"]')
    cell(page, 1, 2, fallback=True)
    page.click("#rotate-ccw")
    page.wait_for_selector('#arena[data-active="2"]')
    page.click("#brace")
    page.wait_for_selector('#arena[data-active="0"]')


def main():
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        base = f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/"
        try:
            context, page, errors, bad = setup_page(browser, base)
            play_three(page)
            assert not errors, errors
            assert not bad, bad
            context.close()
            fallback_context, fallback, errors, bad = setup_page(browser, base, fallback=True)
            play_fallback(fallback)
            assert not errors, errors
            assert not bad, bad
            fallback_context.close()
            print("PASS Three.js/fallback, scan, grouped pipe turn, pressure guard, pause, refresh save, mobile taps and 320–1280px layout", flush=True)
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    main()
