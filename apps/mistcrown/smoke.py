"""Exercise Mistcrown through the real mobile UI and clear a fixed full campaign."""
import math
import shutil
import threading
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
STORAGE_KEY = "game-idea-lab-mistcrown-105"
PUBLIC_URL = "https://tiee7.github.io/Game-Idea-Lab/"


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def read_run(page):
    return page.evaluate(f"() => JSON.parse(localStorage.getItem('{STORAGE_KEY}'))")


def wrap(degrees):
    return ((degrees + 540) % 360) - 180


def preview(run, island, target, rotation=None):
    source = next(item for item in run["islands"] if item["id"] == island["id"])
    cannon = (source["rotation"] if rotation is None else rotation) * 45
    bearing = math.degrees(math.atan2(target["z"] - source["z"], target["x"] - source["x"]))
    relative = wrap(bearing - cannon)
    error = abs(wrap(relative - run["aimOffset"]))
    dx = target["x"] - source["x"]
    dz = target["z"] - source["z"]
    length2 = dx * dx + dz * dz
    blockers = []
    for candidate in run["islands"]:
        if candidate["id"] == island["id"] or candidate["id"] == "core":
            continue
        t = ((candidate["x"] - source["x"]) * dx + (candidate["z"] - source["z"]) * dz) / length2
        if t <= 0.08 or t >= 0.92:
            continue
        px = source["x"] + dx * t
        pz = source["z"] + dz * t
        if math.hypot(candidate["x"] - px, candidate["z"] - pz) < 0.78:
            blockers.append(candidate["id"])
    relayed = bool(
        blockers
        and run.get("relay")
        and run["relay"]["from"] == island["id"]
        and run["relay"]["to"] == blockers[0]
        and run["relay"]["round"] == run["round"]
    )
    in_arc = abs(relative) <= 30
    return {
        "relative": relative,
        "in_arc": in_arc,
        "blocked": bool(blockers) and not relayed,
        "accurate": in_arc and error <= run["precision"] and (not blockers or relayed),
    }


def find_direct_shot(run, target):
    for island in run["islands"]:
        current = preview(run, island, target)
        if current["in_arc"] and not current["blocked"]:
            return island["id"], 0, current
        if not run["crew"]["navigator"]["spent"]:
            for direction in (-1, 1):
                turned = preview(run, island, target, (island["rotation"] + direction) % 8)
                if turned["in_arc"] and not turned["blocked"]:
                    return island["id"], direction, turned
    return None


def aim_to(page, value):
    run = read_run(page)
    current = run["aimOffset"]
    target = max(-30, min(30, math.floor(value + 0.5)))
    control = page.locator("#aim")
    control.focus()
    key = "ArrowRight" if target > current else "ArrowLeft"
    for _ in range(abs(target - current)):
        page.keyboard.press(key)
    assert int(control.input_value()) == target, (current, target, control.input_value())


def play_campaign(page):
    steps = 0
    while steps < 40:
        steps += 1
        run = read_run(page)
        if run["phase"] in ("won", "lost"):
            break
        if run["phase"] == "upgrade":
            page.locator('[data-upgrade="ammo"]').tap()
            continue
        target = next(
            iter(sorted(
                (enemy for enemy in run["enemies"] if enemy["alive"] and not enemy["shield"]),
                key=lambda enemy: (enemy["eta"], enemy["hp"]),
            )),
            None,
        )
        shot = find_direct_shot(run, target) if target else None
        if shot:
            island_id, direction, line = shot
            page.locator("#island-select").select_option(island_id)
            if direction:
                page.locator("#turn-right" if direction > 0 else "#turn-left").tap()
            page.locator(f'[data-target="{target["id"]}"]').tap()
            aim_to(page, line["relative"])
            page.locator("#fire").tap()
            after = read_run(page)
            if not after["crew"]["gunner"]["spent"]:
                raise AssertionError(f"shot command did not fire: {after['message']}")
        run = read_run(page)
        if not run["crew"]["navigator"]["spent"] and len(run["islands"]) > 1:
            island_id = next(item["id"] for item in run["islands"] if item["id"] != run["selectedIsland"])
            page.locator("#island-select").select_option(island_id)
            page.locator("#turn-right").tap()
        run = read_run(page)
        if not run["crew"]["warden"]["spent"] and run["wards"] > 0:
            page.locator("#brace").tap()
        run = read_run(page)
        if run["orders"]:
            page.locator("#end-round").tap()
    final = read_run(page)
    assert final["phase"] == "won", (final["phase"], final["stage"], final["message"], final["core"], final["kills"])
    assert final["stage"] == 3 and final["islands"] and len(final["islands"]) == 8
    assert final["core"] > 0 and final["kills"] >= 6
    assert page.locator("#result-title").inner_text() == "雾冠守住了"
    return final


