"""Exercise the rotating brawler, touch layout and a full campaign in Chromium."""
import json
import shutil
import sys
from collections import deque
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = __import__("pathlib").Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "apps"))
from arcade_smoke import Project

KEYS = {"up": "ArrowUp", "down": "ArrowDown", "left": "ArrowLeft", "right": "ArrowRight"}
DELTAS = {"up": (0, -1), "down": (0, 1), "left": (-1, 0), "right": (1, 0)}


def arena(page):
    element = page.locator("#arena")
    return {
        "phase": element.get_attribute("data-phase"),
        "stage": int(element.get_attribute("data-stage")),
        "turn": int(element.get_attribute("data-turn")),
        "active": element.get_attribute("data-active"),
        "units": json.loads(element.get_attribute("data-units")),
        "worker": json.loads(element.get_attribute("data-worker")),
        "guard": json.loads(element.get_attribute("data-guard")),
        "enemies": json.loads(element.get_attribute("data-enemies")),
        "walls": json.loads(element.get_attribute("data-walls")),
        "vents": json.loads(element.get_attribute("data-vents")),
        "exit": json.loads(element.get_attribute("data-exit")),
        "rotor": int(element.get_attribute("data-rotor")),
    }


def neighbors(cell):
    for direction, (dx, dy) in DELTAS.items():
        yield direction, {"x": cell["x"] + dx, "y": cell["y"] + dy}


def route(state, member, goals, target_enemy=None):
    width = [7, 9, 9][state["stage"]]
    height = [7, 7, 9][state["stage"]]
    wall = {(p["x"], p["y"]) for p in state["walls"]}
    vents = {(p["x"], p["y"]) for p in state["vents"]}
    blocked = wall | vents
    for other in state["units"]:
        if other["id"] != member["id"]:
            blocked.add((other["x"], other["y"]))
    if not state["worker"]["rescued"]:
        blocked.add((state["worker"]["x"], state["worker"]["y"]))
    for enemy in state["enemies"]:
        if not target_enemy or enemy["id"] != target_enemy["id"]:
            blocked.add((enemy["x"], enemy["y"]))
    start = (member["x"], member["y"])
    goal_set = {(p["x"], p["y"]) for p in goals}
    if start in goal_set:
        return []
    queue = deque([(start, [])])
    seen = {start}
    while queue:
        cell, path = queue.popleft()
        for direction, nxt in neighbors({"x": cell[0], "y": cell[1]}):
            point = (nxt["x"], nxt["y"])
            if not (0 <= point[0] < width and 0 <= point[1] < height) or point in seen or point in blocked:
                continue
            next_path = path + [direction]
            if point in goal_set:
                return next_path
            seen.add(point)
            queue.append((point, next_path))
    return None


def select(page, state, member_id):
    if state["active"] != member_id:
        page.keyboard.press("Tab")
        updated = arena(page)
        assert updated["active"] == member_id
        return updated
    return state


def move_one(page, state, member, direction):
    state = select(page, state, member["id"])
    before = state["turn"]
    page.keyboard.press(KEYS[direction])
    after = arena(page)
    assert after["turn"] > before or after["phase"] == "lost", (direction, state, after)
    return after


