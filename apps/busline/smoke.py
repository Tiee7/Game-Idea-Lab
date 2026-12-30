"""Check the local-coop factory shooter in desktop and touch browser input."""
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import shutil
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from arcade_smoke import Project


def check_layout(page):
    for width in (1280, 1024, 768, 560, 420, 375, 360, 320):
        page.set_viewport_size({"width": width, "height": 900})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.set_viewport_size({"width": 1170, "height": 850})
    for selector in ("#launch", "#dir-up", "#dir-left", "#dir-down", "#dir-right", "#mode-move", "#mode-fire", "#mode-push", "#reload", "#pause", "#restart"):
        box = page.locator(selector).bounding_box()
        assert box and box["height"] >= 44, (selector, box)


def tap(page, selector):
    box = page.locator(selector).bounding_box()
    assert box
    page.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)


def play_desktop(browser, base):
    page = browser.new_page(viewport={"width": 1170, "height": 850})
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("response", lambda response: errors.append((response.status, response.url)) if response.status >= 400 else None)
    page.set_default_timeout(10000)
    page.goto(base + "apps/busline/")
    page.wait_for_selector('#arena[data-engine="phaser"]')
    check_layout(page)
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    page.click("#mode-push")
    page.click("#dir-right")
    page.wait_for_selector('#arena[data-active="1"]')
    assert page.locator("#log").inner_text().startswith("联组 A 沿母线推移")
    page.click("#mode-move")
    page.click("#dir-up")
    page.wait_for_selector('#arena[data-round="1"]')
    assert page.locator("#round-label").inner_text() == "指令节拍 01"
    page.click("#pause")
    page.wait_for_selector('#arena[data-phase="paused"]')
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    page.click("#restart")
    page.wait_for_selector('#arena[data-phase="ready"][data-wave="0"]')
    assert page.evaluate("getSelection().toString()") == ""
    assert not errors, errors
    page.close()
    print("PASS Phaser load, independent commands, linked push, beat advance, pause and restart", flush=True)


def play_touch(browser, base):
    page = browser.new_page(viewport={"width": 375, "height": 820}, has_touch=True)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.set_default_timeout(10000)
    page.goto(base + "apps/busline/")
    page.wait_for_selector('#arena[data-engine="phaser"]')
    check_layout(page)
    page.set_viewport_size({"width": 375, "height": 820})
    tap(page, "#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    tap(page, "#mode-move")
    tap(page, "#dir-down")
    page.wait_for_selector('#arena[data-active="1"]')
    assert page.evaluate("getSelection().toString()") == ""
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    tap(page, "#pause")
    page.wait_for_selector('#arena[data-phase="paused"]')
    tap(page, "#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    assert not errors, errors
    page.close()
    print("PASS touch input at 320–1280px, 44px controls, pause and no text selection", flush=True)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            base = f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/"
            play_desktop(browser, base)
            play_touch(browser, base)
        finally:
            browser.close()
            server.shutdown()
