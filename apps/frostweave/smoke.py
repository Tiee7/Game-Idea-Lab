"""Exercise frostweave at phone width and through the full five-wave campaign."""
import shutil
import threading
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def mobile(browser, base):
    context = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True, is_mobile=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.goto(base + "apps/frostweave/?view=flat", wait_until="networkidle")
    page.wait_for_selector("#modal-action:visible")
    assert page.title().startswith("霜庭织誓")
    assert page.locator("#stage").get_attribute("data-engine") == "flat"
    assert page.locator(".anchor-button").count() == 6
    for width in (320, 375, 768, 1280):
        page.set_viewport_size({"width": width, "height": 812})
        page.wait_for_timeout(80)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"horizontal overflow at {width}px"
        sizes = page.evaluate("""() => [...document.querySelectorAll('#pause,#reset,#dodge,#guard,#attack,#pulse,.anchor-button,.dpad button')]
          .filter(e => e.getClientRects().length)
          .map(e => ({ label: e.id || e.dataset.anchor || e.dataset.move, width: e.getBoundingClientRect().width, height: e.getBoundingClientRect().height }))""")
        assert sizes and all(s["width"] >= 44 and s["height"] >= 44 for s in sizes), f"small touch target at {width}px: {sizes}"
    page.set_viewport_size({"width": 375, "height": 812})
    page.locator("#modal-action").tap()
    page.locator('[data-anchor="0"]').tap()
    page.locator('[data-anchor="3"]').tap()
    page.wait_for_function("document.querySelector('#stage').dataset.linkCount === '1'")
    before = int(page.locator("#stamina-value").inner_text())
    page.locator("#dodge").tap()
    assert int(page.locator("#stamina-value").inner_text()) < before
    page.locator("#pause").tap()
    assert page.locator("#modal-title").inner_text() == "守庭暂歇"
    page.reload(wait_until="networkidle")
    assert page.locator("#modal-title").inner_text() == "守庭暂歇"
    page.locator("#modal-action").tap()
    assert page.locator("#stage").get_attribute("data-phase") == "play"
    assert not errors, errors
    context.close()
    print("PASS 320/375/768/1280px layout and 44px touch targets; 375px weave, dodge, pause and resume", flush=True)


def move_toward(page, limit=2.35):
    for _ in range(28):
        values = page.locator("#stage").evaluate("e => e.dataset")
        dx = float(values["bossX"]) - float(values["playerX"])
        dz = float(values["bossZ"]) - float(values["playerZ"])
        if (dx * dx + dz * dz) ** .5 <= limit:
            return
        keys = []
        if dx > .12:
            keys.append("ArrowRight")
        elif dx < -.12:
            keys.append("ArrowLeft")
        if dz > .12:
            keys.append("ArrowDown")
        elif dz < -.12:
            keys.append("ArrowUp")
        for key in keys:
            page.keyboard.down(key)
        page.wait_for_timeout(125)
        for key in keys:
            page.keyboard.up(key)
        if page.locator("#stage").get_attribute("data-phase") != "play":
            return


def clear_wave(page, wave):
    page.set_default_timeout(12000)
    print(f"RUN wave {wave + 1}", flush=True)
    for _ in range(18):
        state = page.locator("#stage").evaluate("e => e.dataset")
        if state["phase"] != "play" or int(state["bossHp"]) <= 0:
            break
        if state["bossMode"] == "tell":
            attack = state["bossAttack"]
            if attack == "bell" and int(state["linkCount"]) == 0 and int(page.locator("#light-value").inner_text().split(" /")[0]) > 0:
                page.locator('[data-anchor="0"]').click()
                page.locator('[data-anchor="3"]').click()
            move_toward(page)
            state = page.locator("#stage").evaluate("e => e.dataset")
            if state["phase"] != "play":
                break
            if state["bossMode"] == "tell":
                timer = max(0, float(state["bossTimer"]) - .18)
                if timer > 0:
                    page.wait_for_timeout(timer * 1000)
                page.keyboard.down("k")
                page.wait_for_function("document.querySelector('#stage').dataset.bossMode === 'recover'")
                page.keyboard.up("k")
                page.wait_for_timeout(90)
        state = page.locator("#stage").evaluate("e => e.dataset")
        if state["phase"] != "play":
            break
        if state["bossMode"] == "recover" and state["punished"] == "false":
            move_toward(page, 2.55)
            if page.locator("#stage").get_attribute("data-boss-mode") == "tell":
                continue
            page.locator("#attack").click()
            state = page.locator("#stage").evaluate("e => e.dataset")
            print(f"HIT wave {wave + 1} boss={state['bossHp']} phase={state['phase']} player={state['playerHp']} core={state['coreHp']}", flush=True)
        else:
            page.wait_for_function("document.querySelector('#stage').dataset.bossMode === 'tell' || document.querySelector('#stage').dataset.phase !== 'play'")
    assert page.locator("#stage").get_attribute("data-phase") in ("between", "won"), page.locator("#message").inner_text()


def desktop_campaign(browser, base):
    context = browser.new_context(viewport={"width": 1280, "height": 900})
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.set_default_timeout(12000)
    page.goto(base + "apps/frostweave/?view=flat", wait_until="networkidle")
    page.locator("#modal-action").click()
    page.locator('[data-anchor="0"]').click()
    page.locator('[data-anchor="3"]').click()
    for wave in range(5):
        if wave:
            route = ("weaver", "weaver", "keeper", "weaver")[wave - 1]
            page.locator(f'[data-route="{route}"]').click()
            state = page.locator("#stage").evaluate("e => e.dataset")
            if state["linkCount"] == "0" and int(page.locator("#light-value").inner_text().split(" /")[0]) > 0:
                page.locator('[data-anchor="0"]').click()
                page.locator('[data-anchor="3"]').click()
        clear_wave(page, wave)
        if wave < 4:
            page.wait_for_selector("#route-options:not([hidden])")
            assert page.locator("#stage").evaluate("e => Number(e.dataset.bossHp) === 0")
    assert page.locator("#stage").get_attribute("data-phase") == "won"
    assert not errors, errors
    context.close()
    print("PASS desktop: complete five-wave campaign, route commands and terminal state", flush=True)


def three_scene(browser, base):
    page = browser.new_page(viewport={"width": 1100, "height": 780})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base + "apps/frostweave/", wait_until="networkidle")
    page.wait_for_function("document.querySelector('#world').width > 0")
    assert page.locator("#stage").get_attribute("data-engine") == "three"
    page.locator("#modal-action").click()
    page.wait_for_function("document.querySelector('#stage').dataset.phase === 'play'")
    assert not errors, errors
    page.close()
    print("PASS Three.js scene initializes and enters play", flush=True)


def run(browser, base):
    three_scene(browser, base)
    mobile(browser, base)
    desktop_campaign(browser, base)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--public", action="store_true", help="check the deployed GitHub Pages build")
    args = parser.parse_args()
    if args.public:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
            try:
                run(browser, "https://tiee7.github.io/Game-Idea-Lab/")
            finally:
                browser.close()
        return
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}/"
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
            run(browser, base)
            browser.close()
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
