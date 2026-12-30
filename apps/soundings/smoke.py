"""Check touch steering, route changes, undo, full win, chart selection and restart."""
from pathlib import Path
from threading import Thread
from http.server import ThreadingHTTPServer
import shutil
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from arcade_smoke import Project


def verify(page, root):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(response.url) if response.status >= 400 else None)
    page.set_default_timeout(15000)
    page.goto(root + "apps/soundings/")
    page.wait_for_selector("#send:enabled")
    for width in [1280, 768, 375, 320]:
        page.set_viewport_size(dict(width=width, height=845))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.tap("#sea", position={"x": 60, "y": 128})
    page.tap("#reset")
    page.tap("#send")
    page.wait_for_selector(".stage[data-state=plan]")
    assert "1 / 3" in page.inner_text("#count")
    page.tap("#undo")
    assert "0 / 3" in page.inner_text("#count")
    page.keyboard.press("Space")
    for x,y in [(420,227), (631,257)]:
        page.wait_for_selector(".stage[data-state=plan]")
        b=page.locator("canvas").bounding_box()
        page.touchscreen.tap(b["x"]+x*b["width"]/960,b["y"]+y*b["height"]/600)
        page.tap("#send")
    page.wait_for_selector(".stage[data-state=won]")
    page.tap("#next")
    assert "北溟" in page.inner_text("#area")
    page.tap("#maps button:first-child")
    assert "3 次" in page.inner_text("#best")
    page.keyboard.press("ArrowUp")
    page.tap("#send")
    page.keyboard.press("r")
    assert "6 / 6" in page.inner_text("#fuel")
    assert not errors, errors
    print("PASS soundings: mobile steering, undo, course, complete, record, reset")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            verify(browser.new_page(has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
