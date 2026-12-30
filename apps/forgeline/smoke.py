"""Exercise the three-dimensional campaign, mobile controls, and live room sync."""
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import shutil
import sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from arcade_smoke import Project
from partner_smoke import local_room, pair, disconnect


def check_layout(page):
    for width in (1280, 1024, 820, 768, 560, 420, 375, 320):
        page.set_viewport_size({"width": width, "height": 850})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.set_viewport_size({"width": 1190, "height": 820})
    for selector in ("#act-move", "#act-fire", "#act-mark", "#act-leap", "#act-brace", "#launch"):
        assert page.locator(selector).bounding_box()["height"] >= 44, selector


def tap(page, selector):
    locator = page.locator(selector)
    locator.scroll_into_view_if_needed()
    box = locator.bounding_box()
    page.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)


def play_single(page, base, flat=False):
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("response", lambda response: errors.append((response.status, response.url)) if response.status >= 400 else None)
    page.set_default_timeout(10000)
    page.goto(base + "apps/forgeline/")
    page.wait_for_selector("#launch:enabled")
    page.wait_for_selector('#arena[data-engine="flat"]' if flat else '#arena[data-engine="three"]')
    check_layout(page)
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    page.click("#act-mark")
    page.click('#target-list button[data-enemy="1"]')
    page.wait_for_selector('#arena[data-marked="1"][data-active="1"]')
    assert page.locator("#target-list button[data-enemy]").count() == 0
    page.click("#act-brace")
    page.wait_for_selector('#arena[data-active="0"][data-guard="1"][data-budget="3"]')
    page.keyboard.press("p")
    page.wait_for_selector('#arena[data-phase="paused"]')
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    page.set_viewport_size({"width": 375, "height": 820})
    tap(page, "#act-move")
    node = '#flat-board button[data-cell="0,0"]' if flat else '#grid-controls button[data-cell="0,0"]'
    tap(page, node)
    page.wait_for_selector('#arena[data-active="1"]')
    tap(page, "#act-move")
    hot = '#flat-board button[data-cell="1,2"]' if flat else '#grid-controls button.danger[data-cell="1,2"]'
    tap(page, hot)
    page.wait_for_selector('#arena[data-phase="lost"]')
    assert page.evaluate("window.getSelection().toString()") == ""
    page.click("#restart")
    page.wait_for_selector('#arena[data-phase="ready"]')
    assert not errors, errors
    print("PASS 3D/fallback, mobile widths, mark bonus, brace, pause, restart", flush=True)


def play_room(browser, base):
    host, guest = (browser.new_page(has_touch=True) for _ in range(2))
    errors = []
    for page in (host, guest):
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.set_default_timeout(10000)
        page.goto(base + "apps/forgeline/")
        page.wait_for_selector("#launch:enabled")
    pair(host, guest)
    host.click("#launch")
    host.wait_for_selector('#arena[data-phase="live"]')
    guest.wait_for_selector('#arena[data-phase="live"]')
    host.click("#act-mark")
    host.click('#target-list button[data-enemy="1"]')
    guest.wait_for_selector('#arena[data-active="1"][data-marked="1"]')
    guest.click("#act-brace")
    host.wait_for_selector('#arena[data-active="0"][data-guard="1"][data-budget="3"]')
    guest.wait_for_selector('#arena[data-active="0"][data-guard="1"][data-budget="3"]')
    disconnect(host, guest)
    assert not errors, errors
    host.close()
    guest.close()
    print("PASS two-tab LAN room, role split, action sync, round sync, disconnect", flush=True)


def play_campaign(page, base):
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.set_default_timeout(10000)
    page.goto(base + "apps/forgeline/")
    page.wait_for_selector('#arena[data-engine="three"]')
    page.click("#launch")
    route = [
        ("fire", 1), ("brace",), ("fire", 2), ("fire", 2), ("fire", 3), ("advance",),
        ("move", 1, 2), ("brace",), ("fire", 101), ("fire", 104), ("fire", 103), ("advance",),
        ("move", 1, 2), ("move", 1, 3), ("fire", 202), ("move", 1, 4), ("fire", 201), ("fire", 203),
    ]
    for order in route:
        if order[0] == "fire":
            page.click("#act-fire")
            page.click(f'#target-list button[data-enemy="{order[1]}"]')
        elif order[0] == "brace":
            page.click("#act-brace")
        elif order[0] == "move":
            page.click("#act-move")
            page.click(f'#grid-controls button[data-cell="{order[1]},{order[2]}"]')
        else:
            page.wait_for_selector('#arena[data-phase="clear"]')
            page.click("#capacitor")
    page.wait_for_selector('#arena[data-phase="won"][data-kills="12"][data-core="2"]')
    assert not errors, errors
    page.close()
    print("PASS playable three-front campaign, both hero actions, frontier upgrades, 12 eliminations", flush=True)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, local_room() as room_base, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"), args=["--disable-webgl"] if "--flat" in sys.argv else [])
        try:
            base = f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/"
            play_single(browser.new_page(has_touch=True), base, "--flat" in sys.argv)
            if "--flat" not in sys.argv and "--touch-only" not in sys.argv:
                play_campaign(browser.new_page(), base)
                play_room(browser, room_base)
        finally:
            browser.close()
            server.shutdown()
