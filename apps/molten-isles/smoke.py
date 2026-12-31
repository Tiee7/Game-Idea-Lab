"""Exercise the published game controls and mobile layout in Chromium."""
import argparse
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def verify(browser, base):
    context = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
    page = context.new_page()
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.goto(base, wait_until="networkidle")
    page.wait_for_selector("#launch:enabled")
    page.wait_for_function("document.querySelector('#world').width > 0")

    for width in (320, 375, 430, 740, 821, 1280):
        page.set_viewport_size({"width": width, "height": 812})
        page.wait_for_timeout(80)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"horizontal overflow at {width}px"

    page.set_viewport_size({"width": 375, "height": 812})
    page.tap('[data-route="inner"]')
    page.tap('[data-module="ward"]')
    page.tap('[data-mount="port"]')
    assert page.locator('[data-route="inner"]').get_attribute("aria-pressed") == "true"
    assert page.locator('[data-module="ward"]').get_attribute("aria-pressed") == "true"
    page.tap("#launch")
    page.wait_for_function("document.querySelector('#status').textContent === '熔线竞速'")
    assert page.locator("#shield").is_enabled()
    page.tap("#boost")
    assert "◆ 00" in page.inner_text("#energyReadout")
    page.tap("#shield")
    assert "相位护网展开" in page.inner_text("#message")

    right = page.locator('[data-drive="right"]')
    right_box = right.bounding_box()
    page.mouse.move(right_box["x"] + right_box["width"] / 2, right_box["y"] + right_box["height"] / 2)
    page.mouse.down()
    page.keyboard.down("W")
    page.wait_for_function("Number(document.querySelector('#speedReadout').textContent) > 10")
    page.wait_for_function("document.querySelector('#warningStrip').dataset.danger === 'true'", timeout=8000)
    assert "向" in page.inner_text("#warningText"), page.inner_text("#warningText")
    page.wait_for_timeout(1800)
    assert page.locator("#status").inner_text() == "熔线竞速"
    assert "●●●●" in page.inner_text("#hullReadout"), "touch steering should clear the warning lane"
    page.mouse.up()
    page.keyboard.up("W")
    page.tap("#pause")
    assert page.locator("#status").inner_text() == "航行暂停"
    progress = page.locator("#distanceReadout").inner_text()
    page.wait_for_timeout(350)
    assert page.locator("#distanceReadout").inner_text() == progress, "pause must stop distance"
    page.tap("#coverAction")
    assert page.locator("#status").inner_text() == "熔线竞速"
    page.tap("#reset")
    assert page.locator("#status").inner_text() == "岛坞装配"
    assert page.locator('[data-route="outer"]').get_attribute("aria-pressed") == "true"

    # Play the whole fixed three-island circuit using the same pointer and
    # keyboard controls as a player. Change route and installed module at docks.
    for stage in range(3):
        routes = ("inner", "outer", "inner")
        modules = (("coil", "prow"), ("tow", "stern"), ("ward", "port"))
        route = routes[stage]
        module, mount = modules[stage]
        page.tap(f'[data-route="{route}"]')
        page.tap(f'[data-module="{module}"]')
        page.tap(f'[data-mount="{mount}"]')
        page.tap("#launch")
        right = page.locator('[data-drive="right"]')
        right_box = right.bounding_box()
        page.mouse.move(right_box["x"] + right_box["width"] / 2, right_box["y"] + right_box["height"] / 2)
        page.mouse.down()
        page.keyboard.down("W")
        if stage < 2:
            target = f"0{stage + 2}"
            page.wait_for_function(
                f"document.querySelector('#status').textContent === '岛坞装配' && document.querySelector('#stageLabel').textContent.startsWith('{target}')",
                timeout=30000,
            )
        else:
            page.wait_for_function(
                "['炉心守住','航线中断'].includes(document.querySelector('#status').textContent)",
                timeout=30000,
            )
        page.mouse.up()
        page.keyboard.up("W")
        if stage < 2:
            assert "03 / 03" in page.inner_text("#coreReadout"), f"island {stage + 1} core should remain protected"
    assert page.locator("#status").inner_text() == "炉心守住", page.locator("#coverText").inner_text()
    assert "03 / 03" in page.inner_text("#coreReadout")
    assert page.inner_text("#recordBadge") == "3 / 3 炉岛"
    assert not errors, errors
    context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--public", action="store_true", help="exercise the live GitHub Pages game")
    args = parser.parse_args()
    if args.public:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            try:
                verify(browser, "https://tiee7.github.io/Game-Idea-Lab/apps/molten-isles/")
            finally:
                browser.close()
        print("PASS molten-isles public smoke (six widths, touch dock, full Three.js circuit, route/module changes, warning, shield, boost and pause)")
        return

    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            try:
                verify(browser, f"http://127.0.0.1:{port}/apps/molten-isles/")
            finally:
                browser.close()
        print("PASS molten-isles smoke (six widths, touch dock, full Three.js circuit, route/module changes, warning, shield, boost and pause)")
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
