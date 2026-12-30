"""375px touch and full-campaign smoke for Forgeguild Raid #103."""
import argparse
import shutil
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PUBLIC_URL = "https://tiee7.github.io/Game-Idea-Lab/apps/forgeguild/"
PUBLIC_HOME_URL = "https://tiee7.github.io/Game-Idea-Lab/"


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def same(a, b):
    return a["x"] == b["x"] and a["y"] == b["y"]


def cell_id(point):
    return f'{point["x"]},{point["y"]}'


def open_step(run, source, target):
    if abs(source["x"] - target["x"]) + abs(source["y"] - target["y"]) != 1:
        return False
    size = run["size"]
    if target["x"] < 0 or target["y"] < 0 or target["x"] >= size or target["y"] >= size:
        return False
    center = run["center"]
    if source["x"] == center and target["x"] == center + 1 and source["y"] not in run["gates"]["verticalY"]:
        return False
    if source["x"] == center + 1 and target["x"] == center and source["y"] not in run["gates"]["verticalY"]:
        return False
    if source["y"] == center and target["y"] == center + 1 and source["x"] not in run["gates"]["horizontalX"]:
        return False
    if source["y"] == center + 1 and target["y"] == center and source["x"] not in run["gates"]["horizontalX"]:
        return False
    return True


def route(run, source, target, blocked=()):
    blocked = set(blocked)
    queue = [[source]]
    seen = {cell_id(source)}
    for path in queue:
        current = path[-1]
        if same(current, target):
            return path
        for point in (
            {"x": current["x"] + 1, "y": current["y"]},
            {"x": current["x"] - 1, "y": current["y"]},
            {"x": current["x"], "y": current["y"] + 1},
            {"x": current["x"], "y": current["y"] - 1},
        ):
            identity = cell_id(point)
            hazard = run["hazard"]
            active_hazard = not hazard["warning"] and same(point, hazard)
            if identity in seen or (identity in blocked and not same(point, target)) or active_hazard or not open_step(run, current, point):
                continue
            seen.add(identity)
            queue.append(path + [point])
    return None


def driver_target(run):
    origin = run["units"]["driver"]
    candidates = []
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        point = dict(origin)
        for _ in range(2):
            next_point = {"x": point["x"] + dx, "y": point["y"] + dy}
            if not open_step(run, point, next_point):
                break
            if same(run["core"], next_point):
                break
            if any(role != "driver" and same(unit, next_point) for role, unit in run["units"].items()):
                break
            if not run["hazard"]["warning"] and same(run["hazard"], next_point):
                break
            candidates.append(next_point)
            point = next_point
            if any(same(enemy, next_point) for enemy in run["enemies"]) or same(run["boss"], next_point):
                break
    blocked = [cell_id(run["core"])]
    candidates.sort(key=lambda item: (len(route(run, item, run["boss"], blocked) or [None] * 99), abs(origin["x"] - item["x"]) + abs(origin["y"] - item["y"])))
    return candidates[0] if candidates else None


def striker_action(run):
    striker = run["units"]["striker"]
    for target in run["enemies"] + [run["boss"]]:
        distance = abs(striker["x"] - target["x"]) + abs(striker["y"] - target["y"])
        if distance <= 2 and route(run, striker, target):
            return "strike", "boss" if target is run["boss"] else target["id"]
    blocked = [cell_id(unit) for role, unit in run["units"].items() if role != "striker"] + [cell_id(run["core"])]
    path = route(run, striker, run["boss"], blocked)
    if path and len(path) > 1 and not any(same(enemy, path[1]) for enemy in run["enemies"]) and not same(run["boss"], path[1]):
        return "move", path[1]
    candidates = []
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        point = {"x": striker["x"] + dx, "y": striker["y"] + dy}
        if not open_step(run, striker, point) or same(run["boss"], point) or same(run["core"], point):
            continue
        if any(same(enemy, point) for enemy in run["enemies"]):
            continue
        if any(role != "striker" and same(unit, point) for role, unit in run["units"].items()):
            continue
        if not run["hazard"]["warning"] and same(run["hazard"], point):
            continue
        candidates.append(point)
    candidates.sort(key=lambda item: len(route(run, item, run["boss"], [cell_id(run["core"])]) or [None] * 99))
    return ("move", candidates[0]) if candidates else ("strike", "boss")


def read_run(page):
    return page.evaluate("() => JSON.parse(localStorage.getItem('game-idea-lab-forgeguild-103')).run")


def click_cell(page, point):
    page.locator(f'.cell-hit[data-cell="{cell_id(point)}"]').click()


def play_one_action(page, run):
    role = run["order"][len(run["acted"])]
    if role == "driver":
        target = driver_target(run)
        assert target, f'round {run["round"]}: no safe driver target'
        page.locator("#drive-button").click()
        click_cell(page, target)
    elif role == "striker":
        action, target = striker_action(run)
        page.locator("#striker-attack" if action == "strike" else "#striker-move").click()
        if target == "boss":
            target = run["boss"]
        elif isinstance(target, str):
            target = next(enemy for enemy in run["enemies"] if enemy["id"] == target)
        click_cell(page, target)
    else:
        page.locator("#guard-button").click()


