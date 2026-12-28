"""Exercise touch, undo, the restricted next wave, loss, victory and district persistence."""
from pathlib import Path
from threading import Thread
from http.server import ThreadingHTTPServer
import shutil
import sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from arcade_smoke import Project

def verify(page,url):
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.goto(url)
    page.wait_for_selector('.tile')
    for width in (1440,820,375,320):
        page.set_viewport_size({'width':width,'height':855})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
    def lay(*path):
        for n in path:
            page.tap(f'.tile[data-id="{n}"]')
        page.tap('#send')
    page.tap('#boost')
    page.tap('.tile[data-id="24"]')
    page.tap('#undo')
    assert page.is_disabled('#send')
    lay(30,29,28)
    assert '0/1' in page.inner_text('#turn')
    lay(21)
    lay(14)
    assert '灰潮封锁' in page.inner_text('#end')
    page.tap('#again')
    lay(24,17,10)
    lay(3,9,8)
    lay(11,12)
    assert '救出 320 人' in page.inner_text('#end')
    page.tap('#again')
    assert page.input_value('#district')=='1'
    page.reload()
    page.wait_for_selector('.tile')
    assert '最快 3 轮' in page.text_content('#record')
    assert not errors,errors
    print('PASS ash mobile orders, boost, undo, loss, win, next district and record',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),Project) as srv,sync_playwright() as pw:
        Thread(target=srv.serve_forever,daemon=True).start()
        b=pw.chromium.launch(executable_path=shutil.which('chromium'))
        verify(b.new_page(has_touch=True),f'http://127.0.0.1:{srv.server_port}/Game-Idea-Lab/apps/ash/')
        b.close()
