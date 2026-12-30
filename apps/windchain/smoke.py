"""Exercise Windchain Isles through desktop and touch browser controls."""
import shutil
import sys
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "apps"))
from smoke import Quiet


def test_page(page, root, width, height, touch=False):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(12000)
    page.set_viewport_size({"width": width, "height": height})
    page.goto(root + "apps/windchain/", wait_until="networkidle")
    page.locator("#world canvas").wait_for()
    page.evaluate("document.fonts.ready")
    assert page.locator("#arena").get_attribute("data-phase") == "ready"
    assert page.locator("#world canvas").bounding_box()["width"] > 0
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    assert page.evaluate("document.body.scrollWidth <= innerWidth"), width

    def activate(selector):
        if touch:
            page.locator(selector).tap()
        else:
            page.locator(selector).click()

    activate("#start")
    assert page.locator("#arena").get_attribute("data-phase") == "playing"
    for action in ("link", "strike", "move-up", "switch", "strike"):
        activate("[data-action='" + action + "']")
    assert len(__import__("json").loads(page.locator("#arena").get_attribute("data-links"))) == 1
    assert page.locator("#arena").get_attribute("data-turn") == "4"
    assert page.locator("#arena").get_attribute("data-phase") == "intermission"
    assert not page.locator("#draft").is_hidden()
    activate("#upgrade-chain")
    assert page.locator("#arena").get_attribute("data-stage") == "1"
    assert page.locator("#arena").get_attribute("data-phase") == "playing"
    for action in ("move-up", "move-right"):
        activate("[data-action='" + action + "']")
    phase_before = page.locator("#arena").get_attribute("data-phase")
    turn_before = page.locator("#arena").get_attribute("data-turn")
    activate("#pause")
    assert page.locator("#arena").get_attribute("data-phase") == "paused"
    page.reload(wait_until="networkidle")
    assert page.locator("#arena").get_attribute("data-phase") == "paused"
    assert page.locator("#arena").get_attribute("data-turn") == turn_before
    activate("#start")
    assert page.locator("#arena").get_attribute("data-phase") == phase_before
    if width >= 768:
        for action in ("strike", "move-down", "switch", "strike"):
            activate("[data-action='" + action + "']")
        assert page.locator("#arena").get_attribute("data-phase") == "intermission"
        activate("#upgrade-repair")
        for action in ("move-up", "move-up", "move-down", "move-up", "strike", "move-down", "strike", "strike", "strike"):
            activate("[data-action='" + action + "']")
        assert page.locator("#arena").get_attribute("data-phase") == "won"
    activate("[data-action='restart']")
    assert page.locator("#arena").get_attribute("data-phase") == "ready"
    assert page.get_attribute("#fullscreen", "aria-pressed") == "false"
    assert page.get_attribute("a.brand", "href") == "../../#games"
    assert not errors, errors


def main():
    handler = partial(Quiet, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            for width, height in ((1280, 830), (768, 1024), (430, 932), (375, 812), (320, 568)):
                context = browser.new_context(
                    viewport={"width": width, "height": height},
                    device_scale_factor=1,
                    is_mobile=width < 600,
                    has_touch=width < 600,
                )
                page = context.new_page()
                test_page(page, "http://127.0.0.1:" + str(server.server_port) + "/", width, height, width < 600)
                context.close()
            print("PASS Windchain Isles: bridge, combat, upgrade, pause, save and 320–1280px touch layout", flush=True)
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    main()
