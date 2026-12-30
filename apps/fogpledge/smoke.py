"""Verify Three.js play, mobile controls, campaign flow and WebGL fallback."""
import argparse
import shutil
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def choose_party(page):
    page.locator("#hero-select .hero-card").nth(0).click()
    page.locator("#hero-select .hero-card").nth(1).click()
    assert page.inner_text("#party-count") == "02 / 02"


def run(browser, base):
    base = base.rstrip("/")
    errors = []
    context = browser.new_context(viewport={"width": 1280, "height": 900})
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
    page.goto(f"{base}/apps/fogpledge/", wait_until="networkidle")
    assert page.title().startswith("雾砦誓约")
    assert page.locator("#stage").get_attribute("data-engine") == "three"
    assert page.locator("#hero-select .hero-card").count() == 5
    choose_party(page)
    page.click("#deploy")
    assert page.locator("#stage").get_attribute("data-phase") == "live"
    assert page.locator("#overlay").is_hidden()
    page.keyboard.press("ArrowDown")
    page.keyboard.press("Space")
    page.wait_for_timeout(1200)
    assert int(page.inner_text("#enemy-count").split(" / ")[0]) >= 0
    page.keyboard.press("p")
    assert page.is_visible("#overlay")
    core = page.inner_text("#core")
    page.wait_for_timeout(350)
    assert page.inner_text("#core") == core
    page.keyboard.press("p")
    assert page.locator("#overlay").is_hidden()
    page.click("#reset")
    assert page.locator("#stage").get_attribute("data-phase") == "draft"
    assert page.inner_text("#party-count") == "00 / 02"
    for width in (1280, 768, 430, 375, 320):
        page.set_viewport_size({"width": width, "height": 850})
        page.wait_for_timeout(60)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.locator('a[href="../../#games"]').click()
    page.wait_for_url("**/#games")
    page.wait_for_selector('#cards a.game[href="apps/fogpledge/"]')
    assert not errors, errors
    context.close()

    phone = browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
    touch = phone.new_page()
    touch.on("pageerror", lambda error: errors.append(str(error)))
    touch.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
    touch.goto(f"{base}/apps/fogpledge/", wait_until="networkidle")
    choose_party(touch)
    touch.tap("#deploy")
    touch.tap('[data-move="down"]')
    touch.tap("#attack")
    assert touch.locator("#stage").get_attribute("data-phase") == "live"
    assert touch.evaluate("getSelection().toString()") == ""
    assert touch.locator(".hero-card").first.evaluate("el => getComputedStyle(el).userSelect") == "none"
    touch.tap("#pause")
    assert touch.is_visible("#overlay")
    touch.tap("#pause")
    assert touch.locator("#overlay").is_hidden()
    assert not errors, errors
    phone.close()

    fallback_context = browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
    fallback_context.add_init_script("""(() => {
      const native = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return ["webgl", "webgl2", "experimental-webgl"].includes(type) ? null : native.call(this, type, ...args);
      };
    })();""")
    fallback = fallback_context.new_page()
    fallback.on("pageerror", lambda error: errors.append(str(error)))
    fallback.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
    fallback.goto(f"{base}/apps/fogpledge/", wait_until="networkidle")
    assert fallback.locator("#stage").get_attribute("data-engine") == "flat"
    assert fallback.locator("#fallback").is_visible()
    choose_party(fallback)
    fallback.tap("#deploy")
    fallback.tap('[data-move="down"]')
    assert fallback.locator("#stage").get_attribute("data-phase") == "live"
    fallback.wait_for_function("document.querySelector('#stage').dataset.phase === 'buildPick'", timeout=25000)
    fallback.locator("#build-select .build-card").first.click()
    assert fallback.locator("#stage").get_attribute("data-phase") == "place"
    x, y = fallback.locator("#fallback").evaluate("""canvas => {
      const r = canvas.getBoundingClientRect();
      const side = Math.min(r.width - 28, r.height - 34, 560);
      const cell = side / 9;
      return [r.left + (r.width - side) / 2 + 4.5 * cell, r.top + (r.height - side) / 2 + 6.5 * cell];
    }""")
    fallback.mouse.click(x, y)
    assert fallback.inner_text("#build-count") == "01"
    assert fallback.locator("#stage").get_attribute("data-phase") == "brief"
    fallback.tap("#next-wave")
    assert fallback.inner_text("#wave").startswith("02")
    assert fallback.locator("#stage").get_attribute("data-phase") == "live"
    assert not errors, errors
    fallback_context.close()
    print(f"PASS fogpledge: Three.js + 2D fallback, party, movement, attack, pause, mobile, 320–1280px ({base})")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--public", action="store_true", help="verify the deployed GitHub Pages app")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            if args.public:
                run(browser, "https://tiee7.github.io/Game-Idea-Lab")
            else:
                server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
                threading.Thread(target=server.serve_forever, daemon=True).start()
                try:
                    run(browser, f"http://127.0.0.1:{server.server_port}")
                finally:
                    server.shutdown()
        finally:
            browser.close()


if __name__ == "__main__":
    main()