def capture_desktop_screenshots(browser):
    context = browser.new_context(viewport={"width": 1440, "height": 1000})
    page = context.new_page()
    page.set_default_timeout(8000)
    page.goto("http://127.0.0.1:" + str(server_address) + "/apps/forgeguild/", wait_until="networkidle")
    page.locator("#start").click()
    page.wait_for_function("document.querySelector('#board').dataset.phase === 'play'")
    shots = ROOT / "apps" / "shots"
    shots.mkdir(parents=True, exist_ok=True)
    page.locator(".stage").screenshot(path=str(shots / "forgeguild-1.png"), animations="disabled")
    captured = False
    for _ in range(20):
        run = read_run(page)
        if run["phase"] == "play" and run["stage"] == 2:
            page.wait_for_function("document.querySelector('#stage-code').textContent.includes('9 × 9')")
            page.locator(".stage").screenshot(path=str(shots / "forgeguild-2.png"), animations="disabled")
            captured = True
            break
        if run["phase"] == "draft":
            choice = "blade" if "blade" in run["offers"] else "ram" if "ram" in run["offers"] else run["offers"][0]
            page.locator(f'[data-upgrade="{choice}"]').click()
            continue
        play_one_action(page, run)
    assert captured, "failed to capture the expanded stage"
    context.close()


def touch_reorder(page):
    card = page.locator('.crew-card[data-role="driver"]')
    card.scroll_into_view_if_needed()
    target_card = page.locator('.crew-card[data-role="warden"]')
    target_card.scroll_into_view_if_needed()
    source = card.bounding_box()
    target = target_card.bounding_box()
    client = page.context.new_cdp_session(page)
    x1, y1 = source["x"] + source["width"] / 2, source["y"] + source["height"] / 2
    x2, y2 = target["x"] + target["width"] / 2, target["y"] + target["height"] / 2
    client.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x1, "y": y1, "id": 1, "radiusX": 2, "radiusY": 2, "force": 1}]})
    for index in range(1, 9):
        x = x1 + (x2 - x1) * index / 8
        y = y1 + (y2 - y1) * index / 8
        client.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y, "id": 1, "radiusX": 2, "radiusY": 2, "force": 1}]})
        page.wait_for_timeout(30)
    client.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    client.detach()


def run_smoke(capture=False, public=False):
    server = None
    if public:
        base = PUBLIC_URL
    else:
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        global server_address
        server_address = server.server_address[1]
        base = f"http://127.0.0.1:{server.server_port}/apps/forgeguild/"
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
            context = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
            page = context.new_page()
            page.set_default_timeout(8000)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
            if public:
                response = page.goto(PUBLIC_HOME_URL, wait_until="networkidle")
                assert response and response.status == 200
                card = page.locator('#cards a.game[href="apps/forgeguild/"]')
                assert card.count() == 1
                card.click()
                page.wait_for_url("**/apps/forgeguild/")
                response = page.goto(base, wait_until="networkidle")
            else:
                response = page.goto(base, wait_until="networkidle")
            assert response and response.status == 200
            assert page.title().startswith("炉盟远征")
            assert page.locator("#world canvas").count() == 1
            assert page.locator(".cell-hit").count() == 49
            assert not page.evaluate("document.documentElement.scrollWidth > window.innerWidth")

            page.locator("#start").tap()
            page.wait_for_function("document.querySelector('#board').dataset.phase === 'play'")
            assert page.locator(".tile-badge.enemy").count() == 1
            touch_reorder(page)
            page.wait_for_function("JSON.parse(localStorage.getItem('game-idea-lab-forgeguild-103')).run.order.join(',') === 'striker,warden,driver'")
            assert page.locator(".crew-card").evaluate_all("cards => cards.map(card => card.dataset.role).join(',')") == "striker,warden,driver"
            first = read_run(page)
            play_one_action(page, first)
            page.keyboard.press("p")
            assert page.locator("#board").get_attribute("data-phase") == "paused"
            page.reload(wait_until="networkidle")
            assert page.locator("#overlay").is_visible()
            assert page.locator(".crew-card").evaluate_all("cards => cards.map(card => card.dataset.role).join(',')") == "striker,warden,driver"
            page.locator("#resume").tap()
            assert page.locator("#board").get_attribute("data-phase") == "play"

            captured_stage_two = False
            for _ in range(50):
                run = read_run(page)
                if run["phase"] == "draft":
                    choice = "blade" if "blade" in run["offers"] else "ram" if "ram" in run["offers"] else run["offers"][0]
                    page.locator(f'[data-upgrade="{choice}"]').tap()
                    continue
                if not captured_stage_two and run["stage"] == 2:
                    assert page.locator("#stage-code").inner_text().endswith("9 × 9")
                    captured_stage_two = True
                    continue
                if run["phase"] in ("won", "lost"):
                    break
                play_one_action(page, run)
                page.wait_for_timeout(20)
            assert captured_stage_two, "campaign should reach the first expanded 9x9 stage"
            assert page.locator("#board").get_attribute("data-phase") == "won", page.locator("#overlay-copy").inner_text()
            assert "炉心 6/6" in page.locator("#overlay-copy").inner_text()
            assert not errors, errors

            for width in (320, 375, 430, 768, 1280):
                page.set_viewport_size({"width": width, "height": 860})
                page.wait_for_timeout(60)
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), f"horizontal overflow at {width}px"
            assert page.evaluate("String(getSelection()) === ''"), "touch actions should not select game text"
            if capture and not public:
                capture_desktop_screenshots(browser)
            browser.close()
            location = "public" if public else "local"
            print(f"PASS forgeguild {location} browser smoke: catalog entry, touch reorder, autosave resume, 9x9 expansion, full victory, five widths")
    finally:
        if server:
            server.shutdown()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--capture", action="store_true", help="save two genuine gameplay screenshots")
    parser.add_argument("--public", action="store_true", help="enter through GitHub Pages and verify the deployed campaign")
    args = parser.parse_args()
    if args.capture and args.public:
        parser.error("--capture is only available for the local run")
    run_smoke(args.capture, args.public)
