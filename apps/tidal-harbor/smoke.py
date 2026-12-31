"""Playwright check for the Phaser harbor board and its 375px touch layout."""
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
            for width in (375, 1280):
                context = browser.new_context(viewport={"width": width, "height": 900}, has_touch=width == 375)
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
                page.goto(f"http://127.0.0.1:{port}/apps/tidal-harbor/", wait_until="networkidle")
                page.wait_for_selector("#start:enabled")
                page.locator("#start").click()
                page.locator('[data-node="1"]').click()
                page.locator("#scan").click()
                assert "未扫描节点" not in page.locator('[data-node="1"]').get_attribute("aria-label")
                before = page.locator("#dock-label").inner_text()
                if page.locator("#dispatch").is_enabled():
                    page.locator("#dispatch").click()
                    assert page.locator("#dock-label").inner_text() != before
                page.locator("#pause").click()
                page.locator("#resume").click()
                assert page.locator("#board").get_attribute("data-engine") == "phaser"
                assert page.locator("canvas").count() == 1
                assert page.locator("#storm-label").inner_text().startswith("下次风暴：")
                page.reload(wait_until="networkidle")
                page.wait_for_selector("#resume:visible")
                page.locator("#resume").click()
                assert page.locator("#board").get_attribute("data-phase") == "play"
                if width == 375:
                    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                assert not errors, errors
                context.close()
            browser.close()
            print("PASS tidal-harbor (375px touch + 1280px desktop)")
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
