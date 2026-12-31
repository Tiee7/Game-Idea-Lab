"""Playwright check for the Phaser harbor board and its 375px touch layout."""
import threading
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def campaign(page):
    page.locator("#reset").click()
    page.wait_for_selector("#start:enabled")
    page.locator("#start").click()
    steps = 0

    def run_state():
        return page.evaluate("JSON.parse(localStorage.getItem('game-idea-lab-tidal-harbor-111')).run")

    while steps < 60:
        run = run_state()
        if run["phase"] == "won":
            break
        assert run["phase"] != "lost", run["message"]
        if run["phase"] == "break":
            page.locator(".upgrade-card").filter(has_text="加派工票").click()
            page.locator("#next").click()
        elif run["haul"] >= run["goal"]:
            if run["dock"] == run["exit"]:
                page.locator("#evacuate").click()
            else:
                page.locator(f'[data-node="{run["exit"]}"]').click()
                page.locator("#dispatch").click()
        elif run["nodes"][run["rivalIndex"]]["kind"] == "stolen":
            page.locator(f'[data-node="{run["rivalIndex"]}"]').click()
            page.locator("#challenge").click()
        else:
            choices = []
            for node in run["nodes"]:
                if node["kind"] == "cargo" and node["index"] != run["rivalIndex"]:
                    clockwise = (node["index"] - run["dock"] + run["size"]) % run["size"]
                    counterclockwise = (run["dock"] - node["index"] + run["size"]) % run["size"]
                    choices.append((min(clockwise, counterclockwise), node["index"]))
            assert choices, (run["wave"], run["message"])
            _, target = min(choices)
            page.locator(f'[data-node="{target}"]').click()
            page.locator("#dispatch").click()
        steps += 1
    run = run_state()
    assert run["phase"] == "won" and run["wave"] == 3 and run["secured"] == 9, run
    assert run["hull"] > 0
    print(f"PASS full three-wave campaign ({steps} orders, {run['secured']} salvage)")


def check(browser, root):
    for width in (375, 1280):
        context = browser.new_context(viewport={"width": width, "height": 900}, has_touch=width == 375)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
        page.goto(root + "apps/tidal-harbor/", wait_until="networkidle")
        page.wait_for_selector("#start:enabled")
        page.locator("#start").click()
        page.locator('[data-node="1"]').click()
        page.locator("#scan").click()
        assert "未扫描节点" not in page.locator('[data-node="1"]').get_attribute("aria-label")
        before = page.locator("#dock-label").inner_text()
        if page.locator("#dispatch").is_enabled():
            page.locator("#dispatch").click()
            assert page.locator("#dock-label").inner_text() != before
        page.locator("#pause").click()
        page.locator("#resume").click()
        assert page.locator("#board").get_attribute("data-engine") == "phaser"
        assert page.locator("canvas").count() == 1
        assert page.locator("#storm-label").inner_text().startswith("下次风暴：")
        page.reload(wait_until="networkidle")
        page.wait_for_selector("#resume:visible")
        page.locator("#resume").click()
        assert page.locator("#board").get_attribute("data-phase") == "play"
        if width == 375:
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        else:
            campaign(page)
        assert not errors, errors
        context.close()


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        if "--public" in sys.argv:
            check(browser, "https://tiee7.github.io/Game-Idea-Lab/")
        else:
            server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
            port = server.server_port
            threading.Thread(target=server.serve_forever, daemon=True).start()
            try:
                check(browser, f"http://127.0.0.1:{port}/")
            finally:
                server.shutdown()
        browser.close()
        print("PASS tidal-harbor (375px touch + 1280px desktop)")


if __name__ == "__main__":
    main()
