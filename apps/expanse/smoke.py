"""Check strategy, takeover, pulse, mission completion and restore."""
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
    page.wait_for_selector("#expanse[data-phase=plan]")
    for width in (1280, 768, 375, 320):
        page.set_viewport_size(dict(width=width, height=840))
        assert page.evaluate("document.body.scrollWidth <= innerWidth"), width
    if fallback:
        assert page.get_attribute("#orbit", "data-renderer") == "canvas"
    def move(code):
        page.tap(f"[data-hex={code}]")
        page.tap("#move")
        assert page.get_attribute("#expanse","data-unit") == code

    move("D3")
    move("C4")
    page.tap("[data-hex=B3]")
    assert "失去 1" in page.inner_text("#route")
    page.tap("#pulse")
    assert page.get_attribute("[data-hex=B3]","data-team") == "1"
    page.tap("#reset")
    move("D3")
    move("C4")
    page.reload()
    page.wait_for_selector("#expanse[data-unit=C4]")
    for cell in ["B3","B2","C2","D2","E2"]:
        move(cell)
    assert page.get_attribute("#expanse","data-phase") == "won"
    page.tap("#resume")
    assert "双极湾" in page.inner_text("#sector")
    assert not errors,errors
    print("PASS",page.get_attribute("#orbit","data-renderer"),"reveal, pulse, save, rival, extraction")
    page.close()


if __name__ == "__main__":
    handler = partial(Quiet, directory=str(Path(__file__).resolve().parents[2]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            for fallback in (False, True):
                run(browser, f"http://127.0.0.1:{server.server_port}/apps/expanse/", fallback)
        finally:
            browser.close()
            server.shutdown()
