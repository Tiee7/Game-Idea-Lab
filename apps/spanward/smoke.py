"""Exercise Spanward's Phaser canvas, paired bridge, chapter campaign and mobile controls."""
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
from pathlib import Path
import shutil
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from arcade_smoke import Project


def dimensions(page):
    for width in (1280, 1024, 900, 768, 620, 420, 375, 360, 320):
        page.set_viewport_size({"width": width, "height": 850})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.set_viewport_size({"width": 1190, "height": 820})
    for selector in ("#build", "#jump", "#brace", "#secure", "#pause", "#restart"):
        assert page.locator(selector).bounding_box()["height"] >= 44, selector


def click_route(page, route):
    page.click("#build")
    for i in range(1, len(route) - 1, 2):
        page.click(f"#node-{route[i]}")
        page.click(f"#node-{route[i + 1]}")
    page.click("#jump")
    for node in route[1:]:
        page.click(f"#node-{node}")
    page.click("#secure")


def main():
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            page = browser.new_page(viewport={"width": 1190, "height": 820}, has_touch=True)
            errors, bad = [], []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("response", lambda response: bad.append((response.status, response.url)) if response.status >= 400 else None)
            page.set_default_timeout(12000)
            base = f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/"
            page.goto(base + "apps/spanward/")
            page.wait_for_selector('#foundry[data-engine="phaser"]')
            page.wait_for_selector("#world canvas")
            dimensions(page)
            page.click("#panel-actions button")
            page.wait_for_selector('#foundry[data-phase="live"]')
            page.click("#node-28")
            assert "中继" in page.locator("#message").inner_text()
            page.click("#node-29")
            page.wait_for_selector('#foundry[data-actions="1"][data-rival="1"]')
            page.click("#jump")
            page.click("#node-28")
            page.wait_for_selector('#foundry[data-actions="2"]')
            page.click("#node-29")
            page.wait_for_selector('#foundry[data-actions="3"]')
            page.keyboard.press("p")
            page.wait_for_selector('#foundry[data-phase="paused"]')
            page.reload()
            page.wait_for_selector('#foundry[data-phase="paused"][data-actions="3"]')
            page.click("#panel-actions button")
            page.wait_for_selector('#foundry[data-phase="live"]')

            page.set_viewport_size({"width": 375, "height": 820})
            page.click("#build")
            page.wait_for_selector("#mobile-picks .chip")
            for item in page.locator("#mobile-picks .chip").all():
                assert item.bounding_box()["height"] >= 44
            target = page.locator("#mobile-picks .chip").first.bounding_box()
            page.touchscreen.tap(target["x"] + target["width"] / 2, target["y"] + target["height"] / 2)
            page.wait_for_function("document.querySelector('#mobile-picks .chip')?.textContent.includes('终点')")
            target = page.locator("#mobile-picks .chip").first.bounding_box()
            page.touchscreen.tap(target["x"] + target["width"] / 2, target["y"] + target["height"] / 2)
            page.wait_for_selector('#foundry[data-actions="4"]')
            assert page.evaluate("getSelection().toString()") == ""
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

            # The fixed three chapter routes must be playable through the actual page controls.
            page.set_viewport_size({"width": 1190, "height": 820})
            page.click("#restart")
            page.wait_for_selector('#foundry[data-phase="ready"]')
            page.click("#panel-actions button")
            routes = page.evaluate("import('./game.js').then(m => m.levels.map(x => x.recommended))")
            for chapter, route in enumerate(routes):
                click_route(page, route)
                phase = "won" if chapter == len(routes) - 1 else "interlude"
                page.wait_for_selector(f'#foundry[data-phase="{phase}"]')
                if chapter < len(routes) - 1:
                    page.locator("#panel-actions .chip").nth(0 if chapter == 0 else 1).click()
                    page.wait_for_selector('#foundry[data-phase="ready"]')
                    page.click("#panel-actions button")
            assert page.locator("#panel-title").inner_text() == "群岛能源线贯通"
            page.click("#panel-actions button")
            page.wait_for_selector('#foundry[data-phase="ready"][data-chapter="1"]')
            assert not errors, errors
            assert not bad, bad
            print("PASS Phaser canvas, double span placement, linked jumps, rival tempo, pause/resume, save, three chapter clear and 320–1280px mobile controls", flush=True)
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    main()
