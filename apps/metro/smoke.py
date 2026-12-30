"""Check urban expansion, defense, record retention and lost waves."""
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
    page.set_default_timeout(30000)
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
    page.wait_for_selector("#metro[data-phase=build]")
    for width in (1280, 768, 375, 320):
        page.set_viewport_size(dict(width=width, height=840))
        assert page.evaluate("document.body.scrollWidth <= innerWidth"), width
    if fallback:
        assert page.get_attribute("#sky", "data-renderer") == "canvas"
    page.tap("[data-district='3']")
    page.tap("[data-build='0']")
    assert page.is_disabled("[data-build='0']")
    page.tap("[data-build='1']")
    page.tap("#undo")
    assert "锁" in page.inner_text("[data-district='2']")
    page.tap("[data-build='2']")
    assert "锁" not in page.inner_text("[data-district='2']")
    page.tap("#launch")
    page.keyboard.press("p")
    assert page.get_attribute("#metro", "data-paused") == "true"
    page.tap("#accept")
    for lane in [0,1,0]:
        page.wait_for_function('i=>document.querySelector("#metro").dataset["lane"+i] === "true"',arg=lane)
        page.keyboard.press('d' if lane else 'a')
    page.wait_for_selector("#metro[data-phase=build]")
    assert "第 2 波" in page.inner_text("#wave")
    assert "人口 90" in page.inner_text("#stat")
    best = page.inner_text("#best")
    page.reload()
    page.wait_for_selector("#metro[data-phase=build]")
    assert page.inner_text("#best") == best
    assert not errors,errors
    print("PASS",page.get_attribute("#sky","data-renderer"),"district boundary, duplicate, pause, parry, score")
    page.close()


if __name__ == "__main__":
    handler = partial(Quiet, directory=str(Path(__file__).resolve().parents[2]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            for fallback in (False, True):
                run(browser, f"http://127.0.0.1:{server.server_port}/apps/metro/", fallback)
        finally:
            browser.close()
            server.shutdown()
