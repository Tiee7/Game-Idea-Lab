"""Playable 375px touch smoke for the Starcable squad tactics prototype."""
import re
import shutil
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PUBLIC_URL = "https://tiee7.github.io/Game-Idea-Lab/apps/starcable/"
PUBLIC_HOME_URL = "https://tiee7.github.io/Game-Idea-Lab/"


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def complete_campaign(page):
    def move(node):
        page.locator("#action-move").click()
        page.locator(f'[data-node="{node}"]').click()

    def scan(node):
        page.locator("#action-scan").click()
        page.locator(f'[data-node="{node}"]').click()

    def jam(node):
        page.locator("#action-jam").click()
        page.locator(f'[data-node="{node}"]').click()

    def strike(node):
        page.locator("#action-strike").click()
        page.locator(f'[data-node="{node}"]').click()

    page.locator("#start").click()
    move("a")
    jam("g")
    strike("g")
    move("b")
    jam("c")
    strike("c")
    move("c")
    scan("core")
    page.locator("#action-brace").click()
    page.locator('[data-upgrade="overdrive"]').click()
    move("h")
    scan("core")
    page.locator("#action-brace").click()
    move("core")
    jam("e")
    strike("e")
    move("e")
    scan("f")
    page.locator("#action-brace").click()
    page.locator('[data-upgrade="hull"]').click()
    move("i")
    scan("core")
    page.locator("#action-brace").click()
    move("e")
    jam("a")
    page.locator("#action-brace").click()
    move("core")
    jam("a")
    strike("a")
    assert page.locator("#board").get_attribute("data-phase") == "won"
    assert "3/3" in page.locator("#overlay-copy").inner_text()


def main():
    public = "--public" in sys.argv[1:]
    server = None
    if public:
        base = PUBLIC_URL
    else:
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
        base = f"http://127.0.0.1:{server.server_address[1]}/apps/starcable/"
        threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=shutil.which("chromium"))
            context = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
            if public:
                response = page.goto(PUBLIC_HOME_URL, wait_until="networkidle")
                assert response and response.status == 200
                page.locator('a.game[href*="starcable/"]').first.click()
                page.wait_for_url("**/apps/starcable/")
            else:
                response = page.goto(base, wait_until="networkidle")
                assert response and response.status == 200
            page.wait_for_selector("#start:visible")
            assert page.title().startswith("星缆守夜")
            assert page.locator("#world canvas").count() == 1
            assert page.locator(".node-button").count() == 10

            page.locator("#start").tap()
            page.wait_for_function("document.querySelector('#board').dataset.phase === 'play'")
            assert page.locator(".node-button.has-enemy").count() == 2

            safe_id = page.evaluate("""() => ['a','c','d','e','f'].find(id => document.querySelector('[data-node="' + id + '"]').dataset.content !== 'rift')""")
            assert safe_id
            page.locator("#action-move").tap()
            page.locator(f"[data-node='{safe_id}']").tap()
            assert page.locator(f"[data-node='{safe_id}'][data-ship='true']").count() == 1

            before_charge = int(re.search(r"\d+", page.locator("#charge-label").inner_text()).group())
            scan_id = page.evaluate("""() => {
              const node = [...document.querySelectorAll('.node-button')].find(button =>
                button.dataset.known === 'false' && Number(button.dataset.distance) <= 2);
              return node?.dataset.node;
            }""")
            assert scan_id
            page.locator("#action-scan").tap()
            page.locator(f"[data-node='{scan_id}']").tap()
            assert page.locator(f"[data-node='{scan_id}'][data-known='true']").count() == 1
            after_charge = int(re.search(r"\d+", page.locator("#charge-label").inner_text()).group())
            assert after_charge == before_charge - 1

            page.locator("#action-brace").tap()
            assert page.locator("#shield-label").inner_text() == "穹顶 01"
            assert "02" in page.locator("#wave-label").inner_text()
            assert page.locator("#actions-left").inner_text() == "3 / 3 行动"

            page.locator("#pause").tap()
            assert page.locator("#board").get_attribute("data-phase") == "paused"
            page.locator("#resume").tap()
            assert page.locator("#board").get_attribute("data-phase") == "play"
            overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
            assert not overflow, "375px page should not scroll horizontally"

            page.locator("#reset").tap()
            assert page.locator("#board").get_attribute("data-phase") == "opening"
            complete_campaign(page)
            assert not errors, errors
            browser.close()
            print("PASS starcable smoke (touch controls, pause/reset, full seeded campaign)")
    finally:
        if server:
            server.shutdown()


if __name__ == "__main__":
    main()
