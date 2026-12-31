"""Browser smoke test for furnacewhisper desktop and 375px touch play."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import shutil
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def use_tactical_fallback(page):
    page.add_init_script("""(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        if (typeof type === 'string' && type.startsWith('webgl')) return null;
        return original.call(this, type, ...args);
      };
    })();""")


def verify_3d_pick(page, url):
    page.set_default_timeout(12000)
    page.goto(url, wait_until="domcontentloaded")
    page.locator("#start:enabled").wait_for()
    assert page.locator("#world").is_visible()
    assert page.locator("#fallback").is_hidden()
    page.locator("#start").click()
    canvas = page.locator("#world").bounding_box()
    for x, y in [(.685, .61), (.5, .75), (.315, .61), (.315, .38), (.5, .28), (.685, .38)]:
        page.mouse.click(canvas["x"] + canvas["width"] * x, canvas["y"] + canvas["height"] * y)
        if "管段 1" in page.locator("#selectionSummary").inner_text():
            return
    raise AssertionError("3D ring click did not select a pipe segment")


def open_game(page, base, public):
    if not public:
        page.goto(base, wait_until="domcontentloaded")
        return
    page.goto("https://tiee7.github.io/Game-Idea-Lab/", wait_until="domcontentloaded")
    card = page.locator('a.game[href="apps/furnacewhisper/"]')
    card.wait_for()
    card.scroll_into_view_if_needed()
    card.locator("img").evaluate("image => image.decode()")
    card.click()
    page.wait_for_url(base)


def start_pair(page, edges, crew):
    for index in edges:
        page.locator(f"[data-edge='{index}']").click()
    for worker in crew:
        page.locator(f"[data-select-worker='{worker}']").click()
    assert page.locator("#weld").is_enabled(), {
        "phase": page.locator("#status").inner_text(),
        "selection": page.locator("#selectionSummary").inner_text(),
        "edges": page.locator("#edgeGrid .is-selected").count(),
        "crew": page.locator(".crew-card.is-selected").count(),
    }


def verify_gameplay(page):
    page.locator("#start").click()
    start_pair(page, [0, 1], ["qin", "lan"])
    page.locator("#weld").click()
    assert page.locator("#ringMetric").inner_text() == "02 / 06"
    assert page.locator("#pressureMetric").inner_text() == "01 / 07"

    start_pair(page, [2, 3], ["zhou", "yan"])
    page.locator("#weld").click()
    faulty = page.locator(".edge-button.is-faulty")
    assert faulty.count() == 1
    faulty.click()
    for worker in ["qin", "lan"]:
        page.locator(f"[data-select-worker='{worker}']").click()
    page.locator("#repair").click()
    assert page.locator(".edge-button.is-faulty").count() == 0
    assert page.locator("#ringMetric").inner_text() == "04 / 06"

    worker_ids = ["qin", "lan", "zhou", "yan"]
    worker_names = {"qin": "秦砧", "lan": "岚尺", "zhou": "周辙", "yan": "严阀"}

    def finish_current_chapter(batch_index):
        while page.locator(".edge-button:not(.is-built)").count():
            free = page.locator(".edge-button:not(.is-built)")
            edges = [int(free.nth(0).get_attribute("data-edge")), int(free.nth(1).get_attribute("data-edge"))]
            pair_start = (batch_index % 2) * 2
            start_pair(page, edges, worker_ids[pair_start:pair_start + 2])
            page.locator("#weld").click()
            batch_index += 1
        if page.locator(".edge-button.is-faulty").count():
            page.locator(".edge-button.is-faulty").click()
            active = page.locator(".crew-card:not(.is-inactive) [data-select-worker]").evaluate_all(
                "buttons => buttons.map(button => button.dataset.selectWorker)"
            )
            for worker in active[:2]:
                page.locator(f"[data-select-worker='{worker}']").click()
            page.locator("#repair").click()
        assert page.locator("#status").inner_text() in ["回路闭合", "最终指认"]

    # The opening chapter already has two batches, both pairs' reports are visible.
    finish_current_chapter(2)
    for chapter in [2, 3]:
        page.locator("#nextChapter").click()
        assert page.locator("#ringMetric").inner_text().endswith(f"/ {chapter * 2 + 4:02d}")
        finish_current_chapter(0)

    assert page.locator("#candidateCount").inner_text() == "1 名候选"
    inference = page.locator("#inference").inner_text()
    suspect = next(worker for worker, name in worker_names.items() if name in inference)
    page.locator(f"[data-accuse='{suspect}']").click()
    assert page.locator("#status").inner_text() == "工厂复产"
    page.locator("#reset").click()
    assert page.locator("#status").inner_text() == "待值守"


def main():
    public = "--public" in sys.argv
    server = None
    if public:
        base = "https://tiee7.github.io/Game-Idea-Lab/apps/furnacewhisper/"
    else:
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
        base = f"http://127.0.0.1:{server.server_port}/apps/furnacewhisper/"
        Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
            errors = []

            desktop = browser.new_page(viewport={"width": 1280, "height": 900})
            desktop.set_default_timeout(8000)
            use_tactical_fallback(desktop)
            desktop.on("pageerror", lambda error: errors.append(str(error)))
            desktop.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
            open_game(desktop, base, public)
            desktop.locator("#start:enabled").wait_for()
            assert desktop.locator("#world").is_visible() or desktop.locator("#fallback").is_visible()
            verify_gameplay(desktop)
            desktop.close()

            mobile = browser.new_page(viewport={"width": 375, "height": 812}, device_scale_factor=2, is_mobile=True, has_touch=True)
            mobile.set_default_timeout(15000)
            use_tactical_fallback(mobile)
            mobile.on("pageerror", lambda error: errors.append(str(error)))
            mobile.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
            open_game(mobile, base, public)
            mobile.locator("#start:enabled").wait_for()
            assert mobile.locator(".brand[href='../../#games']").count() == 1
            mobile.tap("#start")
            for selector in ["[data-edge='0']", "[data-edge='1']", "[data-select-worker='qin']", "[data-select-worker='lan']", "#weld"]:
                print("touch", selector, flush=True)
                mobile.tap(selector)
            assert mobile.locator("#ringMetric").inner_text() == "02 / 06"
            assert mobile.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            assert mobile.evaluate("getComputedStyle(document.body).userSelect === 'none'")
            assert mobile.evaluate("getSelection().toString() === ''")
            mobile.close()

            world = browser.new_page(viewport={"width": 1280, "height": 900})
            world.on("pageerror", lambda error: errors.append(str(error)))
            world.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
            verify_3d_pick(world, base)
            assert world.locator("#selectionSummary").inner_text().startswith("管段 1")

            assert not errors, errors
            browser.close()
            scope = "public" if public else "local"
            print(f"PASS {scope} furnacewhisper three-chapter win, construction/repair, 375px touch and 3D pick")
    finally:
        if server:
            server.shutdown()


if __name__ == "__main__":
    main()
