"""Exercise Three.js, the two-command combat loop, and portrait touch layouts."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import shutil
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "apps"))
from arcade_smoke import Project


def verify(page, base, flat=False):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
    page.set_default_timeout(20000)
    page.goto(base + "apps/kite-brawl/")
    page.wait_for_selector("#start:enabled")
    if flat:
        page.wait_for_selector("#fallback:visible")
        engine = "2D compatibility view"
    else:
        page.wait_for_function("document.querySelector('#world').dataset.renderer === 'three'")
        engine = "Three.js"

    for width, height in ((1280, 850), (768, 900), (430, 932), (375, 812), (320, 568)):
        page.set_viewport_size({"width": width, "height": height})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        assert page.locator(".brand").is_visible(), width
        for selector in ("#start", "#pause", "#reset", "[data-action='left']", "#jab", "#lance", "#guard", "#weave"):
            bounds = page.locator(selector).bounding_box()
            assert bounds and bounds["height"] >= 40, (width, selector, bounds)
    page.set_viewport_size({"width": 375, "height": 812})
    page.tap("#start")
    assert page.inner_text("#status") == "交锋中"
    page.tap("[data-action='right']")
    assert "第 5 格" in page.inner_text("#position")
    page.tap("#guard")
    assert "逐风突刺" in page.inner_text("#event")
    page.tap("#jab")
    assert page.inner_text("#enemyHp") == "2 / 3"
    assert "被打断" in page.inner_text("#event")
    page.tap("#guard")
    assert page.inner_text("#coreHp") == "3 / 3"
    page.tap("#jab")
    assert page.inner_text("#enemyHp") == "1 / 3"
    page.tap("#weave")
    assert page.inner_text("#status") == "交锋中"
    page.tap("#jab")
    assert page.inner_text("#enemyHp") == "0 / 3"
    page.select_option("#fromAnchor", "0")
    page.select_option("#toAnchor", "1")
    page.tap("#weave")
    assert page.is_visible("#intermission")
    page.tap("#safeRoute")
    page.tap("#forgeBattery")
    assert page.inner_text("#charge") == "2 / 4"
    page.tap("#continue")
    assert page.inner_text("#stageCount") == "2 / 5"
    assert page.inner_text("#charge") == "3 / 4"

    announced = page.inner_text("#intent")
    page.tap("#pause")
    assert page.inner_text("#status") == "已暂停"
    page.keyboard.press("ArrowRight")
    assert page.inner_text("#intent") == announced
    page.tap("#start")
    assert page.inner_text("#status") == "交锋中"
    page.tap("#reset")
    assert page.inner_text("#status") == "待启动"
    assert page.locator("#startLayer").is_visible()
    assert page.evaluate("document.getSelection().toString() === ''")
    assert page.locator(".stage").evaluate("el => getComputedStyle(el).userSelect === 'none'")
    assert not errors, errors
    print(f"PASS kite-brawl smoke ({engine}, 320–1280px, duel, barriers, route, forge, pause, reset, mobile touch)", flush=True)


if __name__ == "__main__":
    flat = "--flat" in sys.argv
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        args = ["--disable-webgl"] if flat else ["--enable-webgl", "--use-gl=swiftshader"]
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"), args=args)
        try:
            verify(browser.new_page(viewport={"width": 375, "height": 812}, has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/", flat)
        finally:
            browser.close()
            server.shutdown()
