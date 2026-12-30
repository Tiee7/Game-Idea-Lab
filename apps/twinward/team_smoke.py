"""Check turn ownership, shared mirror state, host pause and solo handoff."""
from pathlib import Path
import shutil
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from partner_smoke import disconnect, local_room, pair


def verify(host, guest, base):
    pages = (host, guest)
    errors = []
    for page in pages:
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_default_timeout(15000)
        page.goto(base + "apps/twinward/")
        page.wait_for_selector("#launch:enabled")

    pair(host, guest)
    for page in pages:
        page.wait_for_selector('#arena[data-crew="2"][data-phase="ready"]')
    assert host.is_enabled("#launch") and guest.is_disabled("#launch")
    host.click("#launch")
    for page in pages:
        page.wait_for_selector('#arena[data-crew="2"][data-phase="live"]')
    assert host.is_enabled("#flip") and guest.is_disabled("#flip")

    host.click("#flip")
    host.click("#resolve")
    for page in pages:
        page.wait_for_selector('#arena[data-turn="1"][data-gate="moon"]')
    assert host.is_disabled("#flip") and guest.is_enabled("#flip")

    guest.click("#flip")
    guest.click("#resolve")
    for page in pages:
        page.wait_for_selector('#arena[data-turn="0"][data-gate="sun"][data-round="1"]')
    assert host.get_attribute("#charge", "textContent") == guest.get_attribute("#charge", "textContent")

    host.click("#pause")
    for page in pages:
        page.wait_for_selector('#arena[data-phase="paused"]')
    assert host.inner_text("#round-title") == guest.inner_text("#round-title")
    host.click("#launch")
    for page in pages:
        page.wait_for_selector('#arena[data-phase="live"]')

    disconnect(host, guest)
    for page in pages:
        page.wait_for_selector('#arena[data-crew="1"][data-phase="paused"]')
        page.click("#launch")
        page.wait_for_selector('#arena[data-crew="1"][data-phase="live"]')
    assert not errors, errors
    print("PASS two-player turn ownership, mirror sync, shared pause, disconnect and solo resume", flush=True)
    host.close()
    guest.close()


if __name__ == "__main__":
    with sync_playwright() as playwright, local_room() as root:
        browser = playwright.chromium.launch(
            executable_path=shutil.which("chromium"),
            args=["--disable-background-timer-throttling", "--disable-renderer-backgrounding"],
        )
        try:
            verify(browser.new_page(), browser.new_page(), root)
        finally:
            browser.close()
