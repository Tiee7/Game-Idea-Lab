"""Fire a held mouse shot at a visible live target and observe heat feedback."""
from http.server import ThreadingHTTPServer
from threading import Thread
from pathlib import Path
import shutil
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from arcade_smoke import Project

with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as playwright:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
    try:
        page = browser.new_page(viewport={"width": 1280, "height": 840})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        base = f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/"
        page.goto(base + "apps/windanchor/", wait_until="networkidle")
        page.evaluate("localStorage.removeItem('windanchor-campaign-v1')")
        page.reload(wait_until="networkidle")
        page.click("#launch")
        page.wait_for_selector("#target-list .target-choice")
        page.wait_for_timeout(150)
        canvas = page.locator("#world").bounding_box()
        for _ in range(2):
            page.mouse.move(canvas["x"] + 270, canvas["y"] + 320)
            page.mouse.down()
            page.wait_for_timeout(450)
            page.mouse.up()
            page.wait_for_timeout(100)
        heat = float(page.locator("#heat-fill").evaluate("el => parseFloat(el.style.width) || 0"))
        assert heat > 0, heat
        assert not errors, errors
        print("PASS held mouse fire produces live heat feedback", flush=True)
    finally:
        browser.close()
        server.shutdown()
