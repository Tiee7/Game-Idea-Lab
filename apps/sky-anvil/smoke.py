"""Browser checks for the real-time Cloud Anvil Expedition slice."""
import shutil
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def launch(p, disabled_webgl=False):
    browser = p.chromium.launch(executable_path=shutil.which("chromium"))
    context = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
    if disabled_webgl:
        context.add_init_script("""(() => {
          const native = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function(type, ...args) {
            if (String(type).startsWith('webgl')) return null;
            return native.call(this, type, ...args);
          };
        })()""")
    return browser, context


def main():
    public = "--public" in sys.argv
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            for disabled_webgl in (False, True):
                browser, context = launch(p, disabled_webgl)
                page = context.new_page(); errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
                page.set_default_timeout(15000)
                base = "https://tiee7.github.io/Game-Idea-Lab/apps/sky-anvil/" if public else f"http://127.0.0.1:{server.server_port}/apps/sky-anvil/"
                page.goto(base, wait_until="networkidle")
                page.wait_for_function("document.querySelector('#engine-status').textContent.includes('ISLAND MAP') || document.querySelector('#engine-status').textContent.includes('THREE.JS')")
                engine = page.inner_text("#engine-status")
                assert ("ISLAND MAP" in engine) if disabled_webgl else ("THREE.JS" in engine), engine
                for index in (0, 1, 2):
                    page.locator("#roster .crew-card").nth(index).click()
                assert page.is_enabled("#deploy")
                page.click("#deploy")
                assert page.get_attribute("#stage", "data-phase") == "live"
                first_operator = page.inner_text("#operator-name")
                page.keyboard.press("Tab")
                assert page.inner_text("#operator-name") != first_operator
                page.keyboard.down("ArrowUp"); page.wait_for_timeout(250); page.keyboard.up("ArrowUp")
                attack = page.locator('[data-action="attack"]'); attack.hover(); page.mouse.down()
                assert attack.get_attribute("aria-pressed") == "true"
                page.wait_for_timeout(520); page.mouse.up()
                assert attack.get_attribute("aria-pressed") == "false"
                page.click('[data-action="dash"]')
                page.click("#pause"); assert "继续" in page.inner_text("#pause")
                page.click("#pause"); assert "暂停" in page.inner_text("#pause")
                for width in (320, 375, 430, 768, 1280):
                    page.set_viewport_size({"width": width, "height": 812})
                    page.wait_for_timeout(60)
                    assert page.evaluate("document.body.scrollWidth <= innerWidth"), f"horizontal overflow at {width}px"
                page.click("#reset")
                assert page.get_attribute("#stage", "data-phase") == "draft"
                assert not errors, errors
                browser.close()
                print(f"PASS sky-anvil {'2D fallback' if disabled_webgl else 'Three.js'} · 320–1280px · movement, attack, dash, pause and reset", flush=True)
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
