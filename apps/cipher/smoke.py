"""Exercise the machine board and forensic review on both renderers."""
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
    page.wait_for_selector("#investigation[data-phase=build]")
    for width in (1280, 820, 710, 375, 320):
        page.set_viewport_size(dict(width=width, height=900))
        assert page.evaluate("document.body.scrollWidth <= innerWidth"), width
    if fallback:
        assert page.get_attribute("#plant", "data-renderer") == "canvas"
    page.tap("[data-cell=D1]")
    assert page.inner_text("#charge") == "8/9"
    assert page.inner_text("#power") == "+2"
    page.tap("#undo")
    assert page.inner_text("#power") == "+1"
    page.tap("#hint")
    assert page.is_visible("[data-cell=D1].suggest")
    for position in "D1 B5 C1 A2 B2 D2 E2 A4 B4 D4 E4 C5".split():
        page.tap(f"[data-cell={position}]")
    page.wait_for_selector("#investigation[data-phase=deduce]")
    page.tap("#submit")
    page.tap("#records button:nth-child(1)")
    page.wait_for_selector("#investigation[data-phase=wrong]")
    page.tap("#confirm")
    page.tap("#submit")
    page.tap("#records button:nth-child(2)")
    page.wait_for_selector("#investigation[data-phase=won]")
    page.tap("#confirm")
    assert "青砾" in page.inner_text("#unit")
    page.tap("#reset")
    assert page.get_attribute("#investigation", "data-turn") == "0"
    assert not errors, errors
    print("PASS", page.get_attribute("#plant", "data-renderer"), "jump, undo, evidence, verdict, next file")
    page.close()


if __name__ == "__main__":
    handler = partial(Quiet, directory=str(Path(__file__).resolve().parents[2]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            for fallback in (False, True):
                run(browser, f"http://127.0.0.1:{server.server_port}/apps/cipher/", fallback)
        finally:
            browser.close()
            server.shutdown()
