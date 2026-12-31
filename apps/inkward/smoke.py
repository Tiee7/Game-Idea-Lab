"""Exercise the Inkward arcade entry and complete a deterministic campaign in Chromium."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = "https://tiee7.github.io/Game-Idea-Lab/"
SAVE_KEY = "gil-inkward-run-v1"
ROUTES = [
    "NESEEE", "SENNSSSEE", "NESEEEE",
    "NESSS", "NESSEWEE", "NESSSS",
    "SENSSS", "SENSSSEE", "SENSSSS",
    "NESEEE", "NESEENNSS", "NESEEEE",
    "NEESSS", "NEESSWEWW", "NEESSSS",
    "NEESWW", "SENENNSS", "NEESWWW",
]
KEYS = {"N": "ArrowUp", "E": "ArrowRight", "S": "ArrowDown", "W": "ArrowLeft"}


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def saved(page):
    return page.evaluate(f"JSON.parse(localStorage.getItem('{SAVE_KEY}'))")


def campaign(page):
    page.locator("#restart").click()
    page.locator("#primary").click()
    for index, route in enumerate(ROUTES):
        for direction in route:
            page.keyboard.press(KEYS[direction])
        page.wait_for_function(f"JSON.parse(localStorage.getItem('{SAVE_KEY}')).phase === 'wave-clear'")
        assert saved(page)["wave"] == index % 3
        if index < len(ROUTES) - 1:
            page.locator("#primary").click()
            if index % 3 == 2:
                page.locator('[data-upgrade="sail"]').click()
                assert saved(page)["glide"] == 4
    assert saved(page)["chapter"] == 5
    page.locator("#primary").click()
    page.wait_for_function(f"JSON.parse(localStorage.getItem('{SAVE_KEY}')).phase === 'won'")


def verify(base):
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        context = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
        page = context.new_page()
        errors = []
        page.set_default_timeout(15000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
        page.goto(base, wait_until="networkidle")
        page.wait_for_selector('#cards a.game[href="apps/inkward/"]')
        card = page.locator('#cards a.game[href="apps/inkward/"]')
        assert card.count() == 1
        assert card.locator("img").get_attribute("src") == "apps/covers/inkward.webp"
        card.click()
        page.wait_for_url("**/apps/inkward/")
        page.wait_for_selector("#board canvas")
        assert page.title().startswith("墨潮护阵")

        for width in (320, 375, 430, 768, 1280):
            page.set_viewport_size({"width": width, "height": 840})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"horizontal overflow at {width}px"
            if width <= 430:
                for selector in ("[data-dir=N]", "[data-dir=E]", "[data-dir=S]", "[data-dir=W]", "#scan", "#pause", "#restart"):
                    box = page.locator(selector).bounding_box()
                    assert box and box["width"] >= 44 and box["height"] >= 44, f"small touch target {selector} at {width}px: {box}"
        page.set_viewport_size({"width": 375, "height": 812})

        page.locator("#primary").tap()
        page.locator("#scan").tap()
        state = saved(page)
        assert state["budget"] == 10 and state["focus"] == 0 and len(state["forecast"]) == 1

        board = page.locator("#board").bounding_box()
        page.mouse.move(board["x"] + board["width"] / 2, board["y"] + board["height"] / 2)
        page.mouse.down()
        page.mouse.move(board["x"] + board["width"] / 2 + 72, board["y"] + board["height"] / 2, steps=6)
        page.mouse.up()
        page.wait_for_function(f"JSON.parse(localStorage.getItem('{SAVE_KEY}')).budget === 9")
        page.locator("#pause").tap()
        assert page.locator("#phase").inner_text() == "已暂停"
        page.reload(wait_until="networkidle")
        page.wait_for_function("document.querySelector('#phase')?.textContent === '已暂停'")
        page.locator("#primary").tap()
        assert page.locator("#phase").inner_text() == "回合进行中"

        campaign(page)
        assert page.locator("#phase").inner_text() == "六岛守成"
        assert not errors, errors
        print("PASS inkward: arcade entry, cover, five widths, touch targets, drag, insight, pause/resume and all 18 waves", flush=True)
        page.locator("#return-home").click()
        page.wait_for_url("**/#games")
        assert page.locator("#cards").is_visible()
        print("PASS inkward: return path to the gamehall", flush=True)
        context.close()
        browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--public", action="store_true", help="exercise the public GitHub Pages entry")
    args = parser.parse_args()
    if args.public:
        verify(PUBLIC)
        return
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        verify(f"http://127.0.0.1:{server.server_port}/")


if __name__ == "__main__":
    main()
