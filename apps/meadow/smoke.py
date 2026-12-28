"""Check vector map editing, row uniqueness, ordered symbols, aiming and field expansion."""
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
    page.goto(url)
    page.wait_for_selector("#meadow[data-phase=edit]")
    for width in (1280, 768, 375, 320):
        page.set_viewport_size(dict(width=width, height=840))
        assert page.evaluate("document.body.scrollWidth <= innerWidth"), width
    page.tap("#clear")
    page.tap("[data-cell='7']")
    page.tap("[data-cell='8']")
    assert "同一行" in page.inner_text("#log")
    page.tap("[data-tool='2']")
    page.tap("[data-cell='8']")
    assert "右棱镜" in page.get_attribute("[data-cell='8']","aria-label")
    page.tap("#default")
    for index,(path,heading) in enumerate([
        ([37,30,31],0),
        ([68,59,50,49,48,57],0),
        ([103,92,93,94,83,84,73,84],1)
    ]):
        assert page.locator("#cells button").count() == (7+index*2)**2
        page.tap("#launch")
        for tile in path:
            page.tap(f"[data-cell='{tile}']")
        for _ in range(4):
            if page.is_enabled("#shoot") and f"折射 {index} 次" in page.inner_text("#pilot"):
                break
            page.keyboard.press("e")
        assert page.is_enabled("#shoot")
        assert f"折射 {index} 次" in page.inner_text("#pilot")
        page.tap("#shoot")
        assert page.get_attribute("#meadow","data-phase") == "won"
        page.tap("#again")
    assert not errors,errors
    print("PASS SVG editor, row rule, three fields, direct and reflected shots")
    page.close()


if __name__ == "__main__":
    handler = partial(Quiet, directory=str(Path(__file__).resolve().parents[2]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            run(browser, f"http://127.0.0.1:{server.server_port}/apps/meadow/")
        finally:
            browser.close()
            server.shutdown()
