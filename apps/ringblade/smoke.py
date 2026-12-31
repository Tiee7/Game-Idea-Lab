"""Exercise the Ringblade gamehall entry, mobile controls and pause resume."""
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
SAVE_KEY = "gil-ringblade-run-v1"


def saved(page):
    return page.evaluate(f"JSON.parse(localStorage.getItem('{SAVE_KEY}'))")


def verify(base):
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        context = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
        page = context.new_page()
        page.set_default_timeout(15000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
        page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
        page.goto(base, wait_until="networkidle")
        page.wait_for_selector('#cards a.game[href="apps/ringblade/"]')
        card = page.locator('#cards a.game[href="apps/ringblade/"]')
        assert card.count() == 1
        image = card.locator("img")
        image.evaluate("img => img.decode()")
        assert image.get_attribute("src") == "apps/covers/ringblade.webp"
        card.tap()
        page.wait_for_url("**/apps/ringblade/")
        page.wait_for_selector("#arena canvas")
        assert page.title().startswith("轨刃协议")

        for width in (320, 375, 430, 768, 1280):
            page.set_viewport_size({"width": width, "height": 840})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"horizontal overflow at {width}px"
            if width <= 430:
                for selector in ("[data-move=up]", "[data-move=left]", "[data-move=down]", "[data-move=right]", "#attack", "#switch", "#polarity-button", "#restart", "#phase-toggle"):
                    box = page.locator(selector).bounding_box()
                    assert box and box["width"] >= 44 and box["height"] >= 44, f"small touch target {selector} at {width}px: {box}"
        page.set_viewport_size({"width": 375, "height": 812})

        page.locator("#primary").tap()
        assert page.locator("#phase-label").inner_text() == "交战中"
        page.locator(".rules-panel summary").tap()
        assert page.locator(".rules-panel").evaluate("node => node.open")
        assert page.locator(".rules-copy").evaluate("el => getComputedStyle(el).userSelect") == "text"
        page.locator(".rules-panel summary").tap()
        page.locator('.operator-card[data-operator="1"]').tap()
        page.wait_for_function(f"JSON.parse(localStorage.getItem('{SAVE_KEY}')).operator === 1")
        page.locator("#phase-toggle").tap()
        page.wait_for_function(f"JSON.parse(localStorage.getItem('{SAVE_KEY}')).polarity === 'black'")
        page.locator("#arena").scroll_into_view_if_needed()
        stage = page.locator("#arena").bounding_box()
        page.touchscreen.tap(stage["x"] + stage["width"] * 0.68, stage["y"] + stage["height"] * 0.46)
        page.wait_for_function(f"JSON.parse(localStorage.getItem('{SAVE_KEY}')).energy < 6")
        page.keyboard.press("p")
        assert page.locator("#phase-label").inner_text() == "已暂停"
        page.reload(wait_until="networkidle")
        page.wait_for_function("document.querySelector('#phase-label')?.textContent === '已暂停'")
        page.locator("#primary").tap()
        assert page.locator("#phase-label").inner_text() == "交战中"
        page.locator("#restart").tap()
        page.wait_for_function(f"JSON.parse(localStorage.getItem('{SAVE_KEY}')).phase === 'ready'")
        page.locator("#primary").tap()
        assert not errors, errors
        print("PASS ringblade: gamehall cover, five widths, 44px touch controls, rules text, phase, operator, aim attack, pause/reload and restart", flush=True)
        page.locator(".brand").tap()
        page.wait_for_url("**/#games")
        assert page.locator('#cards a.game[href="apps/ringblade/"]').is_visible()
        print("PASS ringblade: return path to the gamehall", flush=True)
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