def solve_campaign(page):
    for _ in range(250):
        state = arena(page)
        if state["phase"] == "won":
            assert state["stage"] == 2
            return
        if state["phase"] == "lost":
            raise AssertionError(f"campaign lost on stage {state['stage'] + 1}: {page.inner_text('#event')} · {state}")
        if state["phase"] == "intermission":
            page.click("#upgrade-armor")
            continue
        assert state["phase"] == "playing", state["phase"]

        targeted = [
            member for member in state["units"]
            if any((enemy.get("intent") or {}).get("type") == "unit" and
                   (enemy.get("intent") or {}).get("id") == member["id"] for enemy in state["enemies"])
        ]
        if targeted:
            member = min(targeted, key=lambda candidate: (candidate["hp"], candidate["id"] != state["active"]))
            state = select(page, state, member["id"])
            locked = [enemy for enemy in state["enemies"]
                      if (enemy.get("intent") or {}).get("type") == "unit" and
                      (enemy.get("intent") or {}).get("id") == member["id"]]
            if len(locked) >= member["hp"] and (
                (state["guard"] or {}).get("type") != "unit" or
                (state["guard"] or {}).get("id") != member["id"]
            ):
                page.keyboard.press("g")
                continue
            adjacent = []
            for enemy in state["enemies"]:
                direction = next((direction for direction, cell in neighbors(member)
                                  if cell["x"] == enemy["x"] and cell["y"] == enemy["y"]), None)
                if direction:
                    adjacent.append((enemy["polarity"] != member["id"], enemy not in locked, direction, enemy))
            if adjacent and len(locked) < member["hp"]:
                _, _, direction, enemy = min(adjacent)
                if member["facing"] != direction:
                    page.keyboard.press(KEYS[direction])
                page.keyboard.press("j")
                continue
            occupied = {(unit["x"], unit["y"]) for unit in state["units"] if unit["id"] != member["id"]}
            occupied |= {(enemy["x"], enemy["y"]) for enemy in state["enemies"]}
            if not state["worker"]["rescued"]:
                occupied.add((state["worker"]["x"], state["worker"]["y"]))
            safe = [
                (direction, cell) for direction, cell in neighbors(member)
                if 0 <= cell["x"] < [7, 9, 9][state["stage"]] and
                   0 <= cell["y"] < [7, 7, 9][state["stage"]] and
                   (cell["x"], cell["y"]) not in occupied and
                   cell not in state["walls"] and cell not in state["vents"]
            ]
            if safe:
                direction, _ = max(
                    safe,
                    key=lambda item: (sum(abs(item[1]["x"] - enemy["x"]) + abs(item[1]["y"] - enemy["y"]) for enemy in locked),
                                      item[1]["x"] + item[1]["y"]),
                )
                move_one(page, state, member, direction)
                continue

        if not state["worker"]["rescued"]:
            worker = state["worker"]
            goals = [nxt for _, nxt in neighbors(worker)]
            choices = []
            for member in state["units"]:
                path = route(state, member, goals)
                if path is not None:
                    choices.append((len(path), member, path))
            assert choices, (state["stage"], "no safe worker approach")
            _, member, path = min(choices, key=lambda item: (item[0], item[1]["id"] != state["active"]))
            state = select(page, state, member["id"])
            if not path:
                page.keyboard.press("f")
                assert arena(page)["worker"]["rescued"]
            else:
                move_one(page, state, member, path[0])
            continue

        if state["enemies"]:
            worker_threats = [enemy for enemy in state["enemies"] if enemy.get("focus") == "worker"]
            worker_cell = {"x": state["worker"]["x"], "y": state["worker"]["y"]}
            imminent = any(
                (enemy.get("intent") or {}).get("type") == "worker" or
                abs(enemy["x"] - worker_cell["x"]) + abs(enemy["y"] - worker_cell["y"]) <= 1
                for enemy in worker_threats
            )
            if state["worker"]["rescued"] and imminent and (state["guard"] or {}).get("type") != "worker":
                carrier_id = state["worker"]["carrierId"]
                state = select(page, state, carrier_id)
                page.keyboard.press("g")
                continue
            candidates = []
            for enemy in state["enemies"]:
                attack_cells = list(neighbors(enemy))
                for member in state["units"]:
                    if member["hp"] <= 0:
                        continue
                    path = route(state, member, [cell for _, cell in attack_cells], enemy)
                    if path is not None:
                        candidates.append((len(path), enemy, member, path))
            assert candidates, (state["stage"], "no reachable enemy", state)
            _, enemy, member, path = min(
                candidates,
                key=lambda item: (
                    0 if item[1].get("focus") == "worker" or (item[1].get("intent") or {}).get("type") == "worker" else 1,
                    len(item[3]),
                    item[1]["polarity"] != item[2]["id"],
                ),
            )
            state = select(page, state, member["id"])
            if path:
                move_one(page, state, member, path[0])
            else:
                direction = next(
                    direction for direction, cell in neighbors(member)
                    if cell["x"] == enemy["x"] and cell["y"] == enemy["y"]
                )
                if member["facing"] != direction:
                    page.keyboard.press(KEYS[direction])
                    state = arena(page)
                    if state["phase"] == "lost":
                        continue
                    if any(candidate["id"] == enemy["id"] for candidate in state["enemies"]):
                        assert state["turn"] == arena(page)["turn"]
                page.keyboard.press("j")
            continue

        outside = [member for member in state["units"] if not (
            member["x"] >= state["exit"]["x"] and
            state["exit"]["y"] <= member["y"] < state["exit"]["y"] + state["exit"]["height"]
        )]
        if outside:
            member = outside[0]
            goals = [
                {"x": x, "y": y}
                for x in range(state["exit"]["x"], state["exit"]["x"] + state["exit"]["width"])
                for y in range(state["exit"]["y"], state["exit"]["y"] + state["exit"]["height"])
            ]
            path = route(state, member, goals)
            assert path, (state["stage"], "no safe extraction path", member)
            move_one(page, state, member, path[0])
        else:
            raise AssertionError(f"both operators at exit but stage did not resolve: {state}")
    raise AssertionError(f"campaign exceeded action limit: {arena(page)}")


