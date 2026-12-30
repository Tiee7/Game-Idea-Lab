"""Exercise the industrial battle royale, mobile input and two-player room sync."""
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
    for width in (1280, 1024, 820, 768, 560, 420, 375, 360, 320):
        page.set_viewport_size({"width": width, "height": 850})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.set_viewport_size({"width": 1190, "height": 820})
    for selector in ("#launch", "#act-move", "#act-fire", "#act-brace", "#act-reload", "#act-hold", "#act-scan"):
        assert page.locator(selector).bounding_box()["height"] >= 44, selector


def tap(page, selector):
    locator = page.locator(selector)
    locator.scroll_into_view_if_needed()
    box = locator.bounding_box()
    page.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)


def tap_cell(page, x, y):
    point = page.locator("#world").evaluate("""(canvas, cell) => {
      const r = canvas.getBoundingClientRect();
      return { x: r.x + (130 + cell.x * 80) / 900 * r.width, y: r.y + (130 + cell.y * 80) / 900 * r.height };
    }""", {"x": x, "y": y})
    page.touchscreen.tap(point["x"], point["y"])


def play_solo(page, base):
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("response", lambda response: errors.append((response.status, response.url)) if response.status >= 400 else None)
    page.set_default_timeout(10000)
    page.goto(base + "apps/whiteout/")
    page.wait_for_selector('#arena[data-engine="canvas"]')
    check_layout(page)
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    page.click("#act-scan")
    page.wait_for_selector('#arena[data-scanned="true"]')
    assert page.locator("#round-status").inner_text() == "第 01 / 14 轮"
    page.click("#act-move")
    page.click('#grid-controls button[data-cell="3,3"]')
    page.wait_for_selector('#arena[data-phase="live"][data-round="2"]')
    assert page.locator("#crew-list .crew-row").count() == 4
    page.keyboard.press("p")
    page.wait_for_selector('#arena[data-phase="paused"]')
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    page.set_viewport_size({"width": 375, "height": 820})
    tap(page, "#act-scan")
    page.wait_for_selector('#arena[data-scanned="true"]')
    tap(page, "#pause")
    page.wait_for_selector('#arena[data-phase="paused"]')
    tap(page, "#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    tap(page, "#restart")
    page.wait_for_selector('#arena[data-phase="ready"][data-round="1"]')
    assert page.evaluate("getSelection().toString()") == ""
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    page.close()
    print("PASS 9×9 canvas, free scan, rotating round, pause, restart and mobile input", flush=True)


def play_room(browser, base):
    host, guest = (browser.new_page(viewport={"width": 1050, "height": 800}, has_touch=True) for _ in range(2))
    errors = []
    for page in (host, guest):
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.set_default_timeout(10000)
        page.goto(base)
        page.wait_for_selector("#launch:enabled")
    pair(host, guest)
    host.wait_for_selector('#arena[data-phase="live"][data-active="0"]')
    guest.wait_for_selector('#arena[data-phase="live"][data-active="0"]')
    host.click("#act-brace")
    guest.wait_for_selector('#arena[data-active="1"]')
    guest.click("#act-brace")
    host.wait_for_selector('#arena[data-round="2"][data-active="1"]')
    guest.wait_for_selector('#arena[data-round="2"][data-active="1"]')
    guest.click("#pause")
    host.wait_for_selector('#arena[data-phase="paused"]')
    guest.wait_for_selector('#arena[data-phase="paused"]')
    guest.click("#pause")
    host.wait_for_selector('#arena[data-phase="live"]')
    guest.wait_for_selector('#arena[data-phase="live"]')
    disconnect(host, guest)
    assert not errors, errors
    host.close(); guest.close()
    print("PASS two-player authority, action order, state sync, remote pause and resume", flush=True)


def play_campaign(page, base):
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("response", lambda response: errors.append((response.status, response.url)) if response.status >= 400 else None)
    page.set_default_timeout(10000)
    page.goto(base + "apps/whiteout/")
    page.wait_for_selector('#arena[data-engine="canvas"]')
    page.click("#launch")
    route = [
        ("move", 3, 3), ("brace",), ("move", 4, 3), ("move", 4, 4),
        ("brace",), ("brace",), ("brace",), ("move", 3, 4),
        ("hold",), ("hold",), ("hold",), ("move", 4, 4), ("hold",), ("hold",),
    ]
    for command in route:
        page.wait_for_selector('#arena[data-phase="live"][data-active="0"]')
        page.click("#act-scan")
        page.wait_for_selector('#arena[data-scanned="true"]')
        if command[0] == "move":
            page.click("#act-move")
            page.click(f'#grid-controls button[data-cell="{command[1]},{command[2]}"]')
        else:
            page.click(f"#act-{command[0]}")
        page.wait_for_function("document.querySelector('#arena').dataset.active === '0' || document.querySelector('#arena').dataset.phase !== 'live'")
    page.wait_for_selector('#arena[data-phase="won"]')
    assert page.locator("#veil-title").inner_text() == "你是最后幸存者"
    assert page.locator("#arena").get_attribute("data-round") == "14"
    assert not errors, errors
    page.close()
    print("PASS complete 14-round route, scan, gates, combat pressure and final survivor", flush=True)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, local_room() as room_base, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            base = f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/"
            play_solo(browser.new_page(viewport={"width": 1190, "height": 820}, has_touch=True), base)
            if "--touch-only" not in sys.argv:
                play_campaign(browser.new_page(viewport={"width": 1190, "height": 820}), base)
                play_room(browser, room_base + "apps/whiteout/")
        finally:
            browser.close()
            server.shutdown()
