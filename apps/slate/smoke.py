"""Use live parry cues, select the rail, escape and check the pause/retry controls."""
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
    page.goto(root + "apps/slate/")
    page.wait_for_selector("#parry:enabled")
    for width in [1280, 820, 375, 320]:
        page.set_viewport_size(dict(width=width, height=844))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.tap("#track-2")
    page.tap("#parry")
    page.tap("#pause")
    assert page.inner_text("#pause") == "继续"
    page.tap("#pause")
    for i,rail in enumerate([2,1,0,0,0]):
        if i:
            page.keyboard.press(str(rail+1))
        page.wait_for_function("""document.querySelector('#board').dataset.signal==='live'""")
        page.keyboard.press("Space")
        assert "弹反成功" in page.inner_text("#log")
    assert "列车驶入城门" in page.inner_text("#end")
    page.tap("#again")
    page.tap("#parry")
    page.keyboard.press("Space")
    assert "过早" in page.inner_text("#log")
    page.tap("#reset")
    assert page.get_attribute("#board","data-phase") == "ready"
    page.tap('a[href="../?preset=slate#mix"]')
    page.wait_for_url("**/apps/?preset=slate#mix")
    assert not errors, errors
    print("PASS slate")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1",0),Project) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            verify(browser.new_page(has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
