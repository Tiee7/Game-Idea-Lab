"""Exercise the three-dimensional furnace, combat cues and phone controls."""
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
    page.goto(base + "apps/kiln-oath/")
    page.wait_for_selector("#start:visible")
    page.wait_for_selector("#stage")
    if flat:
        page.wait_for_selector("#fallback:visible")
        engine = "flat chart"
    else:
        page.wait_for_function("document.querySelector('#world').width > 0")
        engine = "Three.js"
    for width in (1280, 768, 375, 320):
        page.set_viewport_size({"width": width, "height": 850})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        assert page.locator(".brand").is_visible(), width
    page.set_viewport_size({"width": 375, "height": 812})
    page.tap("#start")
    assert page.inner_text("#status") == "交锋中"
    page.keyboard.press("ArrowLeft")
    page.wait_for_function("document.querySelector('#intent').textContent.includes('散热核开放')")
    assert page.inner_text("#core") == "4 / 4"
    page.keyboard.press("j")
    assert page.inner_text("#armor") == "2 / 3"
    page.tap('[data-action="scan"]')
    assert page.locator("#forecast").is_visible()
    assert "之后三击" in page.inner_text("#forecast")
    assert page.evaluate("document.getSelection().toString()") == ""
    page.tap("#pause")
    assert page.inner_text("#status") == "已暂停"
    frozen = page.inner_text("#armor")
    page.keyboard.press("ArrowRight")
    assert page.inner_text("#armor") == frozen
    page.tap("#start")
    assert page.inner_text("#status") == "交锋中"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    controls = page.locator("[data-action]")
    assert controls.count() == 10
    assert all(controls.nth(i).bounding_box()["height"] >= 44 for i in range(controls.count()))
    page.tap("#reset")
    assert page.inner_text("#status") == "待启动"
    assert page.locator("#startLayer").is_visible()
    page.tap("#start")
    page.keyboard.press("f")
    assert "按 F" in page.inner_text("#event")
    page.tap("#reset")
    page.tap("#start")
    campaign = [
        "left", "strike", "left", "strike", "left", "left", "strike", "right", "strike", "left",
        "left", "strike", "left", "strike", "left", "strike", "right", "strike", "left", "strike",
    ]
    for move in campaign:
        page.tap(f'[data-action="{move}"]')
    assert page.inner_text("#status") == "炉印击碎"
    assert page.inner_text("#phase") == "3 / 3"
    assert page.inner_text("#core") == "4 / 4"
    assert int(page.inner_text("#score")) >= 2880
    page.tap("#reset")
    assert page.inner_text("#status") == "待启动"
    assert not errors, errors
    print(f"PASS kiln-oath smoke ({engine}, 320–1280px, counter, scan, pause, mobile touch, complete 3-wave campaign)", flush=True)


if __name__ == "__main__":
    flat = "--flat" in sys.argv
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"), args=["--disable-webgl"] if flat else [])
        try:
            verify(browser.new_page(viewport={"width": 375, "height": 812}, has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/", flat)
        finally:
            browser.close()
            server.shutdown()

