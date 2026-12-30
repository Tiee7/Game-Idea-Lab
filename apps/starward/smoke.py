"""Exercise Starward's Phaser scene, timing controls, persistence and mobile layout."""
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import shutil
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from arcade_smoke import Project


def check_layout(page):
    for width in (1280, 1024, 900, 768, 620, 420, 375, 360, 320):
        page.set_viewport_size({"width": width, "height": 850})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.set_viewport_size({"width": 1190, "height": 820})
    for selector in ("#launch", "#ring-prev", "#ring-next", "#pulse", "#pause", "#restart"):
        assert page.locator(selector).bounding_box()["height"] >= 44, selector


def main():
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            page = browser.new_page(viewport={"width": 1190, "height": 820}, has_touch=True)
            errors = []
            bad_responses = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("response", lambda response: bad_responses.append((response.url, response.status)) if response.status >= 400 else None)
            page.set_default_timeout(12000)
            base = f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/"
            page.goto(base + "apps/starward/")
            page.wait_for_selector('#arena[data-engine="phaser"]')
            page.wait_for_selector("#world canvas")
            check_layout(page)
            page.click("#launch")
            page.wait_for_selector('#arena[data-phase="live"]')
            page.wait_for_function("Number(document.querySelector('#arena').dataset.enemies) > 0")
            page.keyboard.down("d")
            page.wait_for_timeout(180)
            page.keyboard.up("d")
            assert float(page.locator("#arena").get_attribute("data-player-x")) > 460
            page.keyboard.press("Space")
            page.wait_for_function("document.querySelector('#arena').dataset.quality !== 'none'")
            page.wait_for_selector('#arena[data-quality="perfect"], #arena[data-quality="good"], #arena[data-quality="early"], #arena[data-quality="late"]')
            page.wait_for_timeout(760)
            page.click("#ring-next")
            page.wait_for_function("document.querySelector('#arena').dataset.partner === '1'")
            page.keyboard.press("p")
            page.wait_for_selector('#arena[data-phase="paused"]')
            page.reload()
            page.wait_for_selector('#arena[data-phase="paused"]')
            page.click("#launch")
            page.wait_for_selector('#arena[data-phase="live"]')
            page.set_viewport_size({"width": 375, "height": 820})
            game_box = page.locator("#world canvas").bounding_box()
            start_x = game_box["x"] + game_box["width"] * 0.5
            start_y = game_box["y"] + game_box["height"] * 0.7
            before_drag = float(page.locator("#arena").get_attribute("data-player-x"))
            client = page.context.new_cdp_session(page)
            client.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": start_x, "y": start_y, "id": 0, "radiusX": 2, "radiusY": 2, "force": 1}]})
            client.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": start_x + 65, "y": start_y, "id": 0, "radiusX": 2, "radiusY": 2, "force": 1}]})
            page.wait_for_timeout(180)
            client.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            page.wait_for_function("value => Number(document.querySelector('#arena').dataset.playerX) > value", arg=before_drag + 5)
            page.locator("#pulse").scroll_into_view_if_needed()
            bounds = page.locator("#pulse").bounding_box()
            page.touchscreen.tap(bounds["x"] + bounds["width"] / 2, bounds["y"] + bounds["height"] / 2)
            page.locator("#pause").scroll_into_view_if_needed()
            bounds = page.locator("#pause").bounding_box()
            page.touchscreen.tap(bounds["x"] + bounds["width"] / 2, bounds["y"] + bounds["height"] / 2)
            page.wait_for_selector('#arena[data-phase="paused"]')
            assert page.evaluate("getSelection().toString()") == ""
            page.set_viewport_size({"width": 320, "height": 780})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.click("#restart")
            page.wait_for_selector('#arena[data-phase="ready"][data-wave="1"]')
            page.evaluate("""async () => {
              const model = await import('./game.js');
              const state = model.create(2024);
              model.start(state);
              state.spawned = 4;
              state.enemies = [];
              model.step(state, {}, model.dt);
              localStorage.setItem('game-idea-lab.starward.v1', JSON.stringify(state));
            }""")
            page.reload()
            page.wait_for_selector('#arena[data-phase="draft"]')
            assert page.locator("#offers .offer").count() == 3
            page.click("#offers .offer")
            page.wait_for_selector('#arena[data-phase="live"][data-wave="2"]')
            page.set_viewport_size({"width": 320, "height": 780})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert not errors, errors
            assert not bad_responses, bad_responses
            print("PASS Phaser scene, continuous move, beat action, linked step, pause/resume, local save, 320–1280px and mobile taps", flush=True)
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    main()
