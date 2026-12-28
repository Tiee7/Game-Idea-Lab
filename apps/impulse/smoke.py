"""Exercise the four actual downbeats and verify pause, stack and retry controls."""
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
    page.goto(root + "apps/impulse/")
    page.wait_for_selector("#play:enabled")
    for width in [1280, 768, 375, 320]:
        page.set_viewport_size(dict(width=width, height=845))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.tap("#play")
    page.keyboard.press("Space")
    page.wait_for_selector(".stage[data-state=paused]")
    page.tap("#next")
    for i, key in enumerate("DFJK"):
        page.wait_for_function("k => document.querySelector('.stage').dataset.cue === k",arg=key)
        if i<2:
            page.keyboard.press(key.lower())
        else:
            b=page.locator("canvas").bounding_box()
            page.touchscreen.tap(b["x"]+b["width"]*(111+i*126)/600, b["y"]+b["height"]*.85)
    page.wait_for_selector(".stage[data-state=plan]")
    assert "5/16" in page.inner_text("#count"), page.inner_text(".hud")
    page.click("#left")
    page.keyboard.press("Space")
    page.wait_for_selector(".stage[data-state=lost]")
    page.click("#next")
    assert "0/16" in page.inner_text("#count")
    assert not errors, errors
    print("PASS impulse: mobile, pause, hand and keyboard strikes, break, loss and reset")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            verify(browser.new_page(has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
