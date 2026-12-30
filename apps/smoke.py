"""Exercise the documented browser entry with a disposable localhost server."""
import json
import shutil
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial

from playwright.sync_api import sync_playwright
from check import ROOT, check, load, read, check_design, check_feedback


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def smoke(p):
    errors = []
    p.on("pageerror", lambda err: errors.append(str(err)))
    p.set_default_timeout(4000)
    root = f'http://127.0.0.1:{server.server_port}/'
    p.goto(root + '#library')
    p.wait_for_selector('#catalog summary')
    assert p.url == root + 'apps/#library'
    p.goto(root + 'apps/#mix')
    p.wait_for_selector('#board article')
    assert p.locator('#mix [data-id]').count() == 16
    p.check('[data-id=genre] [data-op=lock]')
    p.uncheck('[data-id=mood] [data-op=on]')
    p.fill('#seed', 'field')
    p.click('#roll')
    assert p.input_value('[data-id=genre] select') == 'gene.puzzle'
    before = p.inner_text('#summary')
    p.click('[data-id=action] button')
    assert p.inner_text('#summary') != before
    p.click('#undo')
    assert p.inner_text('#summary') == before
    p.click('#batch')
    assert p.locator('#results article').count() == 5
    p.click('[data-batch="2"]')
    p.click('#pick-role')
    p.click('#customPick')
    p.fill('[data-id=role] input[type=text]', '测试员<1>')
    p.keyboard.press('Tab')
    p.fill('#title', '北极星')
    p.click('#save')
    p.click('#save')
    p.reload()
    p.click('a[href="#archive"]')
    p.fill('#query', '北极')
    assert p.locator('[data-open]').count() == 1
    with p.expect_download() as event:
        p.click('#export')
    data = load()
    data['idea'] += json.loads(event.value.path().read_text())
    check(data, read('taxonomy/dimensions'))
    p.click('#saved summary')
    p.fill('#saved textarea', json.dumps(dict(author='human', scores=[50]*6,
           evidence=['gene.puzzle'], reasons=['测试理由']*6)))
    p.click('[data-review]')
    assert '原始 50' in p.inner_text('#saved')
    p.click('[data-open]')
    p.click('#pick-mode')
    p.click('#pickList [data-value="mutate"]')
    p.click('#roll')
    p.click('#save')
    p.click('#pick-mode')
    p.click('#pickList [data-value="hybrid"]')
    p.click('#pick-partner')
    p.click('#pickList [data-value="idea.tide"]')
    p.click('#roll')
    assert '×' in p.inner_text('#lineage')
    p.click('#save')
    p.click('a[href="#archive"]')
    p.fill('#query', '')
    with p.expect_download() as evolved:
        p.click('#export')
    data = load()
    local = json.loads(evolved.value.path().read_text())
    assert [len(x['parent_ids']) for x in local] == [2, 1, 0]
    data['idea'] += local
    check(data, read('taxonomy/dimensions'))
    p.fill('#query', '北极星')
    p.locator('[data-open]').last.click()
    assert '测试员<1>' in p.inner_text('#summary')
    p.click('a[href="#library"]')
    p.fill('#find', 'gene.rotate')
    p.locator('summary').first.click()
    p.click('details[open] [data-ref="case.net"]')
    assert p.locator('details[open] a').first.get_attribute('href').endswith('/net.html')
    p.set_viewport_size({'width': 375, 'height': 820})
    p.click('a[href="#mix"]')
    assert p.evaluate('document.body.scrollWidth <= innerWidth')
    p.click('a[href="#archive"]')
    p.fill('#query', '北极星')
    p.click('.gdd summary')
    p.fill('[data-field=core]', '本地交接测试')
    with p.expect_download() as handoff:
        p.click('[data-gdd]')
    package = json.loads(handoff.value.path().read_text())
    check_design(package['design'], package['idea'])
    assert package['design']['core'] == '本地交接测试'
    p.fill('#query', 'idea.tide')
    p.click('a.play')
    for k in [1, 3, 5]:
        p.click(f'[data-island="{k}"]')
    assert '航次用尽' in p.inner_text('#voyage')
    p.click('#back')
    assert '剩余 1 航' in p.inner_text('#voyage')
    p.click('#restart')
    for k in [1, 7, 3]:
        p.click(f'[data-island="{k}"]')
    assert '全岛送达' in p.inner_text('#voyage')
    assert p.locator('#sea button:enabled').count() == 0
    p.select_option('#kind', 'case')
    p.select_option('#target', label='Bridges')
    assert p.input_value('#target') == 'case.bridges'
    p.select_option('#kind', 'rule')
    p.select_option('#target', label='推理解谜')
    assert p.input_value('#target') == 'gene.puzzle'
    for selector in ('#kind', '#target'):
        assert p.eval_on_selector(selector, """el => {
            const css = getComputedStyle(el);
            return css.appearance === 'none' && css.backgroundImage !== 'none'
                && css.backgroundPositionX.includes('12px') && css.backgroundPositionY === '50%'
                && parseFloat(css.paddingInlineEnd) >= 36;
        }"""), selector
    assert p.evaluate('document.body.scrollWidth <= innerWidth')
    assert not p.evaluate("Object.keys(localStorage).some(k=>k.startsWith('gil-feedback-'))")
    for i in range(6):
        p.fill(f'#score{i}', str(60 + i))
    p.fill('#note', '自动化测试，勿入库')
    p.click('#submit')
    assert p.is_visible('#response') and not p.is_visible('#report')
    p.check('#consent')
    p.click('#submit')
    p.wait_for_selector('#report')
    assert '获胜 1 局' in p.inner_text('#stats')
    with p.expect_download() as exported:
        p.click('#feedback-export')
    records = json.loads(exported.value.path().read_text())
    check_feedback(records)
    assert records[0]['path'] == [1, 7, 3]
    assert records[0]['proposal']['target'] == 'gene.puzzle'
    p.click('#apply')
    p.click('#report a')
    p.wait_for_selector('#weights input')
    applied = [float(x.input_value()) for x in p.locator('#weights input').all()]
    assert applied == [25, 25.5, 19.7, 14.6, 10.2, 5], applied
    p.locator('a.play').first.click()
    p.once('dialog', lambda d: d.accept())
    p.click('#clear')
    assert not p.evaluate("Object.keys(localStorage).some(k=>k.startsWith('gil-'))")
    p.click('a[href="../#archive"] >> nth=0')
    p.wait_for_selector('#weights input')
    reset = [float(x.input_value()) for x in p.locator('#weights input').all()]
    assert reset == [25, 25, 20, 15, 10, 5], reset
    assert not errors, errors
    print('Browser OK: mix, batch, undo, custom, archive, export, evidence, mobile, evolution, GDD, win/loss, consent, calibration, erasure')


if __name__ == '__main__':
    handler = partial(Quiet, directory=str(ROOT))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        try:
            smoke(browser.new_page())
        finally:
            browser.close()
            server.shutdown()
