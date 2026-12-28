"""Play a complete perfect-defense route via real buttons and timing cues."""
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
    page.goto(root + "apps/rampart/")
    page.wait_for_selector("#fire:enabled")
    for width in [1280, 820, 375, 320]:
        page.set_viewport_size(dict(width=width, height=845))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    first = page.inner_text("#log")
    page.tap("#switch")
    assert first != page.inner_text("#log")
    page.tap("#reset")
    for turn in range(4):
        page.tap("#fire")
        if turn == 3:
            break
        page.wait_for_selector('#battle[data-signal="live"]')
        page.keyboard.press("Space")
        page.wait_for_selector('#battle[data-state="aim"]')
        assert "成功拦截" in page.inner_text("#log")
    page.wait_for_selector('#battle[data-state="won"]')
    assert "无伤" in page.inner_text("#end")
    page.tap("#next")
    page.wait_for_selector('#battle[data-level="2"]')
    page.tap("#fire")
    page.wait_for_selector('#battle[data-state="counter"]')
    page.keyboard.press("Space")
    assert "过早" in page.inner_text("#log")
    page.click("#line-5")
    assert "0 / 11" in page.inner_text("#seal")
    page.tap("#fire")
    page.tap("#reset")
    assert page.get_attribute("#battle","data-state") == "aim"
    page.click('a[href="../?preset=rampart#mix"]')
    assert page.url.endswith("apps/?preset=rampart#mix")
    assert not errors, errors
    print("PASS rampart: mobile layout, touch targeting, perfect defenses, next map, early fire, retry, return")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1",0),Project) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            verify(browser.new_page(has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
