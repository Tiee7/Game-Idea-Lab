"""Verify bastion through actual game inputs."""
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
    page.goto(root + "apps/bastion/")
    page.wait_for_selector("#reset:enabled")
    for width in [1280, 768, 375, 320]:
        page.set_viewport_size(dict(width=width, height=845))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.tap("#boat-0")
    page.wait_for_selector("#handoff")
    page.keyboard.press("Space")
    assert page.locator(".boat i").count()==0
    page.keyboard.press("1")
    page.tap("#undo")
    assert page.locator(".boat i").count()>0
    for a,b,c in [[0,0,0],[3,0,0],[5,1,0],[7,0,0],[8,2,1]]:
        page.tap(f"#boat-{a}")
        page.tap('#helm')
        if c:
            page.tap('#boost')
        page.keyboard.press(str(b+1))
    page.wait_for_selector('.stage[data-state=won]')
    page.tap("#next")
    assert page.inner_text("#area")=="铜礁"
    page.tap("#reset")
    assert not errors, errors
    print("PASS bastion: touch, keyboard, game decisions and restart")

if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            verify(browser.new_page(has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
