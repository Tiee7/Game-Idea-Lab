"""Run two independent crews against the temporary LAN relay, using only UI controls."""
from pathlib import Path
import shutil
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from partner_smoke import disconnect, local_room, pair


def verify(host, guest, base):
    pages = (host, guest)
    errors = []
    leaving = False

    def check_response(response):
        if response.status < 400:
            return
        # The first departure deletes the room. The remaining peer discovers
        # this through a failed poll or send and then tries its own cleanup.
        if leaving and response.status == 400 and response.url == base + "room":
            if response.request.post_data_json["mode"] in ("poll", "put", "exit"):
                return
        errors.append((response.status, response.url))

    def both(selector):
        for page in pages:
            page.wait_for_selector(selector)
        assert not errors, errors

    def counters(page):
        return page.evaluate("""() => [
          ...['clock', 'hp', 'qty', 'total'].map(id => document.getElementById(id).textContent),
          document.querySelector('#sea').dataset.kills
        ]""")

    for page in pages:
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("response", check_response)
        page.set_default_timeout(15000)
        page.goto(base + "apps/breakwater/")
        page.wait_for_selector("#launch:enabled")
    pair(host, guest)
    both('#sea[data-crew="2"][data-status="ready"]')
    assert "黄艇" in host.inner_text("#role") and "青艇" in guest.inner_text("#role")
    assert host.is_enabled("#launch") and guest.is_disabled("#launch") and guest.is_disabled("#reset")
    initial = counters(host)
    assert counters(guest) == initial
    # Keyboard commands are intentionally ignored while a room control has focus.
    guest.click("#role")
    host.click("#launch")
    both('#sea[data-status="live"]')
    guest.keyboard.press("q")
    both('#qty:text-is("1")')
    guest.keyboard.down("Space")
    both('#sea[data-kills="2"]')
    guest.keyboard.up("Space")
    assert host.locator("#heat").evaluate("bar => parseFloat(bar.style.width)") == 0
    # Only the guest travels far enough to lose the tow prompt.
    guest.keyboard.down("d")
    guest.wait_for_selector('#log:text("驶向 A")')
    guest.keyboard.up("d")
    assert "驶向" not in host.inner_text("#log")
    host.keyboard.down("e")
    both('#sea[data-mover="0"]')
    guest.keyboard.press("p")
    both('#sea[data-status="paused"]')
    host.keyboard.up("e")
    frozen = counters(host)
    assert frozen == counters(guest)
    host.wait_for_timeout(1100)  # The visible countdown has one-second resolution.
    assert counters(host) == counters(guest) == frozen
    host.click("#reset")
    both('#sea[data-status="ready"][data-kills="0"]')
    assert counters(host) == counters(guest) == initial
    print("PASS guest pulse, kills, independent steering, shared pause and host reset", flush=True)

    # Exchange duties. The guest tows, the host protects both cores.
    host.click("#launch")
    both('#sea[data-status="live"]')
    guest.keyboard.down("e")
    both('#sea[data-mover="1"]')
    host.keyboard.down("Space")
    both('#sea[data-kills="2"][data-mover="1"]')
    host.keyboard.up("Space")
    both('#sea[data-port="1"]')
    guest.keyboard.up("e")
    both('#total:text-is("2 / 6")')
    host.keyboard.press("p")
    both('#sea[data-status="paused"]')
    assert counters(host) == counters(guest), (counters(host), counters(guest))
    host.click("#again")
    both('#sea[data-status="live"]')
    leaving = True
    disconnect(host, guest)
    both('#sea[data-crew="1"][data-status="paused"]')
    for page in pages:
        assert page.is_enabled("#launch")
        assert page.inner_text("#total") == "2 / 6"
        page.click("#again")
    both('#sea[data-crew="1"][data-status="live"][data-port="1"]')
    both('#fire:enabled')
    print("PASS shared delivery, host pause, disconnect, independent solo continuation")


if __name__ == "__main__":
    with sync_playwright() as pw, local_room() as root:
        browser = pw.chromium.launch(
            executable_path=shutil.which("chromium"),
            args=["--disable-webgl", "--disable-background-timer-throttling",
                  "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"],
        )
        try:
            verify(browser.new_page(), browser.new_page(), root)
        finally:
            browser.close()
