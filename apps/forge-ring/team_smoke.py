"""Verify host/navigator state sync against the repository's local room relay."""
from pathlib import Path
import shutil
import socket
import subprocess
import time
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def run():
    port = free_port()
    service = subprocess.Popen(
        ["node", str(ROOT / "tools/lan.mjs"), str(port), "127.0.0.1"],
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
    )
    base = f"http://127.0.0.1:{port}/apps/forge-ring/"
    try:
        for _ in range(50):
            try:
                with urlopen(base, timeout=1) as response:
                    if response.status == 200 and b'lab-relay' in response.read():
                        break
            except Exception:
                pass
            time.sleep(0.1)
        else:
            raise RuntimeError("local room service did not become ready")

        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                executable_path=shutil.which("chromium"),
                args=["--no-sandbox", "--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=swiftshader"],
            )
            host = browser.new_page(viewport={"width": 1200, "height": 800})
            guest = browser.new_page(viewport={"width": 1200, "height": 800})
            errors = []
            host.on("pageerror", lambda error: errors.append("host: " + str(error)))
            guest.on("pageerror", lambda error: errors.append("guest: " + str(error)))
            try:
                host.goto(base, wait_until="networkidle")
                guest.goto(base, wait_until="networkidle")
                for page in (host, guest):
                    page.locator(".partner").evaluate("el => el.open = true")

                host.locator(".partner .invite").click()
                host.wait_for_function("document.querySelector('.partner .incoming').value.length === 10")
                room_code = host.locator(".partner .incoming").input_value()
                assert len(room_code) == 10, room_code
                guest.locator(".partner .incoming").fill(room_code)
                guest.locator(".partner .respond").click()
                for page in (host, guest):
                    page.wait_for_function("document.querySelector('.partner').dataset.connected === 'true'")
                host.wait_for_function("document.querySelector('#roleText').textContent.includes('房主')")
                guest.wait_for_function("document.querySelector('#roleText').textContent.includes('同伴')")

                guest.locator("#rotate").click()
                host.wait_for_function("document.querySelector('#arena').dataset.rotation === '1'")
                assert guest.locator("#angleText").inner_text().startswith("90°")
                host.locator("#launch").click()
                host.wait_for_function("document.querySelector('#arena').dataset.status === 'running'")
                guest.wait_for_function("document.querySelector('#arena').dataset.status === 'running'")
                assert guest.locator('[data-drive="gas"]').is_disabled()
                assert not guest.locator("#rotate").is_disabled()

                host.keyboard.down("ArrowUp")
                host.wait_for_timeout(450)
                host.keyboard.up("ArrowUp")
                host.wait_for_function("parseFloat(document.querySelector('#arena').dataset.distance) > 2")
                guest.wait_for_function("parseFloat(document.querySelector('#arena').dataset.totalDistance) > 2")
                guest.locator("#reveal").click()
                host.wait_for_function("document.querySelector('#chargeText').textContent.includes('00')")
                guest.wait_for_function("document.querySelector('#chargeText').textContent.includes('00')")
                host.locator("#pause").click()
                host.wait_for_function("document.querySelector('#arena').dataset.status === 'paused'")
                guest.wait_for_function("document.querySelector('#arena').dataset.status === 'paused'")

                guest.locator(".partner .disconnect").click()
                host.wait_for_function("document.querySelector('#arena').dataset.peer === 'false'", timeout=8000)
                host.locator("#coverAction").click()
                host.wait_for_function("document.querySelector('#arena').dataset.status === 'running'")
                assert not host.locator('[data-drive="gas"]').is_disabled()
                assert not errors, errors
                print("PASS host drive, navigator rotate/reveal, state sync, pause sync, disconnect handoff (local relay)")
            finally:
                browser.close()
    finally:
        service.terminate()
        try:
            service.wait(timeout=3)
        except subprocess.TimeoutExpired:
            service.kill()


if __name__ == "__main__":
    run()
