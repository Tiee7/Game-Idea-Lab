"""Open the portable edition with Chromium networking switched off."""
import sys,shutil,json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
def jsonfile(name):
    return json.loads((ROOT/'ideas'/f'{name}.json').read_text())
def verify(p,file,slugs):
    errors=[]
    p.on('pageerror',lambda e: (errors.append(str(e)),print(e,flush=True)))
    p.context.set_offline(True)
    p.on('requestfailed',lambda r:errors.append(r.url[:128]))
    p.set_default_timeout(30000)
    # Some managed Chromium builds block all file:// navigations. Fulfil just
    # the HTML request in memory; no other network resource is allowed.
    root='https://offline.test/'
    def serve(route):
        if route.request.url==root:
            route.fulfill(path=str(file.resolve()),content_type='text/html; charset=utf-8')
        else:route.abort()
    p.route('**/*',serve)
    p.goto(root)
    p.wait_for_selector('article:visible')
    if p.input_value('#more') == '射击专场':
        for kind,count in [('第一人称专场',15),('第三人称专场',15),('射击专场',30)]:
            p.select_option('#more',kind)
            assert p.locator('article:visible').count() == count
        print('PASS offline shooting filters',flush=True)
    docs=[d for d in jsonfile('designs') if d.get('prototype')]
    assert len(docs)==p.locator('article').count()
    for d in reversed(docs):
        key=d['prototype'].split('/')[0]
        if slugs and key not in slugs:continue
        if p.locator(f'.launch[href="#{key}"]').is_hidden():
            p.click('[data-kind=""]')
        print('Testing',key,flush=True)
        p.locator(f'.launch[href="#{key}"]').click()
        f=p.frame_locator('#play')
        p.wait_for_selector('#load', state='hidden')
        f.locator('.stage').wait_for()
        for step in d['arcade']['screens'][0]['steps']:
            if step.startswith('key:'):
                p.keyboard.press(step[4:])
            elif step.startswith('delay:'):
                p.wait_for_timeout(int(step[6:]))
            elif step.startswith('down:'):
                p.keyboard.down(step[5:])
            elif step.startswith('up:'):
                p.keyboard.up(step[3:])
            elif step.startswith('preview:'):
                target,distance=step[8:].rsplit(':',1)
                box=f.locator(target).first.bounding_box()
                if not box: raise RuntimeError(f'cannot preview missing target: {target}')
                x=box['x']+box['width']/2
                y=box['y']+box['height']/2
                p.mouse.move(x,y)
                p.mouse.down()
                p.mouse.move(x+int(distance),y,steps=5)
                p.wait_for_timeout(100)
                p.mouse.up()
            elif step.startswith(('wait:', 'frame:', 'cue:')):
                f.locator(step.split(':',1)[1]).first.wait_for()
            else:
                f.locator(step).first.click()
        if key=='beacon':
            assert f.locator('.stage').get_attribute('data-engine')=='three'
        if key=='blade':
            assert f.locator('canvas').first.get_attribute('data-renderer')=='three'
        link=f.locator('a[href*="?preset="]:visible')
        if link.count():
            link.first.click()
            f.locator(f'[data-preset="{key}"][aria-current="true"]').wait_for()
            f.locator('#undo').click()
            assert f.locator('#pick-genre').inner_text()=='推理解谜'
            f.locator('nav a[href="../#games"]').click()
        else:
            home=f.locator('a[href="../../#games"]:visible')
            (home.first if home.count() else f.locator('a.brand:visible').first).click()
        p.wait_for_selector('#home')
        assert not errors,errors
        print('PASS offline',key,flush=True)
    p.set_viewport_size(dict(width=375, height=812))
    p.tap('.lab')
    lab = p.frame_locator('#play')
    lab.locator('#studio #spin').wait_for()
    genre = lab.locator('[data-reel="genre"] [data-value]')
    initial = genre.inner_text()
    lab.locator('[data-lock="genre"]').tap()
    before = lab.locator('#reels').inner_text()
    lab.locator('#spin').tap()
    lab.locator('#studio[aria-busy=false]').wait_for()
    assert genre.inner_text() == initial and lab.locator('#reels').inner_text() != before
    lab.locator('#reelEdit').tap()
    lab.locator('#mix #pick-genre').wait_for()
    lab.locator('nav a[href="../#games"]').tap()
    p.wait_for_selector('#home')
    print('PASS offline studio, spin, lock, edit and return', flush=True)
    for w in [1280,375,320]:
        p.set_viewport_size(dict(width=w,height=850))
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
        try: verify(browser.new_page(has_touch=True),Path(sys.argv[1]),sys.argv[2:])
        finally: browser.close()
