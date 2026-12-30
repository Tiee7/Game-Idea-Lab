"""Check shared battle authority and asynchronous group commands."""
from pathlib import Path
import shutil
import sys
import json
import time

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from partner_smoke import disconnect, local_room, pair


def verify(host, guest, base):
    pages = (host, guest)
    errors = []
    for page in pages:
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_default_timeout(15000)
        page.goto(base + "apps/windanchor/", wait_until="networkidle")
        page.wait_for_selector("#launch:enabled")

    pair(host, guest)
    for page in pages:
        page.wait_for_selector('#arena[data-crew="2"][data-phase="ready"]')
    assert host.is_enabled("#launch") and guest.is_disabled("#launch")
    assert guest.is_disabled("#restart") and guest.is_disabled("#pause")

    host.click("#launch")
    for page in pages:
        page.wait_for_selector('#arena[data-crew="2"][data-phase="live"]')
    before = host.get_attribute("#arena", "data-actor")
    host.keyboard.down("KeyD")
    host.wait_for_timeout(420)
    host.keyboard.up("KeyD")
    host.wait_for_function("document.querySelector('#arena').dataset.actor !== " + json.dumps(before))
    after = host.get_attribute("#arena", "data-actor")
    assert before != after, (before, after)
    hx, hz = (float(value) for value in after.split(","))
    deadline = time.monotonic() + 4
    synced = False
    while time.monotonic() < deadline:
        gx, gz = (float(value) for value in guest.get_attribute("#arena", "data-actor").split(","))
        if ((hx-gx)**2 + (hz-gz)**2)**0.5 < 0.15:
            synced = True
            break
        time.sleep(0.08)
    assert synced, (after, guest.get_attribute("#arena", "data-actor"))

    guest.wait_for_selector("#target-list .target-choice")
    guest.click("#focus-command")
    for page in pages:
        page.wait_for_selector('#arena[data-mode="focus"]')
    host.click("#pause")
    for page in pages:
        page.wait_for_selector('#arena[data-phase="paused"]')
    assert host.get_attribute("#arena", "data-time") == guest.get_attribute("#arena", "data-time")
    host.click("#launch")
    for page in pages:
        page.wait_for_selector('#arena[data-phase="live"]')
    disconnect(host, guest)
    for page in pages:
        page.wait_for_selector('#arena[data-crew="1"]')
    assert not errors, errors
    print("PASS two-player host authority, movement sync, group orders, pause and disconnect", flush=True)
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
