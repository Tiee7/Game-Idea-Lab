"""Lose and restore real WebGL contexts in the Three.js games.

Run from the repository root with python apps/citadel/context_smoke.py
or append any subset of the game directory names.
"""
import argparse
import base64
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
# Timed games also have to freeze on context loss and allow resuming.
GAMES = {
    "beacon": None,
    "breakwater": (["#launch"], "live", "paused", "#again"),
    "blade": None,
    "ash": None,
    "foundry": (["#east"], "active", "paused", "#again"),
    "cipher": None,
    "colony": None,
    "expanse": None,
    "flux": None,
    "metro": None,
    "shoals": None,
    "vault": None,
    "wells": None,
    "chord": None,
    "ward": None,
    "caravan": None,
    "falling": None,
    "citadel": (["#activate", "#launch"], "wave", "paused", "#again"),
    "lumen": (["#up"], "play", "paused", "#again"),
    "kinetic": (["#fire"], "play", "paused", "#again"),
    "helios": (["#right", "#action"], "cast", "pause", "#again"),
    "relay": (["#launch"], "drive", "pause", "#resume"),
    "strata": (["#launch"], "flight", "pause", "#next"),
}


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def restore(canvas):
    canvas.evaluate("""canvas => new Promise((resolve, reject) => {
        const gl = canvas.getContext('webgl2');
        const loss = gl?.getExtension('WEBGL_lose_context');
        if (!loss) return reject(Error('A WebGL 2 browser with WEBGL_lose_context is required'));
        const timeout = setTimeout(() => reject(Error('Context restoration timed out')), 15000);
        canvas.addEventListener('webglcontextlost', () => {
            setTimeout(() => loss.restoreContext(), 300);
        }, {once:true});
        canvas.addEventListener('webglcontextrestored', () => {
            clearTimeout(timeout);
            requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)));
        }, {once:true});
        loss.loseContext();
    })""")


def sample(canvas):
    # Read the composited image. Reading GL pixels after presentation would
    # normally return black with preserveDrawingBuffer disabled.
    encoded = base64.b64encode(canvas.screenshot(animations="disabled")).decode()
    return canvas.page.evaluate("""async data => {
        const image = new Image();
        image.src = 'data:image/png;base64,' + data;
        await image.decode();
        const ctx = new OffscreenCanvas(64,40).getContext('2d');
        ctx.drawImage(image,0,0,64,40);
        return Array.from(ctx.getImageData(0,0,64,40).data).filter((_,i) => i%4 !== 3);
    }""", encoded)


def compare(canvas, before, slug):
    restore(canvas)
    after = sample(canvas)
    error = sum(abs(a - b) for a, b in zip(before, after)) / len(before)
    assert error < 3, (slug, "scene differs after restore", error)


def verify(browser, base, slug):
    errors = []
    page = browser.new_page(viewport={"width": 660, "height": 900})
    page.set_default_timeout(30000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    try:
        page.goto(base + "apps/" + slug + "/")
        ready = {
            "beacon": "#start:enabled",
            "blade": "#launch:enabled",
            "ash": "#board button:enabled",
            "cipher": "#investigation[data-phase=build]",
            "colony": "#dock[data-phase=idle]",
            "expanse": "#expanse[data-phase=plan]",
            "flux": "#flux[data-phase=drive]",
            "metro": "#metro[data-phase=build]",
            "shoals": "#shoals[data-phase=dive]",
            "vault": "#vault[data-phase=plan]",
            "wells": "#board[data-phase=play]",
            "chord": "#chord[data-phase=dispatch]",
        }
        page.wait_for_selector(ready.get(slug, "#reset:enabled"))
        canvas = page.locator("#isles" if slug == "wells" else ".stage canvas").first
        before = sample(canvas)
        assert sum(before) / len(before) > 20, (slug, "empty starting frame")
        compare(canvas, before, slug)
        if GAMES[slug]:
            actions, active, paused, resume = GAMES[slug]
            for selector in actions:
                page.click(selector)
            page.wait_for_selector(".stage[data-status=" + active + "]")
            restore(canvas)
            page.wait_for_selector(".stage[data-status=" + paused + "]")
            page.click(resume)
            page.wait_for_selector(".stage[data-status=" + active + "]")
            if slug == "citadel":
                # Combat caches the entire snowfield separately from planning.
                # It must still be present behind the live command vehicle.
                pixels = sample(canvas)
                assert sum(pixels) / len(pixels) > 80, "missing combat terrain"
        assert not errors, errors
        print("PASS", slug, "context recovery", flush=True)
    finally:
        page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("games", nargs="*", help="defaults to all listed games")
    names = parser.parse_args().games or list(GAMES)
    if set(names) - GAMES.keys():
        parser.error("choose from " + ", ".join(GAMES))
    handler = partial(Quiet, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which("chromium"))
        try:
            for name in names:
                verify(browser, f"http://127.0.0.1:{server.server_port}/", name)
        finally:
            browser.close()
            server.shutdown()
