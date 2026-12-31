"""Drive a deterministic, full 12-wave Paper Moon route through the browser UI."""
import argparse
import re
import shutil
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PUBLIC_URL = "https://tiee7.github.io/Game-Idea-Lab/apps/paper-moon/"
SAVE_KEY = "game-idea-lab.paper-moon.v1"
DELTAS = {"N": (0, -1), "E": (1, 0), "S": (0, 1), "W": (-1, 0)}


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def state(page):
    saved = page.evaluate(f"JSON.parse(localStorage.getItem('{SAVE_KEY}'))")
    if saved is not None:
        return saved
    if page.locator("#overlay-title").count() and page.locator("#overlay-title").inner_text() == "月背灯城重新点亮":
        copy = page.locator("#overlay-copy").inner_text()
        match = re.search(r"灯城还剩 (\d+)/(\d+) 耐久，共选过 (\d+) 次改装", copy)
        if match:
            integrity, max_integrity, upgrade_count = map(int, match.groups())
            return {"phase": "won", "integrity": integrity, "maxIntegrity": max_integrity,
                    "upgrades": ["spark"] * upgrade_count}
    return None


def active(run, a, b):
    size = run["size"]
    if not (0 <= a[0] < size and 0 <= a[1] < size and 0 <= b[0] < size and 0 <= b[1] < size):
        return False
    if abs(a[0] - b[0]) + abs(a[1] - b[1]) != 1:
        return False
    nodes = run["nodes"]
    return nodes[a[1] * size + a[0]] == nodes[b[1] * size + b[0]]


def paths_from(run, origin):
    paths = {origin: []}
    queue = [origin]
    for point in queue:
        for dx, dy in DELTAS.values():
            next_point = (point[0] + dx, point[1] + dy)
            if next_point in paths or not active(run, point, next_point):
                continue
            paths[next_point] = paths[point] + [next_point]
            queue.append(next_point)
    return paths


def shot_path(run):
    """Return path to a firing square plus cardinal direction to first target."""
    paths = paths_from(run, tuple(run["pilot"].values()))
    enemies = {(enemy["x"], enemy["y"]) for enemy in run["enemies"]}
    size = run["size"]
    best = None
    for origin, path in paths.items():
        for direction, (dx, dy) in DELTAS.items():
            previous = origin
            current = (origin[0] + dx, origin[1] + dy)
            while 0 <= current[0] < size and 0 <= current[1] < size and active(run, previous, current):
                if current in enemies:
                    candidate = (len(path), path, direction)
                    if best is None or candidate[0] < best[0]:
                        best = candidate
                    break
                previous = current
                current = (current[0] + dx, current[1] + dy)
    return None if best is None else (best[1], best[2])


def click_node(page, size, x, y):
    tile = 600 // (size - 1)
    offset = (760 - tile * (size - 1)) / 2
    box = page.locator("#arena canvas").bounding_box()
    page.mouse.click(box["x"] + box["width"] * (offset + x * tile) / 760,
                     box["y"] + box["height"] * (offset + y * tile) / 760)


def move_one(page, current, target):
    dx = target[0] - current[0]
    dy = target[1] - current[1]
    direction = next(name for name, delta in DELTAS.items() if delta == (dx, dy))
    page.locator("[data-mode='drive']").click()
    button = page.locator(f"[data-aim='{direction}']")
    if not button.is_enabled():
        raise AssertionError(f"planned edge became blocked: {current} -> {target}")
    button.click()


def collect_wells(page):
    run = state(page)
    for well in run["wells"]:
        target = (well["x"], well["y"])
        run = state(page)
        if any((point["x"], point["y"]) == target for point in run["wellsCollected"]):
            continue
        route = paths_from(run, tuple(run["pilot"].values())).get(target)
        if route is None:
            raise AssertionError(f"moon well is disconnected: {target}")
        for step in route:
            run = state(page)
            move_one(page, tuple(run["pilot"].values()), step)
        run = state(page)
        if target not in {(point["x"], point["y"]) for point in run["wellsCollected"]}:
            raise AssertionError(f"moon well was not collected: {target}")


def clear_current_wave(page):
    run = state(page)
    if not run["insightUsed"]:
        page.locator("#insight").click()

    run = state(page)
    count = min(4, 1 + run["wave"] + run["chapter"] // 2)
    center = run["size"] // 2
    perturbations = [(-1, 0), (0, -1), (1, 0), (0, 1)]
    if run["seals"] < count:
        collect_wells(page)
        run = state(page)
    if run["seals"] < count:
        raise AssertionError(f"not enough seals to restore network: {run['seals']} < {count}")
    page.locator("[data-mode='toggle']").click()
    for dx, dy in perturbations[:count]:
        run = state(page)
        click_node(page, run["size"], center + dx, center + dy)
    run = state(page)
    if run["phase"] != "playing" or run["nodes"][center * run["size"] + center] != 1:
        raise AssertionError(f"failed to restore protective loop: {run['phase']}")
    ring = [(center + dx, center + dy) for dx, dy in
            [(-1, -1), (0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0)]]
    if any(run["nodes"][y * run["size"] + x] != 0 for x, y in ring):
        raise AssertionError("protective ring has an open phase")

    collect_wells(page)
    actions = 0
    while True:
        run = state(page)
        if run["phase"] != "playing":
            break
        if not run["enemies"]:
            raise AssertionError(f"wave ended without advancing: {run['phase']}")
        plan = shot_path(run)
        if plan is None:
            raise AssertionError(f"no legal line to visible enemy: {run['enemies']}")
        route, direction = plan
        if route:
            move_one(page, tuple(run["pilot"].values()), route[0])
        else:
            page.locator("[data-mode='fire']").click()
            shot = page.locator(f"[data-aim='{direction}']")
            if not shot.is_enabled():
                raise AssertionError(f"planned shot became invalid: {direction}")
            shot.click()
        actions += 1
        if actions > 500:
            raise AssertionError("wave exceeded 500 browser commands")
    if run["phase"] not in {"camp", "upgrade", "won"}:
        raise AssertionError(f"unexpected wave result: {run['phase']}")
    return actions, run


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--public", action="store_true")
    args = parser.parse_args()
    server = None
    if args.public:
        url = PUBLIC_URL
    else:
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/apps/paper-moon/"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=shutil.which("chromium"))
            page = browser.new_page(viewport={"width": 1280, "height": 960})
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(url, wait_until="networkidle")
            page.wait_for_selector("#launch:enabled")
            page.locator("#launch").click()
            for chapter in range(4):
                for wave in range(3):
                    run = state(page)
                    assert (run["chapter"], run["wave"]) == (chapter, wave), (run["chapter"], run["wave"])
                    count, run = clear_current_wave(page)
                    print(f"wave {chapter + 1}.{wave + 1} cleared ({count} targeting steps)", flush=True)
                    if run["phase"] == "won":
                        assert (chapter, wave) == (3, 2)
                        break
                    if run["phase"] == "upgrade":
                        page.locator("[data-upgrade='spark']").click()
                    else:
                        page.locator("#continue").click()
            final = state(page)
            assert final["phase"] == "won", (final["phase"], final["message"])
            assert len(final["upgrades"]) == 3 and final["integrity"] > 0, final
            assert not errors, errors
            print(f"PASS paper-moon full browser campaign: 12/12 waves, "
                  f"integrity {final['integrity']}/{final['maxIntegrity']}, upgrades {final['upgrades']}")
            browser.close()
    finally:
        if server:
            server.shutdown()


if __name__ == "__main__":
    main()
