"""Test a complete voyage, a restored placement and an ending kept through replay."""
from pathlib import Path
from threading import Thread
from http.server import ThreadingHTTPServer
import shutil
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from arcade_smoke import Project


def verify(page, root):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(response.url) if response.status >= 400 else None)
    page.set_default_timeout(15000)
    page.goto(root + "apps/archivist/")
    page.wait_for_selector("#route-0")
    page.wait_for_function("document.querySelector('#engraving').naturalWidth>0")
    for width in [1280, 820, 375, 320]:
        page.set_viewport_size(dict(width=width, height=844))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.tap("#route-1")
    page.tap("#crew-2")
    page.reload()
    page.wait_for_selector("#crew-2")
    assert page.is_disabled("#crew-2") and page.is_disabled("#run")
    page.tap("#undo")
    page.tap("#undo")
    for i,row in enumerate(["00210","01231","11300","03200","11232","01030"]):
        path,a,b,c,chip = row
        page.tap("#route-"+path)
        for slot in [a,b,c]:
            page.keyboard.press(str(int(slot)+1))
        page.tap("#run")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if i<5:
            page.tap("#draft-"+chip)
    assert page.inner_text("#paper h2") == "有人应答"
    page.reload()
    page.tap("#again")
    page.tap("#new")
    page.tap("#journal")
    assert "有人应答" in page.inner_text("#inside")
    page.tap("#close")
    page.tap('a[href="../?preset=archivist#mix"]')
    page.wait_for_url("**/apps/?preset=archivist#mix")
    assert not errors, errors
    print("PASS archivist: narrow layout, navigation, crew, modules, restore, undo, ending archive, return")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1",0),Project) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            verify(browser.new_page(has_touch=True), f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
