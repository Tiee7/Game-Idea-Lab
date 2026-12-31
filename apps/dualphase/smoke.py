"""Exercise the dual phase command loop at touch and desktop sizes."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SAVE = "gil-dualphase-run-v1"


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def state(page):
    return page.evaluate(f"JSON.parse(localStorage.getItem('{SAVE}'))")


def tap_map_node(page, x_ratio, y_ratio):
    box = page.locator("#world canvas").bounding_box()
    assert box, "Phaser map canvas did not render"
    page.touchscreen.tap(box["x"] + box["width"] * x_ratio, box["y"] + box["height"] * y_ratio)


def click_map_node(page, x_ratio, y_ratio):
    box = page.locator("#world canvas").bounding_box()
    assert box, "Phaser map canvas did not render"
    page.mouse.click(box["x"] + box["width"] * x_ratio, box["y"] + box["height"] * y_ratio)


def mobile_run(browser, base):
    context = browser.new_context(
        viewport={"width": 375, "height": 812}, has_touch=True, is_mobile=True
    )
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
    page.goto(base + "apps/dualphase/", wait_until="networkidle")
    page.wait_for_selector("#start:enabled")
    assert page.title().startswith("双相工域")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.locator("#world canvas").evaluate("canvas => canvas.width > 0 && canvas.height > 0")

    page.locator("#start").tap()
    assert state(page)["phase"] == "play"
    page.locator('[data-unit="warden"]').tap()
    page.locator('[data-action="guard"]').tap()
    run = state(page)
    assert run["shield"] == 1 and run["actions"] == 1 and run["boss"]["windup"] == 1, run

    page.locator('[data-unit="captain"]').tap()
    page.locator('[data-action="jump"]').tap()
    tap_map_node(page, 190 / 800, 305 / 600)
    run = state(page)
    assert run["units"]["captain"] == "forge" and run["sentry"]["hp"] == 0, run
    assert run["core"] == 4 and run["shield"] == 0 and run["round"] == 2, run

    page.locator("#pause").tap()
    assert page.locator("#overlay-title").inner_text() == "指令暂停"
    page.reload(wait_until="networkidle")
    assert page.locator("#overlay-title").inner_text() == "指令暂停"
    page.locator("#continue").tap()
    page.locator("#reset").tap()
    run = state(page)
    assert run["phase"] == "ready" and run["sentry"]["hp"] == 1, run

    run["phase"] = "play"
    run["units"] = {"captain": "relay", "hauler": "cache", "warden": "hub"}
    run["boss"]["target"] = "relay"
    run["boss"]["windup"] = 1
    run["actions"] = 0
    run["acted"] = []
    page.evaluate("run => localStorage.setItem('gil-dualphase-run-v1', JSON.stringify(run))", run)
    page.reload(wait_until="networkidle")
    page.locator("#continue").tap()
    page.locator('[data-action="dodge"]').tap()
    tap_map_node(page, 400 / 800, 286 / 600)
    run = state(page)
    assert run["units"]["captain"] == "fork" and run["core"] == 4, run
    assert "闪离" in run["message"] and "落空" in run["message"], run
    assert not errors, errors
    context.close()


def desktop_run(browser, base):
    context = browser.new_context(viewport={"width": 1280, "height": 900})
    page = context.new_page()
    page.set_default_timeout(7000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
    page.goto(base + "apps/dualphase/", wait_until="networkidle")
    page.locator("#start").click()
    page.keyboard.press("3")
    page.keyboard.press("g")
    assert state(page)["shield"] == 1
    page.keyboard.press("p")
    assert page.locator("#overlay-title").inner_text() == "指令暂停"
    page.locator("#continue").click()
    page.locator("#reset").click()
    assert state(page)["phase"] == "ready"

    page.locator("#start").click()
    for sector in range(4):
        if sector:
            page.locator("#next-sector").click()
            page.wait_for_timeout(150)

        page.locator('[data-unit="captain"]').click()
        route = [
            ("jump", (190 / 800, 305 / 600)),
            ("move", (400 / 800, 286 / 600)),
            ("move", (400 / 800, 148 / 600)),
        ] if sector % 2 == 0 else [
            ("move", (585 / 800, 428 / 600)),
            ("move", (400 / 800, 286 / 600)),
            ("move", (400 / 800, 148 / 600)),
        ]
        for command, point in route:
            page.locator('[data-unit="captain"]').click()
            action = page.locator(f'[data-action="{command}"]')
            if not action.is_enabled():
                raise AssertionError({"sector": sector, "command": command, "current": page.locator("#current-unit").inner_text(), "paused": page.locator("#pause").inner_text(), "run": state(page)})
            action.click()
            click_map_node(page, *point)
            expected = "forge" if command == "jump" else None
            if expected and state(page)["units"]["captain"] != expected:
                raise AssertionError({"sector": sector, "command": command, "run": state(page)})
            page.locator('[data-unit="warden"]').click()
            guard = page.locator('[data-action="guard"]')
            if not guard.is_enabled():
                raise AssertionError({"sector": sector, "guard": command, "run": state(page)})
            guard.click()

        guard_steps = 0
        while state(page)["boss"]["hp"] > 0:
            page.locator('[data-unit="captain"]').click()
            page.locator('[data-action="counter"]').click()
            if state(page)["boss"]["hp"] == 0:
                break
            page.locator('[data-unit="warden"]').click()
            page.locator('[data-action="guard"]').click()
            guard_steps += 1
            assert guard_steps < 12, state(page)
        run = state(page)
        assert run["phase"] == ("won" if sector == 3 else "between"), run
        assert run["core"] > 0 and run["boss"]["hp"] == 0, run
    final = state(page)
    assert final["phase"] == "won" and final["cleared"] == [0, 1, 2, 3], final
    assert not errors, errors
    context.close()


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        if "--public" in sys.argv:
            base = "https://tiee7.github.io/Game-Idea-Lab/"
            mobile_run(browser, base)
            desktop_run(browser, base)
        else:
            server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
            Thread(target=server.serve_forever, daemon=True).start()
            try:
                base = f"http://127.0.0.1:{server.server_port}/"
                mobile_run(browser, base)
                desktop_run(browser, base)
            finally:
                server.shutdown()
        browser.close()
    print("PASS dualphase: 375px touch jump/guard/dodge/save and desktop full four-sector campaign")


if __name__ == "__main__":
    main()
