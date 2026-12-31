"""Play the prism-warden opening loop and check the 375px touch layout."""
import argparse
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def verify(browser, base):
    ctx = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
    page = ctx.new_page()
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.goto(base)
    page.wait_for_selector("#start:enabled")
    for width in (320, 375, 740, 821, 1280):
        page.set_viewport_size({"width": width, "height": 812})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"horizontal overflow at {width}px"
    page.set_viewport_size({"width": 375, "height": 812})
    page.tap("#start")
    assert page.locator("#coverLayer").is_hidden()
    page.tap('[data-mode="build"]')
    def tap_cell(x, y):
        metrics = page.locator("#field").evaluate("el => ({rect: el.getBoundingClientRect().toJSON(), x: Number(el.dataset.gridX), y: Number(el.dataset.gridY), tile: Number(el.dataset.tileSize), gap: Number(el.dataset.tileGap)})")
        px = metrics["rect"]["x"] + metrics["x"] + x * (metrics["tile"] + metrics["gap"]) + metrics["tile"] / 2
        py = metrics["rect"]["y"] + metrics["y"] + y * (metrics["tile"] + metrics["gap"]) + metrics["tile"] / 2
        page.touchscreen.tap(px, py)
    tap_cell(3, 2)
    page.wait_for_function("document.querySelector('#coverageCount').textContent.includes('1 / 4')")
    page.reload()
    page.wait_for_function("document.querySelector('#coverLayer').hidden")
    assert "续接" in page.inner_text("#saveStatus")
    assert "1 / 4" in page.inner_text("#coverageCount")
    page.wait_for_function("document.querySelector('#windowMetric').dataset.open === 'true'")
    page.tap("#guard")
    page.wait_for_function("document.querySelector('#windowMetric').textContent === '守势已架'")
    page.wait_for_function("document.querySelector('#waveLabel').textContent.includes('02')")
    assert "03" in page.inner_text("#coreMetric")
    page.tap("#reset")
    page.tap("#start")
    page.tap('[data-direction="east"]')
    assert "守印者滑到 3 / 4" in page.inner_text("#message")
    assert not errors, errors
    ctx.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--public", action="store_true", help="exercise the published GitHub Pages entry")
    args = parser.parse_args()
    if args.public:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            try:
                verify(browser, "https://tiee7.github.io/Game-Idea-Lab/apps/prismwarden/")
            finally:
                browser.close()
        print("PASS prismwarden public smoke (five widths, touch build, guard, wave and glide)")
        return
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            try:
                verify(browser, f"http://127.0.0.1:{port}/apps/prismwarden/")
            finally:
                browser.close()
            print("PASS prismwarden smoke (five widths, touch build, guard, wave and glide)")
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
