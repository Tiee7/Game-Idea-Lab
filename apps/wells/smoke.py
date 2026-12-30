"""Exercise the scout, alternating shifts, relics and persistence on both renderers."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from functools import partial
import shutil

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def run(browser, url, fallback=False):
    page = browser.new_page(viewport={"width": 1280, "height": 830}, has_touch=True)
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    if fallback:
        page.add_init_script("""
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type,...args) {
            return type === "webgl2" ? null : original.call(this,type,...args);
        };
        """)
    page.goto(url)
    page.wait_for_selector("#board[data-phase=play]")
    for width in (1280, 320, 375):
        page.set_viewport_size(dict(width=width, height=825))
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
    if fallback:
        assert page.get_attribute("#isles", "data-renderer") == "canvas"
    page.check("#pair")
    for index, island in enumerate(("1,0", "1,1", "1,-1", "1,-2", "-1,0", "-2,1")):
        assert ("乙" if index % 2 else "甲") in page.inner_text("#role")
        page.tap(f'[data-id="{island}"]')
        page.tap("#build")
        page.wait_for_selector(f'#board[data-linked="{index+1}"]')
        if index in (1, 3):
            assert page.locator("#options button").count() == 3
            page.tap("#options button:first-child")
    page.wait_for_selector('#board[data-phase="won"]')
    page.reload()
    page.wait_for_selector("#journal:text('已解锁')")
    page.click('[data-map="1"]')
    page.click('[data-id="0,-1"]')
    page.click("#build")
    page.click("#retry")
    assert page.get_attribute("#board", "data-linked") == "0"
    assert not errors, errors
    print("PASS", page.get_attribute("#isles", "data-renderer"), "mobile, duo, relics, win, unlock, retry")
    page.close()


if __name__ == "__main__":
    handler = partial(Quiet, directory=str(Path(__file__).resolve().parents[2]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            for fallback in (False, True):
                run(browser, f"http://127.0.0.1:{server.server_port}/apps/wells/", fallback)
        finally:
            browser.close()
            server.shutdown()
