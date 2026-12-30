"""Chromium checks for the playable rail tactics loop and mobile layout."""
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
            errors = []
            page = browser.new_page(viewport={"width": 1280, "height": 900})
            page.set_default_timeout(6000)
            page.on("pageerror", lambda error: errors.append(str(error)))
            response = page.goto(f"http://127.0.0.1:{port}/apps/blackrail/", wait_until="networkidle")
            assert response and response.status == 200
            page.wait_for_selector("#world canvas")
            assert page.locator("#launch").is_enabled()
            page.locator("#launch").click()
            page.wait_for_function("document.querySelector('#arena').dataset.phase === 'playing'")
            assert page.locator("#chapter-label").inner_text().startswith("01")

            # The ordered command cycle moves the vanguard, shields the core, then drives.
            page.locator('[data-action="step"]').click()
            assert "澄" in page.locator("#operator-title").inner_text()
            page.locator('[data-action="guard"]').click()
            assert "律" in page.locator("#operator-title").inner_text()
            page.locator('[data-action="drive"]').click()
            assert page.locator("#arena").get_attribute("data-engine-x") == "1"
            assert "岚" in page.locator("#operator-title").inner_text()

            # Pause freezes the next command; resume leaves the same chapter state intact.
            page.locator("#pause").click()
            assert page.locator("#arena").get_attribute("data-phase") == "paused"
            assert page.locator("#resume").is_visible()
            page.keyboard.press("KeyJ")
            assert page.locator("#arena").get_attribute("data-engine-x") == "1"
            page.locator("#resume").click()
            assert page.locator("#arena").get_attribute("data-phase") == "playing"
            assert page.locator("#arena").get_attribute("data-engine-x") == "1"

            # A real rail choice is available only at a switch and is reflected by the engine.
            page.locator('[data-action="step"]').click()
            page.locator('[data-action="guard"]').click()
            page.locator('[data-action="drive"]').click()
            assert page.locator("#arena").get_attribute("data-engine-x") == "2"
            page.locator('[data-action="jump"]').click()
            page.locator('[data-action="guard"]').click()
            assert page.locator("#lane-choice").is_visible()
            page.locator('[data-lane="1"]').click()
            assert page.locator("#arena").get_attribute("data-engine-x") == "3"
            assert page.locator("#arena").get_attribute("data-engine-lane") == "1"
            assert "黑轨" in page.locator("#message").inner_text()

            # All main touch sizes fit without page-level horizontal scrolling.
            for width, height in [(320, 568), (375, 812), (430, 932), (768, 1024), (1280, 900)]:
                page.set_viewport_size({"width": width, "height": height})
                page.wait_for_timeout(120)
                metrics = page.evaluate("({scroll:document.documentElement.scrollWidth, width:innerWidth, stage:document.querySelector('#arena').getBoundingClientRect().width})")
                assert metrics["scroll"] <= metrics["width"] + 1, (width, metrics)
                assert metrics["stage"] > 0, (width, metrics)

            assert page.locator("#pause").is_visible()
            assert page.locator(".manual summary").is_visible()
            assert not errors, errors

            # Fresh page recovers the saved campaign; the reset button clears it deliberately.
            page.reload(wait_until="networkidle")
            assert page.locator("#resume").is_visible()
            page.locator("#resume").click()
            assert page.locator("#arena").get_attribute("data-phase") == "playing"
            page.locator("#reset").click()
            assert page.locator("#arena").get_attribute("data-phase") == "opening"
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    print("blackrail smoke: launch, three-role cycle, switch, pause/resume, autosave, 5 viewport widths: pass")


if __name__ == "__main__":
    main()
