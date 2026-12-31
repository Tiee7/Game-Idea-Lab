"""Exercise Forge Ring in Chromium through desktop, touch, and fallback paths."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import shutil

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def wait_distance(page, distance):
    try:
        page.wait_for_function(
            "value => parseFloat(document.querySelector('#arena').dataset.distance) >= value",
            arg=distance,
            timeout=20000,
        )
    except Exception:
        print("distance stalled", distance, page.locator("#arena").evaluate("e => ({...e.dataset})"), page.locator("#coverTitle").inner_text())
        raise


def wait_status(page, status):
    page.wait_for_function(
        "value => document.querySelector('#arena').dataset.status === value",
        arg=status,
    )


def start_stage(page, route):
    if route == "inner":
        page.locator("#rotate").click()
    page.locator("#launch").click()
    wait_status(page, "running")
    target = 2.45 if route == "inner" else -2.45
    direction = "ArrowRight" if route == "inner" else "ArrowLeft"
    opposite = "ArrowLeft" if route == "inner" else "ArrowRight"
    held = None

    def steer(key):
        nonlocal held
        if held == key:
            return
        if held:
            page.keyboard.up(held)
        held = key
        if held:
            page.keyboard.down(held)

    for _ in range(100):
        arena = page.locator("#arena")
        if arena.get_attribute("data-status") != "running":
            break
        distance = float(arena.get_attribute("data-distance"))
        position = float(arena.get_attribute("data-x"))
        velocity = float(arena.get_attribute("data-x-velocity"))
        error = target - (position + velocity * 0.28)
        if error * target > 0.25:
            steer(direction)
        elif error * target < -0.25:
            steer(opposite)
        else:
            steer(None)
        if abs(target - position) < 0.32 and abs(velocity) < 0.75:
            steer(None)
            break
        if distance >= 44.5:
            break
        page.wait_for_timeout(110)
    steer(None)
    try:
        page.wait_for_function(
            "value => document.querySelector('#arena').dataset.route === value",
            arg=route,
            timeout=10000,
        )
    except Exception:
        print("route alignment failed", route, page.locator("#arena").evaluate("e => ({...e.dataset})"), page.locator("#coverTitle").inner_text())
        raise


def cross_events(page, stage, route, reveal_gap=False):
    heat = stage * 7
    events = (
        [("arm", 82 - heat), ("gap", 150 - heat), ("press", 204 - heat)]
        if route == "inner"
        else [("press", 91 - heat), ("gap", 191 - heat)]
    )
    for kind, at in events:
        if kind == "gap" and reveal_gap:
            wait_distance(page, at - 30)
            assert not page.locator("#reveal").is_disabled(), page.locator("#arena").evaluate(
                "e => ({...e.dataset, revealDisabled: document.querySelector('#reveal').disabled})"
            )
            page.locator("#reveal").click()
            assert "00" in page.locator("#chargeText").inner_text()
        wait_distance(page, at - 8)
        page.keyboard.press("Space")
        try:
            page.wait_for_function(
                "value => parseFloat(document.querySelector('#arena').dataset.distance) >= value",
                arg=at + 1,
            )
        except Exception:
            print("jump did not clear", route, stage, kind, page.locator("#arena").evaluate("e => ({...e.dataset})"), page.locator("#coverTitle").inner_text())
            raise
        assert page.locator("#arena").get_attribute("data-status") == "running"


def test_course(page):
    page.goto(URL, wait_until="networkidle")
    page.wait_for_function("document.querySelector('#arena').dataset.engine !== 'loading'")
    assert page.locator("#arena").get_attribute("data-engine") == "three"

    start_stage(page, "inner")
    wait_distance(page, 60)
    page.locator("#pause").click()
    wait_status(page, "paused")
    before = page.locator("#arena").get_attribute("data-distance")
    page.wait_for_timeout(300)
    assert page.locator("#arena").get_attribute("data-distance") == before
    page.locator("#coverAction").click()
    wait_status(page, "running")
    cross_events(page, 0, "inner", reveal_gap=True)
    wait_status(page, "bay")
    assert page.locator("#clearedText").inner_text() == "1 / 3"
    assert page.locator('#moldList [data-mold="copper"]').get_attribute("data-done") == "true"

    # A hidden arm is a real consequence when the player spends no reveal pulse.
    start_stage(page, "inner")
    page.wait_for_function("document.querySelector('#arena').dataset.status === 'failed'")
    fail_title = page.locator("#coverTitle").inner_text()
    assert "机械臂" in fail_title, (fail_title, page.locator("#arena").evaluate("e => ({...e.dataset})"))
    assert page.locator('#moldList [data-mold="copper"]').get_attribute("data-done") == "true"

    # Retry keeps the earlier mold, then both remaining rings use the safer outer route.
    start_stage(page, "outer")
    wait_distance(page, 70)
    speed_stage_1 = float(page.locator("#arena").get_attribute("data-speed"))
    cross_events(page, 1, "outer")
    wait_status(page, "bay")

    start_stage(page, "outer")
    wait_distance(page, 70)
    speed_stage_2 = float(page.locator("#arena").get_attribute("data-speed"))
    cross_events(page, 2, "outer")
    wait_status(page, "won")
    assert page.locator("#clearedText").inner_text() == "3 / 3"
    assert page.locator("#moldList [data-done=true]").count() == 3
    assert float(page.evaluate("localStorage.getItem('gil-forge-ring-best-v1')")) > 0
    assert 1.04 <= speed_stage_2 / speed_stage_1 <= 1.06, (speed_stage_1, speed_stage_2)
    return speed_stage_1, speed_stage_2


def test_touch_and_layout(page):
    page.locator("#reset").click()
    page.set_viewport_size({"width": 375, "height": 820})
    page.locator("#launch").click()
    wait_status(page, "running")
    gas = page.locator('[data-drive="gas"]')
    box = gas.bounding_box()
    assert box and box["height"] >= 44 and box["width"] >= 44
    page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    page.mouse.down()
    page.wait_for_timeout(400)
    page.mouse.up()
    assert float(page.locator("#arena").get_attribute("data-distance")) > 0
    assert page.evaluate("getComputedStyle(document.querySelector('.stage')).userSelect") == "none"
    assert page.evaluate("getComputedStyle(document.querySelector('.drive-button')).touchAction") == "none"
    assert page.evaluate("getComputedStyle(document.querySelector('#rotate')).userSelect") == "none"
    assert page.evaluate("window.getSelection().toString()") == ""

    page.locator("#reset").click()
    widths = [320, 360, 375, 420, 768, 1024, 1280]
    for width in widths:
        page.set_viewport_size({"width": width, "height": 840})
        page.wait_for_timeout(60)
        content_width = page.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)")
        assert content_width <= width, f"horizontal overflow at {width}px: {content_width}px"


def test_webgl_fallback(browser):
    page = browser.new_page(viewport={"width": 390, "height": 800})
    page.add_init_script("""(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        if (type === 'webgl2') return null;
        return get.call(this, type, ...args);
      };
    })();""")
    page.goto(URL, wait_until="networkidle")
    page.wait_for_function("document.querySelector('#arena').dataset.engine === 'flat'")
    assert page.locator("#fallback").is_visible()
    page.locator("#launch").click()
    wait_status(page, "running")
    page.wait_for_timeout(250)
    assert float(page.locator("#arena").get_attribute("data-distance")) > 0
    page.close()


def run():
    global URL
    handler = partial(Quiet, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        URL = f"http://127.0.0.1:{server.server_port}/apps/forge-ring/"
        browser = pw.chromium.launch(
            executable_path=shutil.which("chromium"),
            args=["--no-sandbox", "--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=swiftshader"],
        )
        page = browser.new_page(viewport={"width": 1280, "height": 830})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        try:
            speeds = test_course(page)
            print(f"PASS Three.js course, stage retry, warning and jump timing; stage speed {speeds[0]:.2f} → {speeds[1]:.2f} m/s", flush=True)
            test_touch_and_layout(page)
            print("PASS touch input, selection suppression, and 320–1280px layouts", flush=True)
            test_webgl_fallback(browser)
            print("PASS no-WebGL route-map fallback", flush=True)
            assert not errors, errors
            print(f"PASS Three.js course, retry, touch, 7 responsive widths, fallback; stage speed {speeds[0]:.2f} → {speeds[1]:.2f} m/s")
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    run()
