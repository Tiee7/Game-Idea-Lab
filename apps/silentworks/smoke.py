"""Exercise Silent Works from the arcade, through mobile controls and back."""
import argparse
from http.server import ThreadingHTTPServer
from threading import Thread
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "apps"))
from arcade_smoke import Project

PUBLIC = "https://tiee7.github.io/Game-Idea-Lab/"
SAVE_KEY = "gil-silentworks-run-v1"


def stored(page):
    return page.evaluate(f"JSON.parse(localStorage.getItem('{SAVE_KEY}'))")


def verify(base):
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        context = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
        page = context.new_page()
        page.set_default_timeout(10000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
        page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
        page.goto(base, wait_until="networkidle")
        card = page.locator('#cards a.game[href="apps/silentworks/"]')
        card.wait_for()
        assert card.count() == 1
        image = card.locator("img")
        image.evaluate("img => img.decode()")
        assert image.get_attribute("src") == "apps/covers/silentworks.webp"
        card.tap()
        page.wait_for_url("**/apps/silentworks/")
        assert page.title().startswith("静默工坊")
        page.locator("#start-now").wait_for()

        buttons = [".back", "#pause", "#restart", "#move-up", "#move-left", "#move-down", "#move-right", "#assemble", "#hide", "#lure", "#end-shift", "#panel-A-negative", "#panel-A-positive"]
        for width in (320, 375, 430, 768, 1280):
            page.set_viewport_size({"width": width, "height": 840})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"horizontal overflow at {width}px"
            if width <= 430:
                for selector in buttons:
                    box = page.locator(selector).bounding_box()
                    assert box and box["width"] >= 44 and box["height"] >= 44, f"small touch target {selector} at {width}px: {box}"
        page.set_viewport_size({"width": 375, "height": 812})
        page.locator("#start-now").tap()
        assert stored(page)["phase"] == "live"
        page.locator("#move-right").tap()
        page.locator("#move-up").tap()
        page.locator("#move-up").tap()
        assert stored(page)["stage"]["partsFound"] == 1
        assert stored(page)["stage"]["player"] == [2, 1]

        page.locator("#panel-A-positive").tap()
        assert stored(page)["stage"]["panelPositions"]["A"] == [5, 3]
        page.locator("#lure").tap()
        page.locator('.cell[data-x="4"][data-y="3"]').tap()
        assert stored(page)["beacons"] == 1
        assert stored(page)["decoy"] == [4, 3]
        page.locator("#end-shift").tap()
        assert stored(page)["decoy"] is None

        page.locator(".rules-card summary").tap()
        assert page.locator(".rules-card").evaluate("el => el.open")
        assert page.locator(".rules-copy").evaluate("el => getComputedStyle(el).userSelect") == "text"
        page.locator(".rules-card summary").tap()
        page.locator("#pause").tap()
        assert stored(page)["phase"] == "paused"
        page.reload(wait_until="networkidle")
        assert page.locator("#phase-chip").inner_text() == "已暂停"
        page.locator("#resume-now").tap()
        assert stored(page)["phase"] == "live"
        assert not errors, errors
        page.locator(".mix-link").tap()
        page.wait_for_url("**/apps/?preset=silentworks#mix")
        page.wait_for_selector('[data-preset="silentworks"][aria-current="true"]')
        assert page.input_value("#presetSelect") == "silentworks"
        page.go_back(wait_until="domcontentloaded")
        page.wait_for_url("**/apps/silentworks/")
        assert not errors, errors
        print("PASS silentworks: gamehall cover, five widths, 44px command targets, ordered part pickup, panel slide, sound lure, rules, pause/resume and mixer preset", flush=True)

        page.locator(".back").tap()
        page.wait_for_url("**/#games")
        assert page.locator('#cards a.game[href="apps/silentworks/"]').is_visible()
        print("PASS silentworks: return path to the gamehall", flush=True)
        context.close()
        browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--public", action="store_true", help="exercise the public GitHub Pages entry")
    args = parser.parse_args()
    if args.public:
        verify(PUBLIC)
        return
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        verify(f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")


if __name__ == "__main__":
    main()
