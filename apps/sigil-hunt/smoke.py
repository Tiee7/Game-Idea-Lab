"""Chromium checks for the sigil duel, touch controls, save, and published route."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
STORE = "game-idea-lab.sigil-hunt.112"


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def state(page):
    return page.evaluate(f"JSON.parse(localStorage.getItem('{STORE}'))")


def touch_run(page):
    page.goto(page.url.split("apps/")[0] + "apps/sigil-hunt/", wait_until="networkidle")
    page.locator("#start").tap()
    page.locator('[data-pair="jade"]').tap()
    page.locator("#fire").tap()
    run = state(page)
    assert run["rival"]["armor"] == 2 and run["player"]["hull"] == 3 and run["round"] == 2, run
    page.locator('[data-move="0,-1"]').tap()
    assert state(page)["player"]["y"] == 5
    page.locator("#pause").tap()
    assert page.locator("#coverTitle").inner_text() == "战局暂停"
    page.reload(wait_until="networkidle")
    assert page.locator("#coverTitle").inner_text() == "战局暂停"
    page.locator("#start").tap()
    assert state(page)["phase"] == "active"
    page.keyboard.press("ArrowLeft")
    assert state(page)["player"]["x"] == 2
    page.locator("#newPattern").tap()
    page.locator("#start").tap()
    assert state(page)["seed"] == 113
    page.keyboard.press("g")
    assert state(page)["shield"] is True
    page.locator("#reset").tap()
    assert "阵号 113" in page.locator("#fieldHint").inner_text()
    page.locator("#start").tap()
    assert state(page)["seed"] == 113


def board_point(page, col, row):
    data = page.locator("#field").evaluate("""el => ({
      rect: el.getBoundingClientRect().toJSON(),
      x: Number(el.dataset.gridX), y: Number(el.dataset.gridY),
      pitch: Number(el.dataset.tileSize) + Number(el.dataset.tileGap)
    })""")
    return (
        data["rect"]["x"] + data["x"] + (col + .5) * data["pitch"],
        data["rect"]["y"] + data["y"] + (row + .5) * data["pitch"],
    )


def desktop_run(page):
    page.goto(page.url.split("apps/")[0] + "apps/sigil-hunt/", wait_until="networkidle")
    page.locator("#start").click()
    x1, y1 = board_point(page, 1, 1)
    x2, y2 = board_point(page, 5, 5)
    page.mouse.move(x1, y1)
    page.mouse.down()
    page.mouse.move(x2, y2, steps=10)
    page.mouse.up()
    assert state(page)["ammo"]["jade"] == 1
    x1, y1 = board_point(page, 3, 6)
    x2, y2 = board_point(page, 3, 0)
    page.mouse.move(x1, y1)
    page.mouse.down()
    page.mouse.move(x2, y2, steps=10)
    page.mouse.up()
    assert state(page)["rival"]["armor"] == 2
    assert state(page)["round"] == 2
    while state(page)["phase"] == "active":
        run = state(page)
        weak = run["rival"]["weaknessOrder"][run["rival"]["weakIndex"] % 3]
        if not next(pair for pair in run["pairs"] if pair["id"] == weak)["linked"]:
            page.locator(f'[data-pair="{weak}"]').click()
        page.locator("#fire").click()
    run = state(page)
    assert run["phase"] == "won" and run["rival"]["armor"] == 0 and run["pairedCount"] == 3, run


def check(browser, base):
    for width, height in ((320, 568), (375, 812), (430, 932), (740, 900), (821, 900), (1280, 900)):
        is_mobile = width <= 430
        context = browser.new_context(
            viewport={"width": width, "height": height},
            has_touch=is_mobile,
            is_mobile=is_mobile,
        )
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
        page.goto(base + "apps/sigil-hunt/", wait_until="networkidle")
        page.wait_for_selector("#field")
        assert page.locator("#soundToggle").count() == 1
        assert page.locator("#soundToggle").evaluate("el => Math.min(el.getBoundingClientRect().width, el.getBoundingClientRect().height) >= 38")
        assert page.title().startswith("星篆猎手")
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        assert page.locator("#field").evaluate("(el) => el.width > 0 && el.height > 0")
        for selector in ("[data-move]", "#fire", "#guard", "[data-pair]"):
            if is_mobile:
                assert page.locator(selector).first.evaluate("(el) => Math.min(el.getBoundingClientRect().width, el.getBoundingClientRect().height) >= 38")
        if width == 375:
            touch_run(page)
        elif width == 1280:
            desktop_run(page)
        assert not errors, errors
        context.close()
    print("PASS sigil-hunt: touch layouts, drag pair/aim, combat, pause/save, pattern reset and full duel")


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        if "--public" in sys.argv:
            check(browser, "https://tiee7.github.io/Game-Idea-Lab/")
        else:
            server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
            Thread(target=server.serve_forever, daemon=True).start()
            try:
                check(browser, f"http://127.0.0.1:{server.server_port}/")
            finally:
                server.shutdown()
        browser.close()


if __name__ == "__main__":
    main()
