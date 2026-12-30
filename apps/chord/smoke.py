"""Check shared keyboard, branching communications, manual tuning and ending."""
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
    page.wait_for_selector("#chord[data-phase=dispatch]")
    for width in (1280, 768, 375, 320):
        page.set_viewport_size(dict(width=width, height=840))
        assert page.evaluate("document.body.scrollWidth <= innerWidth"), width
    if fallback:
        assert page.get_attribute("#desk", "data-renderer") == "canvas"
    page.tap("[data-route='1']")
    page.keyboard.press("p")
    assert page.get_attribute("#chord","data-paused") == "true"
    page.tap("#resume")
    page.keyboard.press("Space")
    assert "偏早" in page.inner_text("#log")
    page.tap("#restart")
    for station,key in [(1,'d'),(4,'d'),(5,'a')]:
        page.tap(f"[data-station='{station}']")
        page.keyboard.down(key)
        page.wait_for_function('document.querySelector("#chord").dataset.tuned==="true"')
        page.keyboard.up(key)
        page.wait_for_function('document.querySelector("#chord").dataset.ready==="true"')
        page.keyboard.press("Space")
        if station == 1:
            assert "十六个人" in page.inner_text("#line")
    assert page.get_attribute("#chord","data-phase") == "ending"
    assert "黎明的回声" in page.inner_text("#modal h2")
    assert not errors,errors
    print("PASS",page.get_attribute("#desk","data-renderer"),"tuning, pause, early, branch, ending")
    page.close()


if __name__ == "__main__":
    handler = partial(Quiet, directory=str(Path(__file__).resolve().parents[2]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            for fallback in (False, True):
                run(browser, f"http://127.0.0.1:{server.server_port}/apps/chord/", fallback)
        finally:
            browser.close()
            server.shutdown()
