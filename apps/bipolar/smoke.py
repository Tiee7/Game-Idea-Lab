"""Browser checks for the single-player and paired Bipolar Circuit flows."""
from pathlib import Path
import math
import shutil
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from partner_smoke import disconnect, local_room, pair


def board_tap(page, pos, nodes=8, radius=300):
    page.locator("#board canvas").scroll_into_view_if_needed()
    rect = page.locator("#board canvas").bounding_box()
    angle = -math.pi / 2 + pos * math.tau / nodes
    x = 500 + math.cos(angle) * radius
    y = 350 + math.sin(angle) * radius
    page.touchscreen.tap(rect["x"] + x * rect["width"] / 1000,
                         rect["y"] + y * rect["height"] / 700)


def board_click(page, pos, nodes, radius):
    page.locator("#board canvas").scroll_into_view_if_needed()
    rect = page.locator("#board canvas").bounding_box()
    angle = -math.pi / 2 + pos * math.tau / nodes
    x = 500 + math.cos(angle) * radius
    y = 350 + math.sin(angle) * radius
    page.mouse.click(rect["x"] + x * rect["width"] / 1000,
                     rect["y"] + y * rect["height"] / 700)


def solo_flow(browser, base, from_hall=False):
    context = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
    page.set_default_timeout(15000)
    if from_hall:
        page.goto(base, wait_until="networkidle")
        card = page.locator('#cards a.game[href="apps/bipolar/"]')
        assert card.count() == 1
        assert card.locator("img").get_attribute("src") == "apps/covers/bipolar.webp"
        card.click()
        page.wait_for_url("**/apps/bipolar/")
    else:
        page.goto(base + "apps/bipolar/", wait_until="networkidle")
    page.wait_for_selector("#board canvas")
    assert page.title().startswith("双极环域")
    assert page.locator("#board canvas").count() == 1
    assert page.locator("#rules").text_content().count("调相") >= 1
    page.locator("#start").tap()
    assert page.locator("#arena").get_attribute("data-phase") == "live"

    page.locator('[data-command="move"]').tap()
    board_tap(page, 7)
    page.wait_for_function("document.querySelector('#turn-title').textContent === '极昼行动' && document.querySelector('#turn-order').textContent.includes('轮 02')")
    assert "第 1 轮" in page.locator("#status").inner_text()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator("#pause").tap()
    assert page.locator("#arena").get_attribute("data-phase") == "paused"
    page.locator("#start").tap()
    assert page.locator("#arena").get_attribute("data-phase") == "live"
    page.locator("#restart").tap()
    assert page.locator("#arena").get_attribute("data-phase") == "ready"
    assert not errors, errors
    context.close()


def paired_flow(browser, base):
    host = browser.new_page(viewport={"width": 1280, "height": 900})
    guest = browser.new_page(viewport={"width": 1280, "height": 900})
    errors = []
    for page in (host, guest):
        page.set_default_timeout(15000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(base + "apps/bipolar/", wait_until="networkidle")
        page.wait_for_selector("#board canvas")

    pair(host, guest)
    for page in (host, guest):
        page.wait_for_selector('.partner[data-connected="true"]')
        assert page.locator("#arena").get_attribute("data-phase") == "ready"
    assert host.is_enabled("#start") and guest.is_disabled("#start")
    host.locator("#start").click()
    for page in (host, guest):
        page.wait_for_function("document.querySelector('#arena').dataset.phase === 'live'")

    host.locator('[data-command="guard"]').click()
    guest.wait_for_function("document.querySelector('#turn-title').textContent === '极夜行动'")
    assert host.locator("#turn-title").inner_text() == "极夜行动"
    assert guest.is_enabled('[data-command="guard"]')
    guest.locator('[data-command="guard"]').click()
    for page in (host, guest):
        page.wait_for_function("document.querySelector('#turn-title').textContent === '极昼行动' && document.querySelector('#turn-order').textContent.includes('轮 02')")
    assert host.locator("#core-dawn").inner_text() == guest.locator("#core-dawn").inner_text()
    assert host.locator("#core-dusk").inner_text() == guest.locator("#core-dusk").inner_text()

    host.locator("#pause").click()
    for page in (host, guest):
        page.wait_for_function("document.querySelector('#arena').dataset.phase === 'paused'")
    host.locator("#start").click()
    for page in (host, guest):
        page.wait_for_function("document.querySelector('#arena').dataset.phase === 'live'")

    for target_round in range(2, 7):
        nodes = 8 if target_round <= 3 else 10
        beacon_k3 = 5 if nodes == 8 else 8
        host.locator(".operator:nth-child(2)").click()
        host.locator('[data-command="tune"]').click()
        board_click(host, 1, nodes, 160)
        guest.wait_for_function("document.querySelector('#turn-title').textContent === '极夜行动'")
        guest.locator(".operator:nth-child(2)").click()
        guest.locator('[data-command="tune"]').click()
        board_click(guest, beacon_k3, nodes, 160)
        for page in (host, guest):
            page.wait_for_function(f"document.querySelector('#arena').dataset.round === '{target_round}'")
    assert host.locator("#arena").get_attribute("data-nodes") == "12"
    assert guest.locator("#arena").get_attribute("data-chapter") == "2"
    disconnect(host, guest)
    for page in (host, guest):
        page.wait_for_function("document.querySelector('#arena').dataset.phase === 'paused'")
        assert page.locator("#start").is_enabled()
        page.locator("#start").click()
        page.wait_for_function("document.querySelector('#arena').dataset.phase === 'live'")
    assert not errors, errors
    host.close()
    guest.close()


if __name__ == "__main__":
    public = "--public" in sys.argv[1:]
    base = "https://tiee7.github.io/Game-Idea-Lab/" if public else None
    if public:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(
                executable_path=shutil.which("chromium"),
                args=["--disable-background-timer-throttling", "--disable-renderer-backgrounding"],
            )
            try:
                solo_flow(browser, base, from_hall=True)
            finally:
                browser.close()
        print("PASS public gamehall entry, bipolar touch practice, move, pause/restart")
        raise SystemExit(0)
    with sync_playwright() as playwright, local_room() as root:
        browser = playwright.chromium.launch(
            executable_path=shutil.which("chromium"),
            args=["--disable-background-timer-throttling", "--disable-renderer-backgrounding"],
        )
        try:
            solo_flow(browser, root)
            paired_flow(browser, root)
        finally:
            browser.close()
    print("PASS bipolar touch practice, round sync, pause/restart, peer turn ownership, disconnect fallback")
