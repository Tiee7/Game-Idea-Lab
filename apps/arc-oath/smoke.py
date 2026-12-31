"""Exercise Arc Oath from the playable page and capture real game states."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = "https://tiee7.github.io/Game-Idea-Lab/"
SAVE_KEY = "gil-arc-oath-run-v1"


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def saved(page):
    return page.evaluate(f"JSON.parse(localStorage.getItem('{SAVE_KEY}'))")


def choose_pilot(page, pilot_id):
    button = page.locator(f'#crew [data-pilot="{pilot_id}"]')
    if button.get_attribute("aria-pressed") != "true":
        button.click()


def clear_campaign(page):
    seal_routes = ("NES", "ESW", "SWN", "WNE", "ENW", "ENW")
    shooter = {"N": ("rail", "S"), "E": ("prism", "W"), "S": ("ward", "N"), "W": ("seer", "E")}
    for wave, route in enumerate(seal_routes):
        state = saved(page)
        assert state["wave"] == wave, state
        start_at = state["sealIndex"]
        for side in route[start_at:]:
            pilot_id, direction = shooter[side]
            state = saved(page)
            assert state["phase"] == "live" and pilot_id not in state["acted"], state
            choose_pilot(page, pilot_id)
            page.locator("#mode-fire").click()
            page.locator(f'[data-dir="{direction}"]').click()
            state = saved(page)
            assert state["sealIndex"] >= route.index(side) + 1 or state["phase"] != "live", state
            if state["phase"] != "live":
                break
            priority = ("ward", "rail", "prism", "seer")
            defender = next(pilot for pilot in priority if pilot not in state["acted"])
            choose_pilot(page, defender)
            page.locator("#guard").click()
            state = saved(page)
            observer = next(pilot for pilot in priority if pilot not in state["acted"])
            choose_pilot(page, observer)
            page.locator("#insight").click()
            assert saved(page)["phase"] in ("live", "between", "upgrade", "won")
        state = saved(page)
        if wave == len(seal_routes) - 1:
            assert state["phase"] == "won", state
        elif wave in (1, 3):
            assert state["phase"] == "upgrade", state
            upgrade = "prism" if wave == 1 else "read"
            page.locator(f'#overlay-upgrades [data-upgrade="{upgrade}"]').click()
        else:
            assert state["phase"] == "between", state
            page.locator("#primary").click()


def verify(base, capture=False):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        context = browser.new_context(viewport={"width": 1280, "height": 900}, has_touch=True)
        page = context.new_page()
        page.set_default_timeout(15000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
        page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
        page.goto(base, wait_until="networkidle")
        page.wait_for_selector('#cards a.game[href="apps/arc-oath/"]')
        card = page.locator('#cards a.game[href="apps/arc-oath/"]')
        assert card.locator("img").get_attribute("src") == "apps/covers/arc-oath.webp"
        card.locator("img").evaluate("img => img.decode()")
        card.click()
        page.wait_for_url("**/apps/arc-oath/")
        page.wait_for_selector("#arena canvas")
        page.wait_for_function("document.querySelector('#primary') && !document.querySelector('#primary').disabled")
        assert page.title().startswith("弧域誓线")
        assert page.locator("#crew [data-pilot]").count() == 4
        assert page.locator("#crew [data-pilot]:disabled").count() == 4
        assert "四名" in page.inner_text("#overlay-copy") and "三人" in page.inner_text("#overlay-copy")

        for width in (320, 375, 430, 768, 1280):
            page.set_viewport_size({"width": width, "height": 840})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"horizontal overflow at {width}px"
            if width <= 430:
                for selector in ("#mode-glide", "#mode-fire", "[data-dir=N]", "[data-dir=E]", "[data-dir=S]", "[data-dir=W]", "#guard", "#insight", "#pause", "#restart", "#primary"):
                    box = page.locator(selector).bounding_box()
                    assert box and box["width"] >= 44 and box["height"] >= 44, (width, selector, box)
        page.set_viewport_size({"width": 1280, "height": 900})

        if capture:
            (ROOT / "apps" / "shots").mkdir(exist_ok=True)
            page.locator("#primary").click()
            page.wait_for_timeout(350)
            page.locator(".stage").screenshot(path=str(ROOT / "apps/shots/arc-oath-1.png"), animations="disabled")
            page.reload(wait_until="networkidle")
            page.wait_for_function("document.querySelector('#overlay').open")
            page.locator("#primary").click()
            page.locator("#mode-fire").click()
            page.locator('[data-dir="S"]').click()
            page.wait_for_function(f"JSON.parse(localStorage.getItem('{SAVE_KEY}')).sealIndex === 1")
            page.wait_for_timeout(250)
            page.locator(".stage").screenshot(path=str(ROOT / "apps/shots/arc-oath-2.png"), animations="disabled")
            context.close()
            context = browser.new_context(viewport={"width": 1280, "height": 900}, has_touch=True)
            page = context.new_page()
            page.set_default_timeout(15000)
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
            page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
            page.goto(base + "apps/arc-oath/", wait_until="networkidle")
            page.wait_for_selector("#arena canvas")
            page.wait_for_function("document.querySelector('#primary') && !document.querySelector('#primary').disabled")

        page.set_viewport_size({"width": 375, "height": 812})
        page.locator("#primary").tap()
        page.locator("#mode-fire").tap()
        page.locator('[data-dir="S"]').tap()
        touch_state = saved(page)
        assert touch_state["sealIndex"] == 1 and touch_state["round"] == 1, touch_state
        page.locator("#restart").tap()
        page.locator("#primary").tap()
        assert saved(page)["phase"] == "roster"
        page.set_viewport_size({"width": 1280, "height": 900})

        page.locator("#primary").click()
        state = saved(page)
        assert state["phase"] == "live" and len(state["pilots"]) == 4
        assert len({pilot["ability"] for pilot in state["pilots"]}) == 4
        page.locator("#mode-fire").click()
        page.locator('[data-dir="S"]').click()
        state = saved(page)
        assert state["sealIndex"] == 1 and state["round"] == 1 and state["acted"] == ["rail"]
        page.locator("#guard").click()
        page.locator("#insight").click()
        state = saved(page)
        assert state["round"] == 2 and state["core"] == 5 and len(state["pilots"]) == 4
        assert state["boss"]["side"] == "E" and state["acted"] == []

        page.locator("#pause").tap()
        assert saved(page)["paused"] is True
        page.reload(wait_until="networkidle")
        page.wait_for_function("document.querySelector('#overlay').open")
        page.locator("#primary").tap()
        assert saved(page)["paused"] is False
        page.locator("#restart").tap()
        assert "重新开始整段战役" in page.inner_text("#overlay-title")
        page.locator("#secondary").tap()
        assert saved(page)["round"] == 2
        assert page.evaluate("getComputedStyle(document.querySelector('.rules-copy')).userSelect") == "text"
        assert page.evaluate("getComputedStyle(document.querySelector('.arena')).touchAction") == "none"
        clear_campaign(page)

        page.locator('#overlay .overlay-links a[href="../?preset=arc-oath#mix"]').click()
        page.wait_for_url("**/apps/?preset=arc-oath#mix")
        page.wait_for_function("document.querySelector('[data-preset=arc-oath][aria-current=true]')")
        assert page.input_value("#presetSelect") == "arc-oath"
        page.locator('nav a[href="../#games"]').click()
        page.wait_for_url("**/#games")
        assert page.locator("#cards").is_visible()
        assert not errors, errors
        print("PASS arc-oath: first hit, three-order round, four unique pilots, pause/resume, restart cancel", flush=True)
        print("PASS arc-oath: 375px touch start, aim mode and first seal", flush=True)
        print("PASS arc-oath: six duels across three board sizes, both glass gates and two intermission upgrades", flush=True)
        print("PASS arc-oath: five widths, mobile targets, rules selection, mixer preset and gamehall return", flush=True)
        if capture:
            print("PASS arc-oath: captured two different gameplay states", flush=True)
        context.close()
        browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--public", action="store_true", help="exercise the published GitHub Pages page")
    parser.add_argument("--capture", action="store_true", help="save two genuine gameplay screenshots")
    args = parser.parse_args()
    if args.public:
        verify(PUBLIC, capture=False)
        return
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        verify(f"http://127.0.0.1:{server.server_port}/", capture=args.capture)


if __name__ == "__main__":
    main()
