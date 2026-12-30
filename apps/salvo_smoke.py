"""Exercise combat via the public UI. Pass one or more slugs to run a subset."""
import json
import shutil
import sys
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

from arcade_smoke import Project


ROUTES = json.loads(Path(__file__).with_name("salvo").joinpath("routes.json").read_text(encoding="utf8"))

# Reproduce input timing on desktop even on slow software renderers. Only the
# animation clock is controlled. Game code and state stay behind the UI.
CLOCK = """
{
  let queue = [], now = 0;
  window.requestAnimationFrame = fn => queue.push(fn);
  window.tickFrames = ticks => {
    do {
      const count = Math.min(10, ticks);
      now += 1000 * count / 60;
      ticks -= count;
      const callbacks = queue;
      queue = [];
      for (const fn of callbacks) fn(now);
    } while (ticks > 0 && document.querySelector('.stage').dataset.state === 'play');
  };
}
"""

# Each route segment holds controls for N ticks of 1/60 s. Space fires, e
# activates the ability, wasd moves, <> turns. Optional x/y aim is normalized
# to the canvas, with the origin at the top left.
REPLAY = """
route => {
  const canvas = document.querySelector('canvas');
  const rect = canvas.getBoundingClientRect();
  const codes = {'<':'ArrowLeft', '>':'ArrowRight', ' ':'Space'};
  const key = (k,type) => window.dispatchEvent(new KeyboardEvent(type,{
    code:codes[k] || 'Key' + k.toUpperCase(), bubbles:true,cancelable:true
  }));
  let prior = '';
  for (const [frames,keys,ax,ay] of route) {
    if (ax !== undefined) canvas.dispatchEvent(new PointerEvent('pointermove',{
      pointerType:'mouse', pointerId:1, bubbles:true,
      clientX:rect.left + ax*rect.width, clientY:rect.top + ay*rect.height
    }));
    for (const k of prior) if (!keys.includes(k)) key(k,'keyup');
    for (const k of keys) if (!prior.includes(k)) key(k,'keydown');
    prior = keys;
    window.tickFrames(frames);
    if (document.querySelector('.stage').dataset.state !== 'play') break;
  }
  for (const k of prior) key(k,'keyup');
}
"""


def layout(page):
    bad = page.evaluate("""() => {
      const bad = [];
      const doc = document.scrollingElement;
      if (scrollX || scrollY || doc.scrollWidth > innerWidth || doc.scrollHeight > innerHeight)
        bad.push(['scroll', scrollX,scrollY,doc.scrollWidth,doc.scrollHeight]);
      for (const el of document.querySelectorAll('a,button,#stick,.stage,#intro,#stats,#deck')) {
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        if (b.left < -.5 || b.top < -.5 || b.right > innerWidth+.5 || b.bottom > innerHeight+.5 ||
            (el.matches('a,button,#stick') && Math.min(b.width,b.height) < 44)) {
          bad.push([el.id || el.className,b.toJSON()]);
        }
      }
      return bad;
    }""")
    assert not bad, (page.viewport_size, bad)


def phase(page, state):
    actual = page.locator(".stage").get_attribute("data-state")
    assert actual == state, (actual, state, page.inner_text("#stats"), page.inner_text("#objective"))


def desktop(page, url, route):
    page.goto(url)
    phase(page, "ready")
    assert page.evaluate("matchMedia('(pointer:fine)').matches")
    layout(page)
    initial = page.inner_text("#stats")

    def start():
        page.evaluate("document.querySelector('#start').click(); tickFrames(0)")
        phase(page, "play")
        assert page.inner_text("#stats") == initial

    start()
    page.keyboard.press("p")
    phase(page, "paused")
    page.evaluate("tickFrames(120)")
    assert page.inner_text("#stats") == initial
    page.keyboard.press("p")
    phase(page, "play")
    page.keyboard.down("Space")
    page.evaluate("tickFrames(0); tickFrames(6); dispatchEvent(new Event('blur'))")
    page.keyboard.up("Space")
    phase(page, "paused")
    assert not page.locator("#fire.held").count()
    page.evaluate("document.querySelector('#restart').click(); tickFrames(0)")
    phase(page, "play")
    assert page.inner_text("#stats") == initial
    page.evaluate(REPLAY, route)
    phase(page, "won")
    assert int(page.inner_text("#score")) > 0
    layout(page)
    start()
    page.evaluate("tickFrames(6000)")
    phase(page, "lost")
    start()
    page.reload()
    phase(page, "ready")
    assert page.inner_text("#stats") == initial


def touch(page, session, url):
    # Live animation clock, with two separate touch contacts from Chromium.
    page.goto(url)
    phase(page, "ready")
    for w, h in [(320, 568), (375, 812)]:
        page.set_viewport_size({"width": w, "height": h})
        layout(page)
    page.tap("#start")
    phase(page, "play")
    layout(page)

    def point(selector, finger):
        box = page.locator(selector).bounding_box()
        return dict(id=finger, x=box["x"] + box["width"]/2, y=box["y"] + box["height"]/2)

    def contacts(kind, *fingers):
        session.send("Input.dispatchTouchEvent", dict(type=kind, touchPoints=list(fingers)))

    left, right = point("#stick", 1), point("#fire", 2)
    contacts("touchStart", left)
    try:
        contacts("touchStart", left, right)
        contacts("touchMove", dict(left, x=left["x"]+29, y=left["y"]-26), right)
        page.wait_for_function("""() => document.querySelector('#fire.held') &&
            new DOMMatrix(getComputedStyle(document.querySelector('#stick i')).transform).m41 > 10""")
        layout(page)
    finally:
        contacts("touchEnd")
    page.wait_for_function("""() => !document.querySelector('#fire.held') &&
        new DOMMatrix(getComputedStyle(document.querySelector('#stick i')).transform).m41 === 0""")
    page.tap("#skill")
    page.tap("#pause")
    phase(page, "paused")
    layout(page)
    # A hidden offline iframe reports a zero-sized playfield before unload.
    page.evaluate("document.querySelector('main').hidden = true; document.querySelector('main').style.display = 'none'")
    page.wait_for_function("document.querySelector('canvas').clientWidth === 0")
    page.evaluate("document.querySelector('main').hidden = false; document.querySelector('main').style.display = ''")
    page.wait_for_function("document.querySelector('canvas').clientWidth > 0")
    page.tap("#start")
    phase(page, "play")
    layout(page)


def main(names):
    unknown = set(names) - ROUTES.keys()
    if unknown:
        raise ValueError("Missing combat replays: " + ", ".join(sorted(unknown)))
    with ThreadingHTTPServer(("127.0.0.1", 0), Project) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        root = f"http://127.0.0.1:{server.server_port}/Game-Idea-Lab/apps/"
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            pc = browser.new_page(viewport=dict(width=1100, height=760))
            pc.add_init_script(CLOCK)
            phone = browser.new_page(is_mobile=True, has_touch=True, viewport=dict(width=375, height=812))
            session = phone.context.new_cdp_session(phone)
            errors = []
            for page in [pc, phone]:
                page.set_default_timeout(8000)
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
            for slug in names or ROUTES:
                url = root + slug + "/"
                try:
                    desktop(pc, url, ROUTES[slug])
                    touch(phone, session, url)
                    assert not errors, errors
                except Exception as exc:
                    raise RuntimeError(f"Browser check failed for {slug}: {errors}") from exc
                print("PASS", slug, "win, loss, retries, pause, blur, reload, portrait and two touches", flush=True)
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    main(sys.argv[1:])
