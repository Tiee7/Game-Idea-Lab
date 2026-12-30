"""Exercise parry, pause, ordering, opening the next room and saving on both renderers."""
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
    page.wait_for_selector("#vault[data-phase=plan]")
    for width in (1280, 768, 375, 320):
        page.set_viewport_size(dict(width=width, height=840))
        assert page.evaluate("document.body.scrollWidth <= innerWidth"), width
    if fallback:
        assert page.get_attribute("#hall", "data-renderer") == "canvas"
    page.tap("[data-shrine='0']")
    page.tap("#cast")
    page.keyboard.press("p")
    assert page.get_attribute("#vault", "data-paused") == "true"
    page.tap("#supply button")
    page.keyboard.press("Space")
    page.wait_for_selector("#vault[data-phase=plan]")
    assert "2/4" in page.inner_text("#life")
    page.tap("#retry")
    page.tap("#exchange")
    assert "1" == page.inner_text("#queue b:first-child")
    page.tap("#retry")
    page.check("#slow")
    for j, key in enumerate("12123", 1):
        page.keyboard.press(key)
        page.keyboard.press("Space")
        page.wait_for_function('document.querySelector("#vault").dataset.lit === "true"')
        page.keyboard.press("Space")
        page.wait_for_selector(f'#vault[data-progress="{j}"]')
        page.wait_for_selector("#vault[data-phase=plan],#vault[data-phase=clear]")
    page.tap("#supply button:nth-child(2)")
    assert page.input_value("#rooms") == "1"
    page.reload()
    page.wait_for_selector("#vault[data-phase=plan]")
    assert page.input_value("#rooms") == "1"
    assert "×2" in page.inner_text("#exchange")
    assert not errors, errors
    print("PASS", page.get_attribute("#hall","data-renderer"), "pause, early, exchange, clear, reload")
    page.close()


if __name__ == "__main__":
    handler = partial(Quiet, directory=str(Path(__file__).resolve().parents[2]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            for fallback in (False, True):
                run(browser, f"http://127.0.0.1:{server.server_port}/apps/vault/", fallback)
        finally:
            browser.close()
            server.shutdown()
