"""Win the first three stamps and restore day two with the real controls."""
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
    page.goto(root + "apps/town/")
    page.wait_for_selector("#tea")
    for width in [1280, 820, 375, 320]:
        page.set_viewport_size(dict(width=width, height=844))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        assert page.locator("#stop-1").bounding_box()["width"] > 44
    page.tap("#tea")
    page.tap("#stop-6")
    for i in "122445":
        page.keyboard.press(i)
    assert page.is_enabled("#depart")
    page.tap("#depart")
    page.keyboard.press("p")
    page.reload()
    page.wait_for_selector("#pause")
    assert page.inner_text("#pause") == "继续"
    page.tap("#pause")
    for _ in range(3):
        page.wait_for_function("document.querySelector('#timer').dataset.cue==='hit'")
        page.keyboard.press("Space")
    assert "已送 3" in page.inner_text("#sent")
    page.tap("#next")
    page.tap("#sort")
    page.tap("#upgrade")
    page.reload()
    page.wait_for_selector("#guide")
    assert "第 2 天" in page.inner_text("#title")
    assert "仓 2" in page.inner_text("#ledger")
    page.tap("#again")
    assert page.is_visible("#tea")
    page.tap('a[href="../?preset=town#mix"]')
    page.wait_for_url("**/apps/?preset=town#mix")
    assert not errors, errors
    print("PASS town")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1",0),Project) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            verify(browser.new_page(has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
