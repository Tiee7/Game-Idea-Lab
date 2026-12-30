"""Check the featured set, both views, a real touch session and return state."""
from http.server import ThreadingHTTPServer
import shutil
from threading import Thread

from playwright.sync_api import sync_playwright
from arcade_smoke import Project
from check import read


def check_collection(page, root):
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.goto(root)
    page.wait_for_selector(".game")
    total = len([d for d in read("ideas/designs") if d.get("prototype")])
    assert page.locator(".game").count() == total
    page.tap("#salvo-entry")
    page.wait_for_selector('#salvo-tabs [aria-pressed=true]')
    assert page.locator(".game").count() == 30
    for n in (320, 375, 768, 1280):
        page.set_viewport_size(dict(width=n, height=812))
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert page.locator("#salvo-tabs button").evaluate_all(
            "els=>els.every(e=>e.offsetWidth>=44 && e.offsetHeight>=44)")
    page.set_viewport_size(dict(width=375, height=812))
    for view in ["fps", "tps"]:
        page.tap(f'[data-set="{view}"]')
        assert page.locator(".game").count() == 15
        assert all(view.upper() in text for text in page.locator(".tags").all_inner_texts())
        assert f"?set={view}" in page.url
    page.fill("#search", "霜喉")
    assert page.locator(".game").count() == 1
    page.tap('.try[href="apps/drakewake/"]')
    page.wait_for_selector(".stage")
    page.tap("#fullscreen")
    page.wait_for_selector("html.play-focus")
    page.tap("#start")
    page.wait_for_selector(".stage[data-state=play]")
    # Real finger movement over the playfield, no page scrolling.
    cdp = page.context.new_cdp_session(page)
    rect = page.locator("canvas").bounding_box()
    for k in range(6):
        cdp.send("Input.dispatchTouchEvent", dict(
            type="touchMove" if k else "touchStart",
            touchPoints=[dict(x=190, y=rect["y"]+rect["height"]*(.75-k*.1))]))
    cdp.send("Input.dispatchTouchEvent", dict(type="touchEnd", touchPoints=[]))
    assert page.evaluate("scrollY===0")
    page.tap("#pause")
    page.tap("#fullscreen")
    page.wait_for_selector("html:not(.play-focus)")
    page.tap('#back')
    page.wait_for_selector('.game[href="apps/drakewake/"]')
    assert page.input_value("#search") == "霜喉"
    assert page.locator('[data-set="tps"]').get_attribute("aria-pressed") == "true"
    page.tap('[data-set=""]')
    assert page.locator(".game").count() == total
    assert not errors, errors
    print("PASS 30 shooters, FPS/TPS, 4 widths, touch, fullscreen, search and return")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            check_collection(browser.new_page(is_mobile=True, has_touch=True,
                            viewport=dict(width=375, height=812)),
                            f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/")
        finally:
            browser.close()
            server.shutdown()
