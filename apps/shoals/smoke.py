"""Check co-op handoff, sonar, record, draft and saved progress."""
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
    page.wait_for_selector("#shoals[data-phase=dive]")
    for width in (1280, 768, 375, 320):
        page.set_viewport_size(dict(width=width, height=840))
        assert page.evaluate("document.body.scrollWidth <= innerWidth"), width
    if fallback:
        assert page.get_attribute("#deep", "data-renderer") == "canvas"
    page.tap("[data-i='0']")
    page.tap("#sonar")
    assert "古珠" in page.inner_text("#route")
    page.tap("#dive")
    assert "琥珀" in page.inner_text("#turn")
    assert page.is_disabled("[data-i='2']")
    page.reload()
    page.wait_for_selector('#shoals[data-count="1"]')
    for n in [6,5,4,2,3]:
        page.keyboard.press(str(n))
        page.keyboard.press("Enter")
    page.wait_for_selector("#shoals[data-phase=draft]")
    record = page.inner_text("#best")
    page.tap("#options button:first-child")
    assert "流萤渊" in page.inner_text("#layer")
    assert "产氧 2" in page.inner_text("#inventory")
    page.tap("#again")
    assert page.inner_text("#best") == record
    page.tap("#shuffle")
    assert page.inner_text("#best") == "纪录 0"
    assert not errors,errors
    print("PASS",page.get_attribute("#deep","data-renderer"),"handoff, sonar, save, draft, best, new chart")
    page.close()


if __name__ == "__main__":
    handler = partial(Quiet, directory=str(Path(__file__).resolve().parents[2]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            for fallback in (False, True):
                run(browser, f"http://127.0.0.1:{server.server_port}/apps/shoals/", fallback)
        finally:
            browser.close()
            server.shutdown()
