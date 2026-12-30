"""Refit after a round-trip, navigate freely and continue after reloading."""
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
    page.goto(root + "apps/horizon/")
    page.wait_for_selector("#port-1:enabled")
    for width in [1280, 820, 375, 320]:
        page.set_viewport_size(dict(width=width, height=844))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.tap("#port-3")
    page.tap("#pause")
    assert page.inner_text("#pause") == "继续"
    page.tap("#reset")
    page.tap("#port-1")
    page.tap("#pick-1")
    page.reload()
    page.wait_for_selector("#port-6:enabled")
    assert page.is_disabled("#port-1")
    page.tap("#port-6")
    page.wait_for_function("document.querySelector('#chart').dataset.cue==='hit'")
    page.keyboard.press("Space")
    page.tap("#pick-1")
    page.reload()
    page.wait_for_selector("#home:enabled")
    page.tap("#home")
    assert page.get_attribute("#chart", "data-cue") == "idle"
    page.tap("#part-1")
    assert "4 / 4" in page.inner_text("#shield")
    page.reload()
    page.tap("#next")
    assert "第 2" in page.inner_text("#wave")
    page.tap("#sea", position={"x":100,"y":80})
    page.wait_for_selector('#chart[data-phase="sail"]')
    page.tap("#reset")
    page.tap('a[href="../?preset=horizon#mix"]')
    page.wait_for_url("**/apps/?preset=horizon#mix")
    assert not errors, errors
    print("PASS horizon")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1",0),Project) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            verify(browser.new_page(has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
