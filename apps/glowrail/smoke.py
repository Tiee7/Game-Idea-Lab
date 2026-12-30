"""Browser smoke coverage for glowrail mechanics, mobile input, and the full run."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import shutil
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
BASE = "http://127.0.0.1"
HOME = (4, 4)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def cell_point(page, cell):
    page.locator("#map canvas").scroll_into_view_if_needed()
    x, y = cell
    stage = int(page.get_attribute("#arena", "data-stage"))
    span = 4 + stage * 2
    dx = min(102, 460 / span)
    dy = min(77, 360 / span)
    logical_x = 400 + (x - 4) * dx
    logical_y = 300 + (y - 4) * dy
    rect = page.locator("#map canvas").bounding_box()
    return rect["x"] + logical_x * rect["width"] / 800, rect["y"] + logical_y * rect["height"] / 600


def tap_cell(page, cell):
    page.touchscreen.tap(*cell_point(page, cell))


def click_cell(page, cell):
    page.mouse.click(*cell_point(page, cell))


def connect_path(page, cells):
    for start, target in zip(cells, cells[1:]):
        click_cell(page, start)
        click_cell(page, target)


def run_mobile_flow(browser, base):
    context = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
    page.set_default_timeout(15000)
    page.goto(base + "apps/glowrail/", wait_until="networkidle")
    page.wait_for_selector("#map canvas")
    page.wait_for_function("document.querySelector('#start').disabled === false")
    assert page.title().startswith("星渡驿网")
    assert "5 × 5" in page.inner_text("#boundary")
    page.tap("#start")
    tap_cell(page, HOME)
    tap_cell(page, (4, 5))
    assert page.get_attribute("#arena", "data-lumen") == "5"
    assert page.inner_text("#rate").startswith("+1") or page.inner_text("#rate").startswith("+2")

    page.tap("#scanMode")
    tap_cell(page, (4, 3))
    assert "点辉光" in page.inner_text("#status")
    page.tap("#dispatchMode")
    tap_cell(page, (4, 5))
    assert "星井" in page.inner_text("#seerRoute")
    page.tap("#pulse")
    assert page.get_attribute("#arena", "data-pulse") == "1"
    page.tap("#auto")
    page.wait_for_function("Number(document.querySelector('#arena').dataset.pulse) >= 2", timeout=5000)
    assert page.get_attribute("#auto", "aria-pressed") == "true"
    page.tap("#pause")
    assert page.get_attribute("#arena", "data-phase") == "paused"
    assert page.get_attribute("#auto", "aria-pressed") == "false"

    for width in (320, 375, 430, 768, 1280):
        page.set_viewport_size({"width": width, "height": 812})
        page.wait_for_timeout(120)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        assert page.evaluate("getSelection().toString() === ''"), width
    assert not errors, errors
    context.close()


def run_campaign(browser, base):
    page = browser.new_page(viewport={"width": 1360, "height": 940})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
    page.set_default_timeout(15000)
    page.goto(base + "apps/glowrail/", wait_until="networkidle")
    page.wait_for_selector("#map canvas")
    page.click("#start")

    routes = [
        [(4, 4), (4, 5), (3, 5), (2, 5), (2, 4)],
        [(2, 5), (1, 5), (1, 4)],
        [(1, 5), (0, 5), (0, 4)],
    ]
    for stage, cells in enumerate(routes):
        if stage:
            assert int(page.get_attribute("#arena", "data-stage")) == stage
            page.click("#linkMode")
            connect_path(page, cells)
        else:
            connect_path(page, cells)
        page.click("#dispatchMode")
        gate = (2 - stage, 4)
        click_cell(page, gate)
        assert "星门" in page.inner_text("#seerRoute"), (stage, page.inner_text("#status"), page.get_attribute("#arena", "data-lumen"), page.get_attribute("#arena", "data-last-node"))
        expected_stage = stage + 1
        for _ in range(10):
            if page.get_attribute("#arena", "data-stage") != str(stage) or page.get_attribute("#arena", "data-phase") in ("won", "lost"):
                break
            if page.is_disabled("#pulse"):
                raise AssertionError((stage, page.inner_text("#status"), page.get_attribute("#arena", "data-phase"), page.inner_text("#seerRoute")))
            page.click("#pulse")
        if expected_stage < 3:
            page.wait_for_function(f"document.querySelector('#arena').dataset.stage === '{expected_stage}'")
        else:
            page.wait_for_function("document.querySelector('#arena').dataset.phase === 'won'")
    assert page.get_attribute("#arena", "data-memory") == "3"
    assert "三层星门送达" in page.inner_text("#resultTitle")
    page.click("#upgradeLumen")
    assert page.get_attribute("#arena", "data-memory") == "1"
    page.click("#newRun")
    assert page.get_attribute("#arena", "data-stage") == "0"
    assert page.get_attribute("#arena", "data-lumen") == "8"
    assert not errors, errors
    page.close()


def run_failure_restart(browser, base):
    page = browser.new_page(viewport={"width": 1360, "height": 940})
    page.set_default_timeout(15000)
    page.goto(base + "apps/glowrail/", wait_until="networkidle")
    page.wait_for_selector("#map canvas")
    page.click("#start")
    connect_path(page, [HOME, (4, 3), (3, 3), (2, 3), (2, 4)])
    page.click("#dispatchMode")
    click_cell(page, (2, 4))
    for _ in range(10):
        if page.get_attribute("#arena", "data-phase") == "lost":
            break
        page.click("#pulse")
    assert page.get_attribute("#arena", "data-phase") == "lost"
    page.click("#newRun")
    assert page.get_attribute("#arena", "data-phase") == "ready"
    assert page.get_attribute("#arena", "data-stage") == "0"
    page.close()


def run_public_hall(browser, base):
    page = browser.new_page(viewport={"width": 375, "height": 812}, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
    page.set_default_timeout(20000)
    page.goto(base, wait_until="networkidle")
    page.get_by_role("link", name="试玩星渡驿网").first.wait_for()
    page.get_by_role("link", name="试玩星渡驿网").first.click()
    page.wait_for_url("**/apps/glowrail/**")
    page.wait_for_selector("#map canvas")
    assert page.title().startswith("星渡驿网")
    page.tap("#start")
    tap_cell(page, HOME)
    tap_cell(page, (4, 5))
    assert page.get_attribute("#arena", "data-lumen") == "5"
    page.tap("#pulse")
    assert page.get_attribute("#arena", "data-pulse") == "1"
    assert not errors, errors
    page.close()


def main():
    public = "--public" in sys.argv
    server = None
    if public:
        base = "https://tiee7.github.io/Game-Idea-Lab/"
    else:
        server = ThreadingHTTPServer(("127.0.0.1", 0), lambda *args, **kwargs: Quiet(*args, directory=str(ROOT), **kwargs))
        Thread(target=server.serve_forever, daemon=True).start()
        base = f"{BASE}:{server.server_address[1]}/"
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=shutil.which("chromium"),
            args=["--disable-background-timer-throttling", "--disable-renderer-backgrounding"],
        )
        try:
            if public:
                run_public_hall(browser, base)
            run_mobile_flow(browser, base)
            run_campaign(browser, base)
            run_failure_restart(browser, base)
        finally:
            browser.close()
            if server:
                server.shutdown()
    print(f"PASS glowrail {'public hall entry, ' if public else ''}mobile link/scan/dispatch/auto/pause, 3-stage campaign, failure restart, atlas upgrade, responsive layout")


if __name__ == "__main__":
    main()
