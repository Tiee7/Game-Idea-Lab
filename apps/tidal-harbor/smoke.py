"""Minimal Playwright smoke test for apps/tidal-harbor/ (desktop + 375px touch)."""
import threading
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
            browser = p.chromium.launch()
            ctx = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
            page = ctx.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
            page.goto(f"http://127.0.0.1:{port}/apps/tidal-harbor/")
            page.wait_for_selector("#start:enabled")
            page.tap("#start")
            page.tap("#risk")
            assert int(page.inner_text("#score")) > 0
            page.tap("#reset")
            assert int(page.inner_text("#score")) == 0
            assert not errors, errors
            browser.close()
            print("PASS tidal-harbor smoke (375px touch)")
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