def verify(page, base):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
    page.set_default_timeout(20000)
    page.goto(base + "apps/dualforge/", wait_until="networkidle")
    page.wait_for_selector("canvas")
    page.wait_for_selector("#start:enabled")
    for width, height in ((1280, 850), (768, 900), (430, 932), (375, 812), (320, 568)):
        page.set_viewport_size({"width": width, "height": height})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width

    page.set_viewport_size({"width": 1280, "height": 900})
    page.click("#start")
    page.wait_for_function("document.querySelector('#arena').dataset.phase === 'playing'")
    turn = arena(page)["turn"]
    page.keyboard.press("Tab")
    state = arena(page)
    assert state["active"] == "white" and state["turn"] == turn
    page.keyboard.press("p")
    paused = arena(page)
    assert paused["phase"] == "paused"
    page.keyboard.press("ArrowRight")
    assert arena(page)["turn"] == paused["turn"]
    page.keyboard.press("p")
    page.keyboard.press("Tab")

    page.keyboard.press("ArrowRight")
    page.keyboard.press("ArrowRight")
    page.keyboard.press("f")
    state = arena(page)
    assert state["worker"]["rescued"] and state["worker"]["hp"] > 0
    page.keyboard.press("j")
    assert all(enemy["id"] != "runner" for enemy in arena(page)["enemies"])

    solve_campaign(page)
    assert arena(page)["phase"] == "won"
    page.keyboard.press("r")
    assert arena(page)["phase"] == "ready" and arena(page)["stage"] == 0

    page.reload()
    page.wait_for_selector("canvas")
    page.click("#start")
    assert arena(page)["phase"] == "playing"
    page.tap('[data-move="right"]')
    assert arena(page)["turn"] == 1
    assert not errors, errors
    print("PASS dualforge Phaser campaign, rescue, color combat, rotation and pause, 320–1280px touch", flush=True)


if __name__ == "__main__":
    public = "--public" in sys.argv
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            page = browser.new_page(viewport={"width": 375, "height": 812}, has_touch=True)
            if public:
                verify(page, "https://tiee7.github.io/Game-Idea-Lab/")
            else:
                with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server:
                    Thread(target=server.serve_forever, daemon=True).start()
                    verify(page, f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
                    server.shutdown()
        finally:
            browser.close()
