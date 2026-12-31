"""Real-browser acceptance smoke for the beatcourt arcade entry."""
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
BEAT_MS = 2400


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def press_beat(page, selector):
    previous = page.inner_text("#message")
    button = page.locator(selector)
    box = button.bounding_box()
    assert box and button.is_enabled(), f"control is not available for touch: {selector}"
    assert 0 <= box["x"] + box["width"] / 2 <= page.viewport_size["width"]
    assert 0 <= box["y"] + box["height"] / 2 <= page.viewport_size["height"]
    page.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    locked = page.inner_text("#message")
    queued = locked.startswith("已锁定本拍动作") or selector == '[data-action="wait"]' and locked.startswith("本拍选择停步")
    assert queued and locked != previous, f"action was not queued after {previous!r}: {selector} → {locked!r}"
    try:
        page.wait_for_function(
            "locked => document.querySelector('#message').textContent !== locked",
            arg=locked,
            timeout=BEAT_MS + 1200,
        )
    except Exception:
        print(f"beat did not resolve after {selector}: {page.inner_text('#phase-label')} · {page.inner_text('#message')}", flush=True)
        raise
    print(f"beat resolved: {selector} · {page.inner_text('#phase-label')} · {page.inner_text('#message')}", flush=True)


def clear_first_bout(page):
    for selector in [
        '[data-move="E"]', '[data-action="strike"]', '[data-guard="E"]',
        '[data-action="strike"]', '[data-guard="E"]', '[data-action="strike"]',
    ]:
        press_beat(page, selector)
    assert "本局结束" in page.inner_text("#phase-label")
    assert "1 胜 · 0 负" == page.inner_text("#match-record")


def clear_third_bout(page):
    directions = {"N": (0, -1), "E": (1, 0), "S": (0, 1), "W": (-1, 0)}

    def next_selector():
        state = page.evaluate("JSON.parse(localStorage.getItem('gil-beatcourt-run-v1'))")
        player, rival = state["player"], state["rival"]
        distance = abs(player["x"] - rival["x"]) + abs(player["y"] - rival["y"])
        if rival["exposed"] and distance == 1:
            return '[data-action="strike"]'

        red = {(cell["x"], cell["y"]) for cell in state["intent"]["cells"]}
        hazard = {(cell["x"], cell["y"]) for cell in state["cells"] if cell["danger"]}
        candidates = []
        for direction, (dx, dy) in directions.items():
            x, y = player["x"] + dx, player["y"] + dy
            if not (0 <= x < state["size"] and 0 <= y < state["size"]):
                continue
            if (x, y) == (rival["x"], rival["y"]) or (x, y) in red or (x, y) in hazard:
                continue
            candidates.append((abs(x - rival["x"]) + abs(y - rival["y"]), direction))
        candidates.sort()
        if candidates and ((player["x"], player["y"]) in red or distance > 1):
            return f'[data-move="{candidates[0][1]}"]'
        if (player["x"], player["y"]) in red:
            return f'[data-guard="{state["intent"]["facing"]}"]'
        return '[data-action="wait"]'

    for _ in range(36):
        if page.inner_text("#phase-label") == "擂台胜者":
            break
        assert page.inner_text("#phase-label") == "读招窗口"
        press_beat(page, next_selector())
    assert page.inner_text("#phase-label") == "擂台胜者"
    assert "2 胜 · 1 负" == page.inner_text("#match-record")


def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            context = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
            page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
            page.goto(f"http://127.0.0.1:{port}/", wait_until="networkidle")
            card = page.locator("#cards article").filter(has_text="拍界断浪")
            assert card.count() == 1, "beatcourt must appear once in the live arcade catalog"
            assert card.locator("img").get_attribute("src") == "apps/covers/beatcourt.webp"
            card.locator("a.game").click()
            page.wait_for_url("**/apps/beatcourt/")
            page.wait_for_selector("#start:visible")
            page.wait_for_selector("#world canvas")
            assert page.title().startswith("拍界断浪")
            page.tap("#start")
            clear_first_bout(page)

            page.tap("#continue")
            assert page.inner_text("#round-label") == "第 2 局 · 7×7"
            press_beat(page, '[data-action="wait"]')
            page.wait_for_function("document.querySelector('#phase-label').textContent === '本局结束'", timeout=BEAT_MS * 4)
            assert "1 胜 · 1 负" == page.inner_text("#match-record")
            page.tap("#continue")
            assert page.inner_text("#round-label") == "第 3 局 · 9×9"
            clear_third_bout(page)
            assert "2 胜 · 1 负" == page.inner_text("#match-record")
            assert int(page.locator("#score-label").inner_text().split("/")[0]) > 0
            assert page.evaluate("localStorage.getItem('gil-beatcourt-best-v1')") is not None

            page.tap("#restart-run")
            page.tap("#start")
            turn_before_pause = page.inner_text("#beat-label")
            page.tap("#pause")
            page.wait_for_timeout(BEAT_MS + 140)
            assert page.inner_text("#phase-label") == "已暂停"
            page.tap("#pause")
            assert page.inner_text("#phase-label") == "读招窗口"
            assert turn_before_pause != "等待节拍"

            for width in [320, 375, 430, 768, 1280]:
                page.set_viewport_size({"width": width, "height": 812})
                page.wait_for_timeout(80)
                overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
                assert not overflow, f"horizontal overflow at {width}px"
            guard_box = page.locator('[data-guard="N"]').bounding_box()
            assert guard_box["width"] >= 44 and guard_box["height"] >= 44, guard_box
            assert not errors, errors
            browser.close()
            print("PASS beatcourt browser smoke: 375px touch, full 5×5 → 7×7 → 9×9 match, pause/resume and responsive widths")
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
