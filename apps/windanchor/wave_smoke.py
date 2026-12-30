"""Let the first wave play through and check the island transition."""
from http.server import ThreadingHTTPServer
from pathlib import Path
import shutil
import sys
from threading import Thread

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from arcade_smoke import Project


with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as playwright:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = playwright.chromium.launch(
        executable_path=shutil.which("chromium"),
        args=["--disable-background-timer-throttling", "--disable-renderer-backgrounding"],
    )
    try:
        page = browser.new_page(viewport={"width": 1180, "height": 840})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/apps/windanchor/", wait_until="networkidle")
        page.evaluate("localStorage.removeItem('windanchor-campaign-v1')")
        page.reload(wait_until="networkidle")
        page.click("#launch")
        page.wait_for_function("document.querySelector('#arena').dataset.phase === 'intermission'", timeout=25000)
        assert page.get_attribute("#arena", "data-wave") == "1"
        assert int(page.inner_text("#core-value").split("/")[0]) > 0
        page.click("#launch")
        page.wait_for_selector('#arena[data-phase="live"][data-wave="2"]')
        assert not errors, errors
        print("PASS unattended first-wave defense and second-wave transition", flush=True)
    finally:
        browser.close()
        server.shutdown()
