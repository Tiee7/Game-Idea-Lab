"""Chromium checks for the playable rail tactics loop and mobile layout."""
import threading
import shutil
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PUBLIC_URL = "https://tiee7.github.io/Game-Idea-Lab/apps/blackrail/"
PUBLIC_HOME_URL = "https://tiee7.github.io/Game-Idea-Lab/"
CHAPTER_SWITCHES = [[2, 5], [2, 5, 7], [2, 5, 8], [3, 6, 8]]
CHAPTER_LENGTHS = [8, 9, 10, 10]
UPGRADES = ["boiler", "patch", "ward"]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def complete_campaign(page):
    page.locator("#launch").click()
    for _ in range(500):
        phase = page.locator("#arena").get_attribute("data-phase")
        if phase in ("won", "lost"):
            break
        state = page.evaluate("JSON.parse(localStorage.getItem('game-idea-lab.blackrail.campaign.v1'))")
        if phase == "camp":
            upgrade = UPGRADES[state["chapter"] % len(UPGRADES)]
            page.locator(f'[data-upgrade="{upgrade}"]').click()
            continue
        actor = ("vanguard", "guardian", "driver")[state["actionIndex"]]
        if actor == "vanguard":
            unit = state["crew"][actor]
            enemies = state["enemies"]
            crew = state["crew"]
            engine = state["engine"]
            landing_x = unit["x"] + 2
            can_land = (landing_x <= CHAPTER_LENGTHS[state["chapter"]]
                        and not any(enemy["lane"] == unit["lane"] and enemy["x"] == landing_x for enemy in enemies)
                        and not any(other["lane"] == unit["lane"] and other["x"] == landing_x
                                    for key, other in crew.items() if key != actor)
                        and not (engine["lane"] == unit["lane"] and engine["x"] == landing_x))
            if any(enemy["lane"] == unit["lane"] and enemy["x"] == unit["x"] + 1 for enemy in enemies) and can_land:
                page.locator('[data-action="jump"]').click()
                continue
            next_x = unit["x"] + 1
            can_step = (next_x <= CHAPTER_LENGTHS[state["chapter"]]
                        and not any(enemy["lane"] == unit["lane"] and enemy["x"] == next_x for enemy in enemies)
                        and not any(other["lane"] == unit["lane"] and other["x"] == next_x
                                    for key, other in crew.items() if key != actor)
                        and not (engine["lane"] == unit["lane"] and engine["x"] == next_x))
            if can_step:
                page.locator('[data-action="step"]').click()
                continue
            other_lane = 1 - unit["lane"]
            can_switch = (unit["x"] in CHAPTER_SWITCHES[state["chapter"]]
                          and not any(enemy["lane"] == other_lane and enemy["x"] == unit["x"] for enemy in enemies)
                          and not any(other["lane"] == other_lane and other["x"] == unit["x"]
                                      for key, other in crew.items() if key != actor)
                          and not (engine["lane"] == other_lane and engine["x"] == unit["x"]))
            if can_switch:
                page.locator('[data-dir="up"]').click()
                continue
            previous_x = unit["x"] - 1
            can_back = (previous_x >= 0
                        and not any(enemy["lane"] == unit["lane"] and enemy["x"] == previous_x for enemy in enemies)
                        and not any(other["lane"] == unit["lane"] and other["x"] == previous_x
                                    for key, other in crew.items() if key != actor)
                        and not (engine["lane"] == unit["lane"] and engine["x"] == previous_x))
            if can_back:
                page.locator('[data-dir="left"]').click()
            else:
                page.locator('[data-action="hold"]').click()
        elif actor == "guardian":
            unit = state["crew"][actor]
            distance = abs(unit["x"] - state["engine"]["x"]) + (unit["lane"] != state["engine"]["lane"])
            threatened = any(enemy["lane"] == state["engine"]["lane"]
                             and enemy["x"] <= state["engine"]["x"] + 4 for enemy in state["enemies"])
            if distance <= 2 and threatened:
                page.locator('[data-action="guard"]').click()
            elif (not state["stokeUsed"] and state["fuel"] <= 2
                  and (state["engine"]["x"] == 0
                       or state["engine"]["x"] in CHAPTER_SWITCHES[state["chapter"]])):
                page.locator('[data-action="stoke"]').click()
            else:
                page.locator('[data-action="hold"]').click()
        else:
            current = state["engine"]["lane"]
            score = lambda lane: sum(1 for enemy in state["enemies"]
                                     if enemy["lane"] == lane
                                     and state["engine"]["x"] < enemy["x"] <= state["engine"]["x"] + 3)
            lane = (1 - current if state["engine"]["x"] in CHAPTER_SWITCHES[state["chapter"]]
                    and score(1 - current) < score(current) else current)
            selector = (f'[data-lane="{lane}"]' if state["engine"]["x"] in CHAPTER_SWITCHES[state["chapter"]]
                        else '[data-action="drive"]')
            page.locator(selector).click()
    assert page.locator("#arena").get_attribute("data-phase") == "won", page.locator("#message").inner_text()
    assert "四章战役完成" in page.locator("#overlay-copy").inner_text()