def main(public=False):
    server = None
    if public:
        home = PUBLIC_URL
    else:
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
        port = server.server_address[1]
        threading.Thread(target=server.serve_forever, daemon=True).start()
        home = f"http://127.0.0.1:{port}/"
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
            context = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True, reduced_motion="reduce")
            page = context.new_page()
            page.set_default_timeout(30000)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
            page.goto(home, wait_until="networkidle")
            card = page.locator('#cards a.game[href="apps/mistcrown/"]')
            assert card.count() == 1, "mistcrown needs a visible gamehall entry"
            card.tap()
            page.wait_for_url("**/apps/mistcrown/")
            page.wait_for_load_state("networkidle")
            page.wait_for_function("document.querySelector('#arena').dataset.engine === 'three'")
            assert page.title().startswith("雾冠炮庭")
            assert page.locator("#start").is_enabled()
            assert not page.evaluate("document.documentElement.scrollWidth > innerWidth")

            page.locator("#start").tap()
            assert read_run(page)["phase"] == "command"
            page.locator('[data-target="s1-enemy-0"]').tap()
            aim = page.locator("#aim")
            bounds = aim.bounding_box()
            page.touchscreen.tap(bounds["x"] + bounds["width"] * 0.22, bounds["y"] + bounds["height"] / 2)
            touch_aim = int(aim.input_value())
            assert touch_aim < -5 and read_run(page)["aimOffset"] == touch_aim, touch_aim
            page.locator("#pause").tap()
            assert page.locator("#pause-layer").is_visible()
            page.reload(wait_until="networkidle")
            assert page.locator("#pause-layer").is_visible()
            assert read_run(page)["selectedTarget"] == "s1-enemy-0"
            assert read_run(page)["aimOffset"] == touch_aim
            page.locator("#resume").tap()
            assert page.locator("#pause-layer").is_hidden()

            final = play_campaign(page)
            assert page.evaluate("String(getSelection()) === ''"), "touch controls must not select game text"
            for width in (320, 375, 430, 768, 1280):
                page.set_viewport_size({"width": width, "height": 860})
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
            page.locator("#result-retry").tap()
            assert read_run(page)["phase"] == "ready"
            assert read_run(page)["seed"] == 106
            page.locator("nav.nav a").tap()
            page.wait_for_url("**/apps/?preset=mistcrown#mix")
            page.wait_for_function("!document.querySelector('#mix').hidden && document.querySelector('#presetSelect').value === 'mistcrown'")
            assert page.locator("#mix").is_visible()
            assert page.locator("#presetSelect").input_value() == "mistcrown"
            page.locator('a[href="../#games"]').tap()
            page.wait_for_url("**/#games")
            page.wait_for_function("document.querySelector('#cards a.game[href=\\\"apps/mistcrown/\\\"]') !== null")
            assert page.locator('#cards a.game[href="apps/mistcrown/"]').count() == 1
            assert not errors, errors
            browser.close()
            print(
                f"PASS {'public' if public else 'local'} mistcrown touch smoke: gamehall entry, Three.js, saved pause/resume, command sequence, "
                f"3 stages, 8 islands, {final['kills']} kills, five widths, combination return, no console errors"
            )
    finally:
        if server:
            server.shutdown()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--public", action="store_true", help="play from the published GitHub Pages gamehall")
    main(parser.parse_args().public)
