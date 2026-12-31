"""Browser acceptance flow for the public local switchyard race."""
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


def force_fallback(page):
    page.add_init_script("""(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        if (typeof type === 'string' && type.startsWith('webgl')) return null;
        return original.call(this, type, ...args);
      };
    })();""")


def open_game(page, base, public):
    if public:
        page.goto("https://tiee7.github.io/Game-Idea-Lab/", wait_until="domcontentloaded")
        card = page.locator('a.game[href="apps/switchyardparty/"]')
        card.wait_for()
        card.scroll_into_view_if_needed()
        card.locator("img").evaluate("image => image.decode()")
        card.click()
        page.wait_for_url(base)
    else:
        page.goto(base, wait_until="domcontentloaded")


def open_team(page):
    button = page.locator("#coverButton")
    if button.is_visible():
        button.click()


def act_grid(page, x, y, expected_team):
    page.locator(f"#cellControls [data-cell='{x},{y}']").click()
    page.locator("#coverLayer:not([hidden])").wait_for()
    assert page.locator("#teamBadge").inner_text() == expected_team


def project_cells(page, cells):
    return page.evaluate("""async cells => {
      const T = await import('../vendor/three.module.min.js');
      const canvas = document.querySelector('#world');
      const rect = canvas.getBoundingClientRect();
      const camera = new T.PerspectiveCamera(39, rect.width / rect.height, .1, 80);
      camera.position.set(5.6, 7.2, 8.9);
      camera.lookAt(0, .1, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      return cells.map(([x, y]) => {
        const point = new T.Vector3((x - 2) * 1.38, .1, (y - 2) * 1.38).project(camera);
        return { x: rect.left + (point.x + 1) * rect.width / 2, y: rect.top + (1 - point.y) * rect.height / 2 };
      });
    }""", cells)


def run_campaign(page):
    page.locator("#coverButton").click()
    page.locator("#revealOrder").click()
    assert page.locator("#orderText").inner_text() == "北侧收货符门"
    page.locator("[data-mode='belt']").click()
    act_grid(page, 0, 1, "青队")

    # The opponent declines the first three actions; copper gets the clean short route.
    for x, y in [(None, None), (2, 2), (None, None), (2, 1), (None, None), (1, 1), (None, None), (0, 1)]:
        open_team(page)
        team = page.locator("#teamBadge").inner_text()
        if x is None:
            page.locator("#pass").click()
            page.locator("#coverLayer:not([hidden])").wait_for()
        else:
            assert team == "铜队"
            act_grid(page, x, y, "青队")

    assert page.locator("#copperMetric").inner_text() == "01"
    assert "交付成功" in page.locator("#message").inner_text()

    # Finish all remaining shifts with legal pass actions and verify three-wave winner.
    guard = 0
    while page.locator("#status").inner_text() != "铜队胜出" and guard < 80:
        guard += 1
        open_team(page)
        if page.locator("#status").inner_text() != "铜队胜出":
            page.locator("#pass").click()
    assert page.locator("#status").inner_text() == "铜队胜出"
    page.locator("#coverButton").click()
    assert page.locator("#status").inner_text() == "待开场"


def main():
    public = "--public" in sys.argv
    server = None
    if public:
        base = "https://tiee7.github.io/Game-Idea-Lab/apps/switchyardparty/"
    else:
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
        base = f"http://127.0.0.1:{server.server_port}/apps/switchyardparty/"
        Thread(target=server.serve_forever, daemon=True).start()

    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
            errors = []
            desktop = browser.new_page(viewport={"width": 1365, "height": 960})
            desktop.set_default_timeout(10000)
            force_fallback(desktop)
            desktop.on("pageerror", lambda error: errors.append(str(error)))
            desktop.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
            open_game(desktop, base, public)
            desktop.locator("#coverButton").wait_for()
            assert desktop.locator("#fallbackBoard").is_visible()
            run_campaign(desktop)
            desktop.close()

            mobile = browser.new_page(viewport={"width": 375, "height": 812}, device_scale_factor=2, is_mobile=True, has_touch=True)
            mobile.set_default_timeout(10000)
            force_fallback(mobile)
            mobile.on("pageerror", lambda error: errors.append(str(error)))
            mobile.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
            open_game(mobile, base, public)
            mobile.locator("#coverButton").click()
            mobile.tap("[data-mode='belt']")
            mobile.tap("#cellControls [data-cell='0,1']")
            mobile.locator("#coverLayer:not([hidden])").wait_for()
            assert mobile.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            assert mobile.evaluate("getComputedStyle(document.body).userSelect === 'none'")
            assert mobile.evaluate("getSelection().toString() === ''")
            assert not errors, errors
            mobile.close()

            world = browser.new_page(viewport={"width": 1280, "height": 860})
            world.set_default_timeout(15000)
            world.on("pageerror", lambda error: errors.append(str(error)))
            world.goto(base, wait_until="domcontentloaded")
            world.locator("#world").wait_for()
            world.locator("#coverButton").click()
            assert world.locator("#world").is_visible()
            assert world.locator("#fallbackBoard").is_hidden()
            world.locator("[data-mode='belt']").click()
            source, target = project_cells(world, [[0, 2], [0, 1]])
            world.mouse.move(source["x"], source["y"])
            world.mouse.down()
            world.mouse.move(target["x"], target["y"], steps=8)
            world.mouse.up()
            assert "接入一段输送带" in world.locator("#message").inner_text()
            assert world.locator("#teamBadge").inner_text() == "青队"
            world.locator("#coverButton").click()
            world.locator("[data-mode='drive']").click()
            center = project_cells(world, [[2, 2]])[0]
            world.mouse.click(center["x"], center["y"])
            assert world.locator("#coverTitle").inner_text() == "铜队接班"
            assert not errors, errors
            browser.close()
            scope = "public" if public else "local"
            print(f"PASS {scope} switchyard three-wave campaign, live delivery, 375px touch and WebGL scene")
    finally:
        if server:
            server.shutdown()


if __name__ == "__main__":
    main()
