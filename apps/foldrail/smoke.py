"""Exercise switch repair, aimed shot, pause and phone controls for Foldrail."""
import shutil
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
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
            errors = []
            context = browser.new_context(viewport={"width": 1280, "height": 900})
            page = context.new_page()
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
            page.goto(f"http://127.0.0.1:{port}/apps/foldrail/", wait_until="networkidle")
            page.wait_for_selector("#start:visible")
            assert page.title().startswith("折轨断锋")
            page.click("#start")
            page.wait_for_function("document.querySelector('#overlay').hidden")
            page.click("#drive-forward")
            assert page.inner_text("#turn") == "1"
            assert page.inner_text("#position") == "轨位 2 / 12"
            switch = page.locator("#switch-list [data-gate='1']")
            assert switch.is_enabled()
            page.click("#switch-list [data-gate='1']")
            assert "3 / 4" in page.inner_text("#circuit")
            assert page.locator("#fire").is_enabled()
            before = page.inner_text("#core")
            page.click("#fire")
            assert page.inner_text("#core") == before
            assert page.inner_text("#quota") == "1 / 4"
            page.click("#pause")
            assert page.is_visible("#overlay")
            page.click("#start")
            assert page.locator("#overlay").is_hidden()
            for width in (1280, 768, 375, 320):
                page.set_viewport_size({"width": width, "height": 860})
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width

            phone = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
            touch = phone.new_page()
            touch.on("pageerror", lambda error: errors.append(str(error)))
            touch.goto(f"http://127.0.0.1:{port}/apps/foldrail/", wait_until="networkidle")
            touch.tap("#start")
            touch.tap("#drive-forward")
            assert touch.inner_text("#turn") == "1"
            assert touch.evaluate("document.documentElement.scrollWidth <= innerWidth")
            touch.tap("#pause")
            assert touch.is_visible("#overlay")
            assert not errors, errors
            browser.close()
            print("PASS foldrail: WebGL entry, switch repair, shot, pause, desktop + 375px touch")
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
