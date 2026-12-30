"""Exercise a real drag order, beat window, linked gate and saved resume."""
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import shutil
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from arcade_smoke import Project


def verify(page, base):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append((response.status, response.url)) if response.status >= 400 else None)
    page.set_default_timeout(12000)
    page.goto(base + "apps/twinward/")
    page.wait_for_selector("#launch:enabled")
    for width in (1280, 1024, 820, 768, 375, 320):
        page.set_viewport_size({"width": width, "height": 850})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        for action in ("flip", "repair", "resolve", "pause", "restart", "launch"):
            box = page.locator("#" + action).bounding_box()
            assert box and box["height"] >= 44, (width, action, box)
    page.set_viewport_size({"width": 1180, "height": 850})
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    assert page.locator(".route-line").count() == 2
    page.locator("#board").scroll_into_view_if_needed()
    unit = page.locator('#board [data-unit="0"]').bounding_box()
    target = page.locator('#board [data-cell="43"]').bounding_box()
    page.mouse.move(unit["x"] + unit["width"] / 2, unit["y"] + unit["height"] / 2)
    page.mouse.down()
    page.mouse.move(target["x"] + target["width"] / 2, target["y"] + target["height"] / 2, steps=6)
    page.mouse.up()
    page.wait_for_selector("#resolve:enabled")
    page.wait_for_selector('#arena[data-beat="perfect"]')
    page.click("#resolve")
    page.wait_for_selector('#arena[data-turn="1"]')
    assert page.locator("#arena").get_attribute("data-round") == "0", "first command advanced the round too early"
    page.click("#flip")
    page.wait_for_selector("#resolve:enabled")
    page.wait_for_selector('#arena[data-beat="perfect"]')
    page.locator("#resolve").click()
    page.wait_for_function("document.querySelector('#arena').dataset.round === '1'", timeout=12000)
    assert page.locator("#arena").get_attribute("data-gate") == "moon", page.locator("#log").inner_text()
    page.locator('#board [data-unit="0"]').tap()
    page.locator('#board [data-cell="44"]').tap()
    page.wait_for_selector("#resolve:enabled")
    page.wait_for_selector('#arena[data-beat="perfect"]')
    page.locator("#resolve").click()
    page.wait_for_selector('#arena[data-turn="1"]')
    frozen = page.inner_text("#round-title")
    page.click("#pause")
    page.wait_for_selector('#arena[data-phase="paused"]')
    page.wait_for_timeout(400)
    assert page.inner_text("#round-title") == frozen
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    page.reload()
    page.wait_for_selector('#arena[data-phase="paused"][data-gate="moon"][data-round="1"]')
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"][data-gate="moon"][data-round="1"]')
    assert not errors, errors
    print("PASS mobile layout, drag, timing reward, linked gates, pause and resumed save", flush=True)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as playwright:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            verify(browser.new_page(has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
