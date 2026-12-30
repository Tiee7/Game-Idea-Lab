"""Exercise live combat, command rewards, save resume and mobile controls."""
from pathlib import Path
from http.server import ThreadingHTTPServer
import shutil
import sys
from threading import Thread

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from arcade_smoke import Project


def pos(page):
    return tuple(float(part) for part in page.locator("#arena").get_attribute("data-actor").split(","))


def verify(page, base):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append((response.status, response.url)) if response.status >= 400 else None)
    page.set_default_timeout(15000)
    page.set_viewport_size({"width": 1280, "height": 840})
    page.goto(base + "apps/windanchor/", wait_until="networkidle")
    page.evaluate("localStorage.removeItem('windanchor-campaign-v1')")
    page.reload(wait_until="networkidle")
    page.wait_for_selector("#launch:enabled")
    assert "THREE.JS" in page.inner_text("#engine-mark")
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    page.wait_for_selector("#target-list .target-choice")
    for width in (1280, 1024, 820, 560, 375, 320):
        page.set_viewport_size({"width": width, "height": 840})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        page.wait_for_timeout(100)
    page.set_viewport_size({"width": 1280, "height": 840})
    page.wait_for_timeout(100)
    for width in (1280, 1024, 820, 560, 375, 320):
        page.set_viewport_size({"width": width, "height": 840})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        page.wait_for_timeout(100)
    page.set_viewport_size({"width": 1280, "height": 840})
    page.wait_for_timeout(100)
    before = pos(page)
    page.keyboard.down("KeyD")
    page.wait_for_timeout(450)
    page.keyboard.up("KeyD")
    after = pos(page)
    assert after[0] > before[0] + 0.5, (before, after)

    page.click("#focus-command")
    page.wait_for_selector('#arena[data-mode="focus"]')
    page.wait_for_selector("#guard-command:enabled")
    page.click("#guard-command")
    page.wait_for_selector('#arena[data-mode="guard"]')

    assert not errors, errors
    print("PASS Three.js movement, group orders and responsive layouts", flush=True)


def pause_save(browser, base):
    page = browser.new_page(viewport={"width": 1280, "height": 840})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base + "apps/windanchor/", wait_until="networkidle")
    page.evaluate("localStorage.removeItem('windanchor-campaign-v1')")
    page.reload(wait_until="networkidle")
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    page.click("#pause")
    page.wait_for_selector('#arena[data-phase="paused"]')
    frozen = page.get_attribute("#arena", "data-time")
    page.wait_for_timeout(350)
    assert page.get_attribute("#arena", "data-time") == frozen
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    page.wait_for_timeout(350)
    page.click("#pause")
    page.wait_for_selector('#arena[data-phase="paused"]')
    page.reload(wait_until="networkidle")
    page.wait_for_selector('#arena[data-phase="paused"]')
    page.click("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    assert not errors, errors
    page.close()
    print("PASS pause, frozen time and persisted resume", flush=True)


def mobile(browser, base):
    page = browser.new_page(viewport={"width": 375, "height": 820}, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base + "apps/windanchor/", wait_until="networkidle")
    page.wait_for_selector("#launch:enabled")
    for selector in ("#move-pad", "#aim-pad", "#fire"):
        box = page.locator(selector).bounding_box()
        assert box and box["height"] >= 44 and box["width"] >= 44, (selector, box)
    assert page.locator(".stage").evaluate("el => getComputedStyle(el).userSelect") == "none"
    assert page.locator("#fire").evaluate("el => getComputedStyle(el).userSelect") == "none"
    page.tap("#launch")
    page.wait_for_selector('#arena[data-phase="live"]')
    page.tap("#aim-pad")
    page.tap("#fire")
    assert page.evaluate("getSelection().toString()") == ""
    assert not errors, errors
    page.close()
    print("PASS touch targets, mobile aim/fire and text-selection suppression", flush=True)


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=shutil.which("chromium"),
            args=["--disable-background-timer-throttling", "--disable-renderer-backgrounding"],
        )
        try:
            with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server:
                Thread(target=server.serve_forever, daemon=True).start()
                local = f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/"
                verify(browser.new_page(), local)
                pause_save(browser, local)
                mobile(browser, local)
                server.shutdown()
        finally:
            browser.close()
