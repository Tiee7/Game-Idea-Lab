"""Check visible groups, the probe, rewards, a restored deck and undo."""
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
    page.goto(root + "apps/forge/")
    page.wait_for_selector("#node-4")
    for width in [1280,821,768,375,320]:
        page.set_viewport_size(dict(width=width, height=844))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        rect = page.locator("#node-15").bounding_box()
        assert min(rect["width"],rect["height"]) >= 44
    page.tap("#card-1")
    page.tap("#node-5")
    assert page.locator(".node[aria-pressed=true]").count()==5
    page.tap("#card-1")
    page.tap("#test")
    assert "试压反馈" in page.inner_text("#probe")
    page.tap("#fire")
    page.reload()
    page.tap("#team-1")
    page.tap("#node-2")
    page.tap("#fire")
    page.tap("#draft-0")
    assert "双翼" in page.inner_text("#wave")
    page.reload()
    page.tap("summary")
    assert "双影" in page.inner_text("#library")
    page.tap("#undo")
    page.tap("#draft-3")
    assert "双影" not in page.inner_text("#library")
    page.tap('a[href="../?preset=forge#mix"]')
    page.wait_for_url("**/apps/?preset=forge#mix")
    assert not errors, errors
    print("PASS forge")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1",0),Project) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            verify(browser.new_page(has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
