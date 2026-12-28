"""Check driving, a live attack, pause, undo, upgrades and restore."""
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
    page.wait_for_selector("#flux[data-phase=drive]")
    for width in (1280, 768, 375, 320):
        page.set_viewport_size(dict(width=width, height=840))
        assert page.evaluate("document.body.scrollWidth <= innerWidth"), width
    if fallback:
        assert page.get_attribute("#floor", "data-renderer") == "canvas"
    def enter(cell):
        page.tap(f"[data-cell='{cell}']")
        if page.get_attribute("#flux","data-phase") == "attack":
            page.keyboard.press("Space")

    page.tap("#hint")
    assert page.locator(".suggest").count() == 1
    page.tap("[data-cell='8']")
    page.keyboard.press("p")
    assert page.get_attribute("#flux","data-paused") == "true"
    page.reload()
    page.wait_for_selector("#flux[data-paused=true]")
    page.tap("#choices button")
    page.keyboard.press("Space")
    page.tap("#undo")
    assert page.get_attribute("#flux","data-turn") == "0"
    for cell in [8,9,10,6,5]:
        enter(cell)
    assert page.get_attribute("#flux","data-phase") == "draft"
    page.tap("#choices button:last-child")
    assert "自律炮组" in page.inner_text("#inventory")
    page.reload()
    page.wait_for_selector("#flux[data-phase=drive]")
    assert page.get_attribute("#flux","data-turn") == "5"
    assert not errors,errors
    print("PASS",page.get_attribute("#floor","data-renderer"),"intercept, undo, draft, reload")
    page.close()


if __name__ == "__main__":
    handler = partial(Quiet, directory=str(Path(__file__).resolve().parents[2]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            for fallback in (False, True):
                run(browser, f"http://127.0.0.1:{server.server_port}/apps/flux/", fallback)
        finally:
            browser.close()
            server.shutdown()
