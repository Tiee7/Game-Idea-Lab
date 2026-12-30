"""Aim, mistime a shot, reload, then clear two chapters with both observers."""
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
    page.goto(root + "apps/mirror/")
    page.wait_for_selector("#glass-12:enabled")
    for width in [1280,820,375,320]:
        page.set_viewport_size(dict(width=width, height=844))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        assert page.locator("#glass-12").bounding_box()["width"] >= 44
    page.tap("#glass-12")
    assert page.locator(".selected").count()==5
    page.tap("#fire")
    page.keyboard.press("Space")
    assert "偏早" in page.inner_text("#log")
    page.reload()
    page.tap("#undo")
    for step,cell in enumerate([12,18,6]):
        if step==1:
            page.tap("#fire")
        if step==2:
            page.tap("#b")
        page.tap("#glass-"+str(cell))
        page.keyboard.press("Space")
        page.wait_for_function("document.querySelector('#room').dataset.cue==='hit'")
        page.keyboard.press("Space")
        assert "命中" in page.inner_text("#log")
    page.reload()
    page.wait_for_selector('#room[data-phase="clear"]')
    assert "第 2 章" in page.inner_text("#chapter")
    page.tap("#retry")
    assert "余弹 3" in page.inner_text("#ammo")
    page.tap('a[href="../?preset=mirror#mix"]')
    page.wait_for_url("**/apps/?preset=mirror#mix")
    assert not errors, errors
    print("PASS mirror")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1",0),Project) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            verify(browser.new_page(has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
