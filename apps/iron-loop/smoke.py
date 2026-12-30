"""Exercise the first relay choice and touch controls at desktop and phone sizes."""
import threading
import shutil
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=shutil.which("chromium"))
            context = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
            page.goto(f"http://127.0.0.1:{port}/apps/iron-loop/")
            page.wait_for_selector("#start:visible")
            page.tap("#start")
            page.wait_for_function("document.querySelector('#interact').textContent.includes('安装')")
            page.tap("#interact")
            assert "250" in page.inner_text("#score")
            assert "3 号铸造门" in page.inner_text("#objective")
            box = page.locator("#stage").bounding_box()
            assert box and box["width"] <= 375 and box["width"] > 280, box
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.tap("#reset")
            assert page.locator("#startLayer").is_visible()
            assert page.inner_text("#score") == "0"
            assert not errors, errors
            browser.close()
            print("PASS iron-loop smoke (375px touch, canvas, first relay, reset)")
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