def main():
    public = "--public" in sys.argv[1:]
    server = None
    if public:
        base = PUBLIC_URL
    else:
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
        base = f"http://127.0.0.1:{server.server_port}/apps/blackrail/"
        threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=shutil.which("chromium"))
            errors = []
            page = browser.new_page(viewport={"width": 1280, "height": 900})
            page.set_default_timeout(6000)
            page.on("pageerror", lambda error: errors.append(str(error)))
            if public:
                response = page.goto(PUBLIC_HOME_URL, wait_until="networkidle")
                assert response and response.status == 200
                game_link = page.locator('a.game[href*="blackrail/"]').first
                game_link.wait_for(state="visible")
                game_link.click()
                page.wait_for_url("**/apps/blackrail/")
            else:
                response = page.goto(base, wait_until="networkidle")
                assert response and response.status == 200
            page.wait_for_selector("#world canvas")
            assert page.locator("#launch").is_enabled()
            page.locator("#launch").click()
            page.wait_for_function("document.querySelector('#arena').dataset.phase === 'playing'")
            assert page.locator("#chapter-label").inner_text().startswith("01")

            # The ordered command cycle moves the vanguard, shields the core, then drives.
            page.locator('[data-action="step"]').click()
            assert "澄" in page.locator("#operator-title").inner_text()
            page.locator('[data-action="guard"]').click()
            assert "律" in page.locator("#operator-title").inner_text()
            page.locator('[data-action="drive"]').click()
            assert page.locator("#arena").get_attribute("data-engine-x") == "1"
            assert "岚" in page.locator("#operator-title").inner_text()

            # Pause freezes the next command; resume leaves the same chapter state intact.
            page.locator("#pause").click()
            assert page.locator("#arena").get_attribute("data-phase") == "paused"
            assert page.locator("#resume").is_visible()
            page.keyboard.press("KeyJ")
            assert page.locator("#arena").get_attribute("data-engine-x") == "1"
            page.locator("#resume").click()
            assert page.locator("#arena").get_attribute("data-phase") == "playing"
            assert page.locator("#arena").get_attribute("data-engine-x") == "1"

            # A real rail choice is available only at a switch and is reflected by the engine.
            page.locator('[data-action="step"]').click()
            page.locator('[data-action="guard"]').click()
            page.locator('[data-action="drive"]').click()
            assert page.locator("#arena").get_attribute("data-engine-x") == "2"
            page.locator('[data-action="jump"]').click()
            page.locator('[data-action="guard"]').click()
            assert page.locator("#lane-choice").is_visible()
            page.locator('[data-lane="1"]').click()
            assert page.locator("#arena").get_attribute("data-engine-x") == "3"
            assert page.locator("#arena").get_attribute("data-engine-lane") == "1"
            assert "黑轨" in page.locator("#message").inner_text()

            # All main touch sizes fit without page-level horizontal scrolling.
            for width, height in [(320, 568), (375, 812), (430, 932), (768, 1024), (1280, 900)]:
                page.set_viewport_size({"width": width, "height": height})
                page.wait_for_timeout(120)
                metrics = page.evaluate("({scroll:document.documentElement.scrollWidth, width:innerWidth, stage:document.querySelector('#arena').getBoundingClientRect().width})")
                assert metrics["scroll"] <= metrics["width"] + 1, (width, metrics)
                assert metrics["stage"] > 0, (width, metrics)

            assert page.locator("#pause").is_visible()
            assert page.locator(".manual summary").is_visible()
            assert not errors, errors

            # Fresh page recovers the saved campaign; the reset button clears it deliberately.
            page.reload(wait_until="networkidle")
            assert page.locator("#resume").is_visible()
            page.locator("#resume").click()
            assert page.locator("#arena").get_attribute("data-phase") == "playing"
            page.locator("#reset").click()
            assert page.locator("#arena").get_attribute("data-phase") == "opening"
            complete_campaign(page)
            assert not errors, errors
            browser.close()
    finally:
        if server:
            server.shutdown()
            server.server_close()
    mode = "public" if public else "local"
    print(f"blackrail {mode} smoke: launch, three-role cycle, switch, pause/resume, autosave, 5 viewport widths, full four-chapter campaign: pass")


if __name__ == "__main__":
    main()
