"""Exercise Three.js, the two-command combat loop, and portrait touch layouts."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import shutil
import sys
import re

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "apps"))
from arcade_smoke import Project


ARENAS = [
    ({(3, 0), (3, 2)}, {(4, 0)}),
    ({(2, 1), (5, 0)}, {(3, 2)}),
    ({(2, 0), (4, 2)}, {(3, 0)}),
    ({(3, 1), (5, 2)}, {(4, 0)}),
    ({(2, 1), (5, 0)}, {(3, 2)}),
]
LANE_NAME = {"北线": 0, "中线": 1, "南线": 2}


def position(page):
    match = re.search(r"第 (\d+) 格 / (北线|中线|南线)", page.inner_text("#position"))
    assert match, page.inner_text("#position")
    return int(match.group(1)) - 1, LANE_NAME[match.group(2)]


def route_to_striking_distance(duel, start):
    walls, hazards = ARENAS[duel]
    queue = [start]
    previous = {start: None}
    while queue:
        x, lane = queue.pop(0)
        if (x, lane) == (4, 1):
            break
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            cell = (x + dx, lane + dy)
            if not (0 <= cell[0] < 7 and 0 <= cell[1] < 3) or cell in previous or cell in walls or cell in hazards or cell == (5, 1):
                continue
            previous[cell] = (x, lane)
            queue.append(cell)
    if (4, 1) not in previous:
        return None
    path, cursor = [], (4, 1)
    while previous[cursor] is not None:
        path.insert(0, cursor)
        cursor = previous[cursor]
    return path


def set_brake(page, enabled):
    current = page.inner_text("#brake") == "刹车：合"
    if current != enabled:
        assert not page.is_disabled("#brake"), (page.inner_text("#status"), page.inner_text("#stageCount"), page.inner_text("#position"), page.inner_text("#intent"), page.inner_text("#event"))
        page.tap("#brake")


def full_campaign(page):
    page.tap("#start")
    links = set()
    for _ in range(100):
        status = page.inner_text("#status")
        if status == "风楔守成":
            break
        if status == "路线选择":
            page.tap("#safeRoute")
            page.tap("#forgeBattery")
            page.tap("#continue")
            continue
        if status == "封闭三条入口":
            page.tap("#hold")
            missing = next((lane for lane in range(3) if lane not in links), None)
            assert missing is not None, "coverage display and recorded barriers disagree"
            page.select_option("#fromAnchor", "0")
            page.select_option("#toAnchor", str(missing))
            page.tap("#weave")
            links.add(missing)
            continue
        assert status == "交锋中", status
        duel = int(page.inner_text("#stageCount").split("/")[0]) - 1
        before_hp = int(page.inner_text("#enemyHp").split("/")[0])
        x, lane = position(page)
        if (x, lane) == (4, 1):
            page.tap("#jab")
        else:
            path = route_to_striking_distance(duel, (x, lane))
            assert path, (duel, (x, lane))
            nx, next_lane = path[0]
            dx, dy = nx - x, next_lane - lane
            set_brake(page, dy != 0)
            direction = {(-1, 0): "[data-action='left']", (1, 0): "[data-action='right']", (0, -1): "[data-action='up']", (0, 1): "[data-action='down']"}[(dx, dy)]
            assert not page.is_disabled(direction), (page.inner_text("#stageCount"), page.inner_text("#position"), page.inner_text("#intent"), page.inner_text("#event"))
            page.tap(direction)
        hit = int(page.inner_text("#enemyHp").split("/")[0]) < before_hp
        status = page.inner_text("#status")
        if status != "交锋中":
            continue
        intent = page.inner_text("#intent")
        lane_name = next(name for name in LANE_NAME if name in intent)
        target_lane = LANE_NAME[lane_name]
        kind = "core" if intent.startswith("坠星冲门") else "jab" if intent.startswith("逐风突刺") else "storm"
        _, pilot_lane = position(page)
        danger = not hit and (kind == "core" or (kind == "jab" and pilot_lane == target_lane) or (kind == "storm" and abs(pilot_lane - target_lane) <= 1))
        charge = int(page.inner_text("#charge").split("/")[0])
        target = target_lane if kind == "core" and target_lane not in links else next((n for n in range(3) if n not in links), None)
        if danger and not page.is_disabled("#guard"):
            page.tap("#guard")
        elif charge > 0 and target is not None:
            page.select_option("#fromAnchor", "0")
            page.select_option("#toAnchor", str(target))
            page.tap("#weave")
            links.add(target)
        else:
            page.tap("#observe")
        if not hit and kind == "core" and target_lane in links:
            links.remove(target_lane)
    else:
        raise AssertionError(f"campaign did not finish: {page.inner_text('#status')}")
    assert page.inner_text("#status") == "风楔守成"
    assert page.inner_text("#stageCount") == "5 / 5"
    assert page.inner_text("#coverage") == "3 / 3"
    assert page.inner_text("#coreHp") != "0 / 3"
    page.tap("#reset")
    assert page.inner_text("#status") == "待启动"


def verify(page, base, flat=False):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
    page.set_default_timeout(20000)
    page.goto(base + "apps/kite-brawl/")
    page.wait_for_selector("#start:enabled")
    if flat:
        page.wait_for_selector("#fallback:visible")
        engine = "2D compatibility view"
    else:
        page.wait_for_function("document.querySelector('#world')?.dataset.renderer?.startsWith('three')")
        engine = page.locator("#world").get_attribute("data-renderer")

    for width, height in ((1280, 850), (768, 900), (430, 932), (375, 812), (320, 568)):
        page.set_viewport_size({"width": width, "height": height})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        assert page.locator(".brand").is_visible(), width
        for selector in ("#start", "#pause", "#reset", "[data-action='left']", "#jab", "#lance", "#guard", "#observe", "#weave"):
            bounds = page.locator(selector).bounding_box()
            assert bounds and bounds["height"] >= 40, (width, selector, bounds)
    page.set_viewport_size({"width": 375, "height": 812})
    page.tap("#start")
    assert page.inner_text("#status") == "交锋中"
    page.tap("[data-action='right']")
    assert "第 5 格" in page.inner_text("#position")
    page.tap("#guard")
    assert "逐风突刺" in page.inner_text("#event")
    page.tap("#jab")
    assert page.inner_text("#enemyHp") == "2 / 3"
    assert "被打断" in page.inner_text("#event")
    page.tap("#guard")
    assert page.inner_text("#coreHp") == "3 / 3"
    page.tap("#jab")
    assert page.inner_text("#enemyHp") == "1 / 3"
    page.tap("#weave")
    assert page.inner_text("#status") == "交锋中"
    page.tap("#jab")
    assert page.inner_text("#enemyHp") == "0 / 3"
    page.select_option("#fromAnchor", "0")
    page.select_option("#toAnchor", "1")
    page.tap("#weave")
    assert page.is_visible("#intermission")
    page.tap("#safeRoute")
    page.tap("#forgeBattery")
    assert page.inner_text("#charge") == "2 / 4"
    page.tap("#continue")
    assert page.inner_text("#stageCount") == "2 / 5"
    assert page.inner_text("#charge") == "3 / 4"

    announced = page.inner_text("#intent")
    page.tap("#pause")
    assert page.inner_text("#status") == "已暂停"
    page.keyboard.press("ArrowRight")
    assert page.inner_text("#intent") == announced
    page.tap("#start")
    assert page.inner_text("#status") == "交锋中"
    page.tap("#reset")
    assert page.inner_text("#status") == "待启动"
    assert page.locator("#startLayer").is_visible()
    assert page.evaluate("document.getSelection().toString() === ''")
    assert page.locator(".stage").evaluate("el => getComputedStyle(el).userSelect === 'none'")
    page.tap("#start")
    page.tap("#observe")
    page.tap("[data-action='right']")
    assert page.inner_text("#coreHp") == "3 / 3"
    page.tap("#reset")
    if flat:
        full_campaign(page)
    assert not errors, errors
    print(f"PASS kite-brawl smoke ({engine}, 320–1280px, duel, barriers, route, forge, pause, reset, mobile touch)", flush=True)


if __name__ == "__main__":
    flat = "--flat" in sys.argv
    public = "--public" in sys.argv
    if public and flat:
        raise SystemExit("--public uses the deployed Three.js view; omit --flat")
    args = ["--disable-webgl"] if flat else ["--enable-webgl", "--use-gl=swiftshader"]
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"), args=args)
        try:
            page = browser.new_page(viewport={"width": 375, "height": 812}, has_touch=True)
            if public:
                verify(page, "https://tiee7.github.io/Game-Idea-Lab/", False)
            else:
                with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server:
                    Thread(target=server.serve_forever, daemon=True).start()
                    verify(page, f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/", flat)
                    server.shutdown()
        finally:
            browser.close()
