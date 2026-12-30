"""Check selection, preview, scrolling, harvesting and moving to the second map."""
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
    page.goto(root + "apps/orchard/")
    page.wait_for_selector("#cell-1")
    for width in [1280, 820, 375, 320]:
        page.set_viewport_size(dict(width=width, height=844))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        rect = page.locator("#cell-24").bounding_box()
        assert rect["width"] >= 44 and rect["height"] >= 44
    page.tap("#map-4")
    page.tap("#mode-1")
    page.tap("#cell-6")
    page.tap("#ok")
    assert "雾地" not in page.get_attribute("#cell-0", "aria-label")
    page.tap("#undo")
    assert "雾地" in page.get_attribute("#cell-0", "aria-label")
    page.tap("#map-1")
    for i in [1,0,2,4,12,20]:
        page.tap("#cell-"+str(i))
        page.tap("#ok")
    assert page.inner_text("#threat") == "粮入满仓"
    page.tap("#ok")
    assert "雾田" in page.inner_text("#name")
    page.tap('a[href="../?preset=orchard#mix"]')
    page.wait_for_url("**/apps/?preset=orchard#mix")
    assert not errors, errors
    print("PASS orchard")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1",0),Project) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            verify(browser.new_page(has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
