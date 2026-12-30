"""Check cargo movement, technology, crew shifts and restoring a colony."""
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
    page.wait_for_selector("#dock[data-phase=idle]")
    for width in (1280, 768, 375, 320):
        page.set_viewport_size(dict(width=width, height=840))
        assert page.evaluate("document.body.scrollWidth <= innerWidth"), width
    if fallback:
        assert page.get_attribute("#sea", "data-renderer") == "canvas"
    def shift(selector):
        page.tap(f"[data-move={selector}]")
        page.wait_for_function('document.querySelector("#dock").dataset.ready === "true"')
        page.keyboard.press("Space")
        page.wait_for_selector("#dock[data-phase=idle],#dock[data-phase=clear]")

    page.tap("[data-move=L0]")
    page.keyboard.press("Space")
    assert "偏早" in page.inner_text("#log")
    page.tap("#reset")
    shift("L0")
    assert page.get_attribute("#dock","data-load") == "5"
    page.reload()
    page.wait_for_selector("#dock[data-phase=idle]")
    assert page.get_attribute("#dock","data-load") == "5"
    shift("R0")
    shift("R1")
    assert page.is_disabled('#cook') and page.is_disabled('#fix')
    page.tap("[data-tech='2']")
    page.tap("#stride")
    for step in ["R0","L1","L1","R2","R2"]:
        shift(step)
    assert page.get_attribute("#dock","data-phase") == "clear"
    page.tap("#next")
    assert "盐礁" in page.inner_text("#port")
    assert not errors, errors
    print("PASS",page.get_attribute("#sea","data-renderer"),"beat, save, shortage, double shift, next port")
    page.close()


if __name__ == "__main__":
    handler = partial(Quiet, directory=str(Path(__file__).resolve().parents[2]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            for fallback in (False, True):
                run(browser, f"http://127.0.0.1:{server.server_port}/apps/colony/", fallback)
        finally:
            browser.close()
            server.shutdown()
