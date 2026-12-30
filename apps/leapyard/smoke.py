"""Exercise responsive layout, drag/tap input, inspection, repair and save."""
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
    page.goto(base + "apps/leapyard/")
    page.wait_for_selector("#launch:enabled")
    assert page.locator("#board .fault").count() == 0
    assert page.locator(".suspect-card").all_text_contents() == ["?E5", "?E3"]
    for width in (1280, 1024, 820, 768, 375, 320):
        page.set_viewport_size({"width": width, "height": 850})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        for action in ("launch", "survey", "repair", "pause", "restart"):
            box = page.locator("#" + action).bounding_box()
            assert box and box["height"] >= 44, (width, action, box)

    page.set_viewport_size({"width": 1180, "height": 850})
    page.click("#launch")
    page.wait_for_selector('#yard[data-phase="live"]')
    page.click("#survey")
    page.locator('#board [data-cell="14"]').click()
    page.wait_for_selector('#yard[data-revealed="2"]')
    assert page.locator("#board .fault").count() == 1
    assert page.locator("#board .safe").count() == 1
    page.click("#repair")
    page.wait_for_selector('#yard[data-repaired="true"]')
    page.locator("#board").scroll_into_view_if_needed()

    train = page.locator("#board [data-train]").bounding_box()
    target = page.locator('#board .station[data-cell="24"]').bounding_box()
    page.mouse.move(train["x"] + train["width"] / 2, train["y"] + train["height"] / 2)
    page.mouse.down()
    page.mouse.move(target["x"] + target["width"] / 2, target["y"] + target["height"] / 2, steps=6)
    page.mouse.up()
    page.wait_for_selector('#yard[data-train-pos="24"][data-cargo="2"][data-shifts="3"]')

    page.locator("#board [data-train]").tap()
    page.locator('#board .station[data-cell="14"]').tap()
    page.wait_for_selector('#yard[data-train-pos="14"][data-cargo="1"][data-shifts="4"]')
    page.locator("#board [data-train]").tap()
    page.locator('#board .station[data-cell="12"]').tap()
    page.wait_for_selector('#yard[data-phase="interlude"][data-cargo="0"]')
    page.click('#upgrades [data-upgrade="capacity"]')
    page.wait_for_selector('#yard[data-phase="live"][data-chapter="1"]')
    assert page.locator("#shifts-limit").inner_text() == "8"
    page.click("#pause")
    page.wait_for_selector('#yard[data-phase="paused"]')
    page.reload()
    page.wait_for_selector('#yard[data-phase="paused"][data-chapter="1"]')
    page.click("#launch")
    page.wait_for_selector('#yard[data-phase="live"][data-chapter="1"]')

    page.click("#restart")
    page.click("#launch")
    page.wait_for_selector('#yard[data-phase="live"][data-chapter="0"]')
    page.locator("#board").scroll_into_view_if_needed()
    train = page.locator("#board [data-train]").bounding_box()
    target = page.locator('#board .station[data-cell="24"]').bounding_box()
    page.mouse.move(train["x"] + train["width"] / 2, train["y"] + train["height"] / 2)
    page.mouse.down()
    page.mouse.move(target["x"] + target["width"] / 2, target["y"] + target["height"] / 2, steps=5)
    page.mouse.up()
    page.wait_for_selector('#yard[data-phase="lost"][data-train-pos="24"]')
    page.click("#launch")
    page.wait_for_selector('#yard[data-phase="live"][data-train-pos="22"][data-shifts="0"]')
    assert not errors, errors
    print("PASS mobile layout, hidden-fault scan, repair, drag, touch taps, campaign save and hazard retry", flush=True)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as playwright:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            verify(browser.new_page(has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
