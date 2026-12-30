"""Exercise touch, aiming, handoff, dodge, restart and level selection."""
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
    page.goto(root + "apps/eclipse/")
    page.wait_for_selector("#launch:enabled")
    page.focus("#soundToggle")
    previous = page.get_attribute("#soundToggle", "aria-pressed")
    page.keyboard.press("Space")
    assert page.get_attribute("#soundToggle", "aria-pressed") != previous
    assert page.get_attribute("#field", "data-state") == "aim"
    page.click("#up")
    pitch = page.input_value("#pitch")
    page.keyboard.press("Space")
    assert page.get_attribute("#field", "data-state") == "flying"
    assert page.input_value("#pitch") == pitch
    page.click("#reset")
    for width in [1280, 820, 375, 320]:
        page.set_viewport_size(dict(width=width, height=845))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.tap("#sky", position={"x": 158, "y": 121})
    assert page.input_value("#pitch") != "35"
    page.tap("#reset")
    page.tap("#launch")
    page.wait_for_selector('#field[data-state="aim"]')
    assert "玄鸦" in page.inner_text("#turn")
    page.fill("#pitch", "-10")
    page.click("#launch")
    page.wait_for_selector('#field[data-state="won"]')
    page.click("#advance")
    assert page.get_attribute("#field", "data-level") == "2"
    page.keyboard.press("e")
    assert page.get_attribute("#dodge", "aria-pressed") == "true"
    page.keyboard.press("Space")
    page.wait_for_selector('#field[data-state="aim"]')
    assert page.is_disabled("#dodge")
    page.click("#map-5")
    assert page.is_enabled("#dodge")
    page.click("#launch")
    page.click("#reset")
    assert page.get_attribute("#field", "data-state") == "aim"
    assert "0 / 9" in page.inner_text("#score")
    page.click('a[href="../?preset=eclipse#mix"]')
    assert page.url.endswith("apps/?preset=eclipse#mix")
    assert not errors, errors
    print("PASS eclipse: mobile & desktop, touch, gravity, pilot handoff, shared dodge, retry and return")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            verify(browser.new_page(has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
