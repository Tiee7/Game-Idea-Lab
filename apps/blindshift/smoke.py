"""Verify the stealth route, controls, mobile layout and game-hall return."""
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


def run(browser, base):
    base = base.rstrip("/")
    errors = []
    desktop = browser.new_context(viewport={"width": 1280, "height": 900})
    page = desktop.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
    page.goto(f"{base}/apps/blindshift/", wait_until="networkidle")
    page.wait_for_selector("#start:enabled")
    assert page.title().startswith("盲区工序")
    renderer = page.locator("#world").get_attribute("data-renderer")
    assert renderer in ("three", "flat"), renderer

    # Walk to the louver console, rotate it, and redirect the next scan.
    page.click("#start")
    for cell in ("0,1", "1,1", "1,2", "2,2"):
        page.click(f'#move-list [data-cell="{cell}"]')
    assert page.inner_text("#turn") == "04"
    assert not page.locator("#rotate").is_disabled()
    page.click("#rotate")
    assert page.inner_text("#turn") == "05"
    assert "3,2" in page.inner_text("#rotate-hint")
    page.click("#decoy")
    page.click('#move-list [data-cell="3,2"]')
    assert "已用完" in page.inner_text("#decoy-hint")
    assert page.inner_text("#turn") == "06"
    page.click("#pause")
    assert page.is_visible("#overlay")
    page.click("#resume")
    assert page.locator("#overlay").is_hidden()
    page.click("#reset")
    assert page.inner_text("#turn") == "00"
    assert page.locator("#overlay").is_visible()

    for width in (1280, 768, 430, 375, 320):
        page.set_viewport_size({"width": width, "height": 850})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width

    phone = browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
    touch = phone.new_page()
    touch.on("pageerror", lambda error: errors.append(str(error)))
    touch.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
    touch.goto(f"{base}/apps/blindshift/", wait_until="networkidle")
    touch.tap("#start")
    touch.tap('#move-list [data-cell="0,1"]')
    assert touch.inner_text("#turn") == "01"
    assert touch.evaluate("getSelection().toString()") == ""
    assert touch.locator('#move-list [data-cell="1,1"]').evaluate("el => getComputedStyle(el).userSelect") == "none"
    touch.tap("#pause")
    assert touch.is_visible("#overlay")
    touch.tap("#resume")
    assert touch.locator("#overlay").is_hidden()
    touch.tap('a[href="../../#games"]')
    touch.wait_for_url("**/#games")
    touch.wait_for_selector('#cards a.game[href="apps/blindshift/"]')
    assert not errors, errors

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
    fallback.goto(f"{base}/apps/blindshift/", wait_until="networkidle")
    fallback.wait_for_selector("#start:enabled")
    assert fallback.locator("#fallback").get_attribute("data-renderer") == "flat"
    fallback.tap("#start")
    fallback.tap('#move-list [data-cell="0,1"]')
    assert fallback.inner_text("#turn") == "01"
    assert fallback.locator("#stage").get_attribute("data-engine") == "flat"
    assert not errors, errors
    print(f"PASS blindshift: Three.js + 2D fallback, tools, pause, reset, hall return, 320–1280px ({base})")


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
