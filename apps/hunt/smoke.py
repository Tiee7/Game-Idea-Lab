"""Follow visible station prompts, resume an upgrade and use the pulse."""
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
    page.goto(root + "apps/hunt/")
    page.wait_for_selector("#launch:enabled")
    for width in [1280, 820, 375, 320]:
        page.set_viewport_size(dict(width=width, height=844))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.tap("#launch")
    page.tap("#pause")
    assert page.inner_text("#pause") == "继续"
    page.tap("#pause")
    for i,lane in enumerate(["in","out","out","in","out","in"]):
        page.wait_for_selector(f'#arena[data-station="{i}"]')
        page.keyboard.press("ArrowLeft" if lane=="in" else "ArrowRight")
        if i==1:
            page.keyboard.press("Space")
            assert page.is_disabled("#pulse")
    page.wait_for_selector('#arena[data-phase="dock"]')
    page.tap("#part-1")
    page.reload()
    page.wait_for_selector("#next")
    assert "每芯产矿 2" in page.inner_text("#build")
    page.tap("#next")
    assert "焦炉" in page.inner_text("#title")
    page.tap("#launch")
    page.tap("#retry")
    assert page.is_visible("#launch")
    page.tap('a[href="../?preset=hunt#mix"]')
    page.wait_for_url("**/apps/?preset=hunt#mix")
    assert not errors, errors
    print("PASS hunt")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1",0),Project) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            verify(browser.new_page(has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
