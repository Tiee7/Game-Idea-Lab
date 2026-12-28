"""Verify sector through actual game inputs."""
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
    page.goto(root + "apps/sector/")
    page.wait_for_selector("#reset:enabled")
    for width in [1280, 768, 375, 320]:
        page.set_viewport_size(dict(width=width, height=845))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.tap("#rail button:first-child")
    page.keyboard.press("p")
    page.wait_for_selector(".stage[data-state=pause]")
    page.tap("#next")
    page.tap("#back")
    for d in "011022022101":
        page.keyboard.press("qwe"[int(d)])
    page.wait_for_selector(".stage[data-state=won]")
    page.tap("#next")
    assert "盘轴厂" in page.inner_text("#area")
    page.keyboard.press("r")
    assert page.inner_text("#right")=="已派 0"
    assert not errors, errors
    print("PASS sector: touch, keyboard, game decisions and restart")

if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            verify(browser.new_page(has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
