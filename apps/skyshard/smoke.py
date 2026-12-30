"""Exercise the rendered extraction campaign, touch controls, and fallback board."""
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import shutil
import sys
import os
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from arcade_smoke import Project


def check_layout(page):
    for width in (1280, 1024, 820, 768, 560, 420, 375, 360, 320):
        page.set_viewport_size({"width": width, "height": 850})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.set_viewport_size({"width": 1190, "height": 820})
    for selector in ("#act-move", "#act-fire", "#act-command", "#act-scan", "#act-toggle", "#launch"):
        assert page.locator(selector).evaluate("e => e.getBoundingClientRect().height") >= 44, selector


def tap(page, selector):
    locator = page.locator(selector)
    locator.scroll_into_view_if_needed()
    box = locator.bounding_box()
    page.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)


def move(page, x, y, touch=False):
    if os.getenv("SKY_TRACE"):
        print("move", x, y, "phase", page.locator("#arena").get_attribute("data-phase"), "sector", page.locator("#arena").get_attribute("data-sector"), flush=True)
    tap(page, "#act-move") if touch else page.click("#act-move")
    selector = f'#grid-controls button[data-cell="{x},{y}"]' if page.locator('#arena[data-engine="three"]').count() else f'#flat-board button[data-cell="{x},{y}"]'
    tap(page, selector) if touch else page.click(selector)


def fire(page, enemy, touch=False):
    if os.getenv("SKY_TRACE"):
        print("fire", enemy, "phase", page.locator("#arena").get_attribute("data-phase"), "sector", page.locator("#arena").get_attribute("data-sector"), flush=True)
    tap(page, "#act-fire") if touch else page.click("#act-fire")
    selector = f'#target-list button[data-enemy="{enemy}"]'
    tap(page, selector) if touch else page.click(selector)


def command(page, enemy):
    if os.getenv("SKY_TRACE"):
        print("command", enemy, "phase", page.locator("#arena").get_attribute("data-phase"), "sector", page.locator("#arena").get_attribute("data-sector"), flush=True)
    page.click("#act-command")
    page.click(f'#target-list button[data-enemy="{enemy}"]')


def full_campaign(page, base, flat=False):
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("response", lambda response: errors.append((response.status, response.url)) if response.status >= 400 else None)
    page.set_default_timeout(10000)
    page.goto(base + "apps/skyshard/")
    page.wait_for_selector('#arena[data-engine="flat"]' if flat else '#arena[data-engine="three"]')
    check_layout(page)
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    if not flat:
        page.click("#act-scan")
        page.wait_for_selector('#arena[data-budget="18"]')
        assert page.locator("#log").inner_text().startswith("灵侍回传")

    # Layer 1: the first guard blocks the entry lane; Sun and Moon gates lead to separate wings.
    fire(page, 1)
    move(page, 1, 2)
    fire(page, 2)
    move(page, 2, 2)
    move(page, 2, 1)
    move(page, 3, 1)
    move(page, 2, 1)
    move(page, 2, 2)
    page.click("#act-toggle")
    fire(page, 3)
    move(page, 2, 3)
    move(page, 3, 3)
    move(page, 2, 3)
    move(page, 2, 2)
    move(page, 1, 2)
    move(page, 0, 2)
    page.wait_for_selector('#arena[data-phase="upgrade"][data-cargo="0"]')
    assert page.locator("#relic-list .relic-chip[data-owned=true]").count() == 0
    if flat:
        page.close()
        assert not errors, errors
        print("PASS fallback board, gate toggle, relic recovery, mobile layout and action rules", flush=True)
        return
    page.click("#upgrade-ammo")

    # Layer 2: the central warden needs a deliberate one-turn distraction before being cleared.
    for enemy in (101, 101, 102, 104):
        fire(page, enemy)
    for cell in ((1, 2), (2, 2), (2, 1), (3, 1), (4, 1), (3, 1), (2, 1), (2, 2)):
        move(page, *cell)
    page.click("#act-toggle")
    command(page, 103)
    fire(page, 103)
    fire(page, 103)
    for cell in ((2, 3), (3, 3), (4, 3), (3, 3), (2, 3), (2, 2), (1, 2), (0, 2)):
        move(page, *cell)
    page.wait_for_selector('#arena[data-phase="upgrade"][data-sector="1"]')
    page.click("#upgrade-ammo")

    # Layer 3: enlarged six-column layout and final extraction.
    for enemy in (201, 201, 202, 204):
        fire(page, enemy)
    for cell in ((1, 2), (2, 2), (2, 1), (3, 1), (4, 1), (5, 1), (4, 1), (3, 1), (2, 1), (2, 2)):
        move(page, *cell)
    page.click("#act-toggle")
    command(page, 203)
    fire(page, 203)
    fire(page, 203)
    fire(page, 205)
    for cell in ((2, 3), (3, 3), (4, 3), (5, 3), (4, 3), (3, 3), (2, 3), (2, 2), (1, 2), (0, 2)):
        move(page, *cell)
    page.wait_for_selector('#arena[data-phase="won"][data-sector="2"][data-cargo="0"]')
    assert page.locator("#veil-title").inner_text() == "三层遗物全部带回"
    assert page.locator("#arena").get_attribute("data-kills") == "12"
    assert not errors, errors
    page.close()
    print("PASS Three.js three-layer route, gates, combat, upgrades and nine relic extraction", flush=True)


def touch_controls(browser, base):
    page = browser.new_page(viewport={"width": 375, "height": 820}, has_touch=True)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.set_default_timeout(10000)
    page.goto(base + "apps/skyshard/")
    page.wait_for_selector('#arena[data-engine="three"]')
    assert page.locator("#soundToggle").count() == 1
    assert page.locator("#soundToggle").get_attribute("aria-pressed") in ("true", "false")
    first_audio_state = page.locator("#soundToggle").get_attribute("aria-pressed")
    tap(page, "#soundToggle")
    assert page.locator("#soundToggle").get_attribute("aria-pressed") != first_audio_state
    tap(page, "#soundToggle")
    assert page.locator("#soundToggle").get_attribute("aria-pressed") == first_audio_state
    tap(page, "#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    tap(page, "#act-scan")
    tap(page, "#act-fire")
    tap(page, '#target-list button[data-enemy="1"]')
    page.wait_for_selector('#arena[data-kills="1"]')
    tap(page, "#act-move")
    tap(page, '#grid-controls button[data-cell="1,2"]')
    page.wait_for_selector('#arena[data-phase="live"][data-budget="16"]')
    assert page.evaluate("getSelection().toString()") == ""
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    tap(page, "#pause")
    page.wait_for_selector('#arena[data-phase="paused"]')
    tap(page, "#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    tap(page, "#restart")
    page.wait_for_selector('#arena[data-phase="ready"][data-sector="0"]')
    assert not errors, errors
    page.close()
    print("PASS mobile touch actions, responsive viewport and no accidental text selection", flush=True)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/"
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=shutil.which("chromium"), args=["--disable-webgl"] if "--flat" in sys.argv else [])
            try:
                if "--touch-only" in sys.argv:
                    touch_controls(browser, base)
                else:
                    full_campaign(browser.new_page(), base, "--flat" in sys.argv)
                    if "--flat" not in sys.argv:
                        touch_controls(browser, base)
            finally:
                browser.close()
                server.shutdown()
