"""Browser smoke for the Paper Moon campaign, on localhost or published Pages."""
import argparse
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PUBLIC_URL = "https://tiee7.github.io/Game-Idea-Lab/apps/paper-moon/"


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def node_click(page, x, y):
    box = page.locator("#arena canvas").bounding_box()
    page.mouse.click(box["x"] + box["width"] * x / 760, box["y"] + box["height"] * y / 760)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--public", action="store_true")
    args = parser.parse_args()
    server = None
    if args.public:
        url = PUBLIC_URL
    else:
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
        port = server.server_address[1]
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{port}/apps/paper-moon/"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            context = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
            page.goto(url, wait_until="networkidle")
            page.wait_for_selector("#arena canvas")
            page.wait_for_selector("#launch:enabled")
            page.tap("#launch")
            page.wait_for_function("document.querySelector('#chapter-label').textContent.includes('01')")
            assert page.inner_text("#board-size") == "5 × 5 / 相位星网"
            assert page.inner_text("#loop-count") != "8 / 8 节点"

            page.keyboard.press("t")
            node_click(page, 230, 380)  # restore the first damaged station cross
            assert page.inner_text("#loop-count") == "8 / 8 节点"
            assert "闭环完成" in page.inner_text("#message")
            page.tap("#insight")
            assert "现已显形" in page.inner_text("#message")
            page.tap("[data-mode='fire']")
            page.tap("[data-aim='E']")
            page.wait_for_function("document.querySelector('#overlay-title').textContent === '潮声稍歇'")
            assert not page.locator("#continue").is_hidden()

            page.tap("#continue")
            assert page.inner_text("#wave-label").startswith("2 / 3")
            page.tap("#pause")
            assert page.inner_text("#overlay-title") == "海图暂停"
            page.tap("#resume")
            assert page.locator("#overlay").is_hidden()

            page.tap("#reset")
            assert page.inner_text("#chapter-label") == "待启"
            page.tap("#launch")
            page.tap("[data-aim='E']")
            saved = page.evaluate("JSON.parse(localStorage.getItem('game-idea-lab.paper-moon.v1'))")
            assert saved["pilot"]["x"] == 1, saved
            page.evaluate("window.scrollTo(0, 0)")
            page.tap("a.brand")
            page.wait_for_url("**/#games")
            assert page.url.endswith("/#games")
            page.go_back()
            page.wait_for_selector("#arena canvas")

            for width in (320, 375, 430, 768, 1280):
                page.set_viewport_size({"width": width, "height": 812})
                page.wait_for_timeout(100)
                dimensions = page.evaluate("""() => ({
                  document: document.documentElement.scrollWidth,
                  viewport: document.documentElement.clientWidth,
                  stage: document.querySelector('#arena').getBoundingClientRect().width,
                  mode: document.querySelector('[data-mode]').getBoundingClientRect().height,
                  arrow: document.querySelector('[data-aim]').getBoundingClientRect().height
                })""")
                assert dimensions["document"] <= dimensions["viewport"], (width, dimensions)
                assert dimensions["mode"] >= 44, (width, dimensions)
                assert dimensions["arrow"] >= 44, (width, dimensions)
            assert not errors, errors
            browser.close()
            print("PASS paper-moon browser smoke (5 widths, touch, loop, scan, shot, pause, reset, return)")
    finally:
        if server:
            server.shutdown()


if __name__ == "__main__":
    main()
