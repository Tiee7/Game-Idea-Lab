"""Exercise the local Furnace Ward prototype at desktop and touch sizes."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def align_with_boss(page):
    for _ in range(8):
        pos = page.evaluate("""() => {
          const d = document.querySelector('#stage').dataset;
          return {playerLane:+d.playerLane,playerSector:+d.playerSector,bossLane:+d.bossLane,bossSector:+d.bossSector,
            hazardMode:d.hazardMode,hazardLane:Number(d.hazardLane),hazardSector:Number(d.hazardSector)};
        }""")
        hazard = pos["hazardMode"] in ("warning", "active")
        on_hazard = hazard and pos["playerLane"] == pos["hazardLane"] and pos["playerSector"] == pos["hazardSector"]
        lane_gap = pos["playerLane"] - pos["bossLane"]
        if on_hazard:
            page.keyboard.press("ArrowLeft")
            continue
        if abs(lane_gap) > 1:
            next_lane = pos["playerLane"] - 1 if lane_gap > 1 else pos["playerLane"] + 1
            if hazard and next_lane == pos["hazardLane"] and pos["playerSector"] == pos["hazardSector"]:
                page.keyboard.press("ArrowLeft")
            else:
                page.keyboard.press("ArrowUp" if lane_gap > 1 else "ArrowDown")
            continue
        distance = (pos["bossSector"] - pos["playerSector"]) % 8
        if distance in (0, 1, 7):
            return
        move = 1 if distance <= 4 else -1
        next_sector = (pos["playerSector"] + move) % 8
        if hazard and pos["playerLane"] == pos["hazardLane"] and next_sector == pos["hazardSector"]:
            move *= -1
        page.keyboard.press("ArrowRight" if move > 0 else "ArrowLeft")


def verify(base, capture=False):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        errors = []
        context = browser.new_context(viewport={"width": 1280, "height": 900}, has_touch=True)
        page = context.new_page()
        page.set_default_timeout(15000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
        page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
        page.goto(base + "apps/furnace-ward/", wait_until="networkidle")
        page.wait_for_selector("#stage canvas")
        page.wait_for_function("document.querySelector('#stage').dataset.engine !== 'loading'")
        assert page.title().startswith("炉脉巡者")
        assert page.locator("#stage").get_attribute("data-engine") in ("three", "flat")
        page.locator("#primary").click()
        assert page.locator("#stage").get_attribute("data-phase") == "play"
        if capture:
            (ROOT / "apps" / "shots").mkdir(exist_ok=True)
            page.locator(".stage").screenshot(path=str(ROOT / "apps/shots/furnace-ward-1.png"), animations="disabled")
        page.keyboard.press("ArrowRight")
        assert page.locator("#stage").get_attribute("data-player-sector") == "1"
        page.locator("#strike").click()
        page.locator("#pause").click()
        assert page.locator("#stage").get_attribute("data-phase") == "paused"
        page.reload(wait_until="networkidle")
        page.wait_for_function("document.querySelector('#overlay').hidden === false")
        page.locator("#primary").click()
        assert page.locator("#stage").get_attribute("data-phase") == "play"
        page.locator("#reset").click()
        assert "清空三圈进度" in page.inner_text("#modal-title")
        page.locator("#cancel-reset").click()
        assert page.locator("#stage").get_attribute("data-phase") == "play"
        page.locator("#reset").click()
        page.locator("#primary").click()
        assert page.locator("#stage").get_attribute("data-phase") == "ready"
        page.locator("#primary").click()
        assert page.locator("#stage").get_attribute("data-phase") == "play"
        page.locator("[data-mode=forge]").click()
        page.locator("#socket-picker").select_option("0")
        page.locator("[data-mode=ward]").click()
        page.locator("#socket-picker").select_option("8")
        page.keyboard.press("ArrowRight")
        page.locator("[data-mode=link]").click()
        page.locator("#socket-picker").select_option("0")
        page.locator("#socket-picker").select_option("8")
        placed = page.evaluate("({phase:document.querySelector('#stage').dataset.phase, devices:document.querySelector('#stage').dataset.deviceCount, powered:document.querySelector('#stage').dataset.poweredForges, energy:document.querySelector('#energy-value').textContent, picker:document.querySelector('#socket-picker').value, message:document.querySelector('#message').textContent})")
        assert placed["devices"] == "2", placed
        assert placed["powered"] == "1", placed
        assert page.locator("#stage").get_attribute("data-powered-wards") == "1"
        assert page.locator("#stage").get_attribute("data-link-count") == "1"
        page.wait_for_function("document.querySelector('#stage').dataset.hazardMode === 'warning'")
        if capture:
            page.locator(".stage").screenshot(path=str(ROOT / "apps/shots/furnace-ward-2.png"), animations="disabled")

        for width in (320, 375, 430, 768, 1280):
            page.set_viewport_size({"width": width, "height": 840})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"horizontal overflow at {width}px"
            if width <= 430:
                for selector in ("#pause", "#reset", "#strike", "#parry", "#dodge", "[data-mode=forge]", "[data-mode=ward]", "[data-mode=link]", "#socket-picker", "[data-move=left]", "[data-move=right]"):
                    box = page.locator(selector).bounding_box()
                    assert box and box["width"] >= 44 and box["height"] >= 44, (width, selector, box)
        page.set_viewport_size({"width": 1280, "height": 900})
        assert page.evaluate("getComputedStyle(document.querySelector('.manual-copy')).userSelect") == "text"
        assert page.evaluate("getComputedStyle(document.querySelector('.stage')).touchAction") == "none"
        page.locator("#reset").click()
        page.locator("#primary").click()
        page.locator("#primary").click()
        for wave, (direction, steps, upgrade) in enumerate((
            ("ArrowRight", 4, "repair"),
            ("ArrowLeft", 3, "forge"),
            ("ArrowLeft", 3, None),
        )):
            for _ in range(steps):
                page.keyboard.press(direction)
            if wave == 2:
                page.keyboard.press("ArrowDown")
            page.wait_for_function("document.querySelector('#stage').dataset.bossMode === 'tell'")
            for _ in range(8):
                if page.locator("#stage").get_attribute("data-phase") != "play":
                    break
                align_with_boss(page)
                if page.locator("#stage").get_attribute("data-phase") != "play":
                    break
                page.wait_for_function("!document.querySelector('#strike').disabled || document.querySelector('#stage').dataset.phase !== 'play'")
                if page.locator("#stage").get_attribute("data-phase") != "play":
                    break
                page.evaluate("document.querySelector('#strike').click()")
                if page.locator("#stage").get_attribute("data-phase") != "play":
                    break
                page.wait_for_timeout(420)
            if upgrade:
                assert page.locator("#stage").get_attribute("data-phase") == "between"
                page.locator(f"[data-upgrade={upgrade}]").click()
            else:
                final = page.evaluate("({phase:document.querySelector('#stage').dataset.phase,bossHp:document.querySelector('#stage').dataset.bossHp,playerLane:document.querySelector('#stage').dataset.playerLane,playerSector:document.querySelector('#stage').dataset.playerSector,hazard:document.querySelector('#stage').dataset.hazardMode,message:document.querySelector('#message').textContent})")
                assert final["phase"] == "won", final
        assert not errors, errors
        print("PASS furnace-ward: Three.js or planar fallback, move, strike, pause, reload and restart cancel", flush=True)
        print("PASS furnace-ward: 320 / 375 / 430 / 768 / 1280px, mobile targets and selectable rules", flush=True)
        print("PASS furnace-ward: real-time three-boss campaign and upgrade choices", flush=True)
        if capture:
            print("PASS furnace-ward: captured two distinct gameplay states", flush=True)
        context.close()
        browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--capture", action="store_true", help="save two real gameplay states")
    parser.add_argument("--public", action="store_true", help="exercise the deployed GitHub Pages entry")
    args = parser.parse_args()
    if args.public:
        verify("https://tiee7.github.io/Game-Idea-Lab/", capture=args.capture)
    else:
        with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT))) as server:
            threading.Thread(target=server.serve_forever, daemon=True).start()
            verify(f"http://127.0.0.1:{server.server_port}/", capture=args.capture)


if __name__ == "__main__":
    main()
