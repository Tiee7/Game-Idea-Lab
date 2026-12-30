"""375px touch, saved wire routes and full #104 campaign smoke for Ringweld."""
import argparse
import shutil
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
STORAGE_KEY = "game-idea-lab-ringweld-104"
PUBLIC_URL = "https://tiee7.github.io/Game-Idea-Lab/apps/ringweld/"
PUBLIC_HOME_URL = "https://tiee7.github.io/Game-Idea-Lab/"


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def read_run(page):
    return page.evaluate(f"() => JSON.parse(localStorage.getItem('{STORAGE_KEY}'))")


def planned_moves(pair):
    cells = pair["cells"]
    width = max(cell["x"] for cell in cells) - min(cell["x"] for cell in cells) + 1
    height = max(cell["y"] for cell in cells) - min(cell["y"] for cell in cells) + 1
    return ["right"] * width + ["down"] * height + ["left"] * width + ["up"] * max(0, height - 1)


def capture_pair(page, pair_index):
    run = read_run(page)
    pair = run["pairs"][pair_index]
    if not run["path"]:
        page.locator(f'[data-pair="{pair["id"]}"]').tap()
        if not pair["revealed"] and run["scansLeft"] > 0:
            page.locator("#scan").tap()
            run = read_run(page)
            pair = run["pairs"][pair_index]
        page.locator("#build-loop").tap()
        run = read_run(page)
        pair = run["pairs"][pair_index]
    route = planned_moves(pair)
    done = len(run["path"]) - 1
    for direction in route[done:]:
        page.locator(f"#move-{direction}").tap()
    assert page.locator("#close-loop").is_enabled(), (pair["id"], read_run(page)["path"])
    page.locator("#close-loop").tap()
    after = read_run(page)
    assert any(item["speciesId"] == pair["speciesId"] for item in after["collected"]), pair["id"]
    return after


def choose_captain(page, species_id):
    run = read_run(page)
    candidate = next(pair for pair in run["collected"] if pair["speciesId"] == species_id)
    page.locator(f'[data-captain-pair="{candidate["pairId"]}"]').tap()
    return read_run(page)


def main(public=False):
    server = None
    if public:
        base = PUBLIC_URL
    else:
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/apps/ringweld/"
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
            context = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
            page = context.new_page()
            page.set_default_timeout(10000)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
            if public:
                response = page.goto(PUBLIC_HOME_URL, wait_until="networkidle")
                assert response and response.status == 200
                card = page.locator('#cards a.game[href="apps/ringweld/"]')
                assert card.count() == 1, "ringweld must be discoverable in the public gamehall"
                card.click()
                page.wait_for_url("**/apps/ringweld/")
                page.wait_for_load_state("networkidle")
                response = True
            else:
                response = page.goto(base, wait_until="networkidle")
            assert response and (response is True or response.status == 200)
            page.wait_for_function("document.querySelector('#start').disabled === false")
            assert page.title().startswith("环铸灵境")
            assert page.locator("#arena").get_attribute("data-engine") == "three"
            assert not page.evaluate("document.documentElement.scrollWidth > innerWidth")
            assert page.locator("#pair-list .pair-card").count() == 3

            page.locator("#start").tap()
            assert read_run(page)["phase"] == "build"
            first = read_run(page)["pairs"][0]
            page.locator(f'[data-pair="{first["id"]}"]').tap()
            if not first["revealed"]:
                page.locator("#scan").tap()
                assert read_run(page)["pairs"][0]["revealed"]
                assert read_run(page)["scansLeft"] == 0
            page.locator("#build-loop").tap()
            page.locator("#move-right").tap()
            page.locator("#pause").tap()
            assert page.locator("#pause-layer").is_visible()
            page.reload(wait_until="networkidle")
            assert page.locator("#pause-layer").is_visible()
            assert len(read_run(page)["path"]) == 2
            page.locator("#resume").tap()
            assert page.locator("#pause-layer").is_hidden()
            capture_pair(page, 0)
            capture_pair(page, 2)
            assert read_run(page)["phase"] == "choose-captain"
            run = choose_captain(page, "ward-ram")
            assert run["wave"] == 2 and run["size"] == 9 and run["guardAvailable"]

            capture_pair(page, 0)
            capture_pair(page, 2)
            assert read_run(page)["phase"] == "choose-captain"
            run = choose_captain(page, "lumen-moth")
            assert run["wave"] == 3 and run["size"] == 11
            assert all(pair["revealed"] for pair in run["pairs"])

            capture_pair(page, 0)
            capture_pair(page, 2)
            run = read_run(page)
            assert run["phase"] == "won" and len(run["collected"]) == 6
            assert page.locator("#result-title").inner_text() == "灵境已安置"
            assert page.evaluate("String(getSelection()) === ''"), "touch controls must not select text"
            for width in (320, 375, 430, 768, 1280):
                page.set_viewport_size({"width": width, "height": 860})
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
            page.locator("#result-retry").tap()
            assert read_run(page)["seed"] == 105 and read_run(page)["phase"] == "ready"
            page.locator("a.brand").click()
            page.wait_for_url("**/#games")
            assert page.locator("#cards").is_visible()
            assert not errors, errors
            browser.close()
            location = "public" if public else "local"
            print(f"PASS {location} ringweld browser smoke: gamehall entry, Three.js, touch scan and wire, save/resume, captain drafts, 6 captures, three expansions, retry, five widths, return")
    finally:
        if server:
            server.shutdown()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--public", action="store_true", help="play from the published GitHub Pages gamehall")
    main(parser.parse_args().public)
