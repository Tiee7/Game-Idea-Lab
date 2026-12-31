"""Verify the entry, gallery, mixer and return path for each registered design."""
import argparse
import shutil
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright

from arcade_smoke import Project
from check import ROOT, read


def verify(page, base, names):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append((r.url, r.status)) if r.status >= 400 else None)
    page.set_default_timeout(30000)

    def launch_open_dialog():
        if page.locator('#overlay').count() and page.locator('#overlay').is_visible():
            action = '#launch' if page.locator('#launch').is_visible() else '#resume'
            page.click(action)
            page.wait_for_function("document.querySelector('#overlay').hidden")
        if page.locator('dialog[open]').count():
            page.locator('#primary').click()
            page.wait_for_function("!document.querySelector('dialog[open]')")

    genes = {g['id']: g for g in read('genes/catalog')}
    dimensions = [d['id'] for d in read('taxonomy/dimensions')]
    draws = {d['n']: d for d in read('ideas/draws')['draws']}
    docs = [d for d in read('ideas/designs') if d.get('prototype')]
    registered = {i['id']: i for i in read('ideas/catalog')}
    page.goto(base)
    page.wait_for_selector('.game')
    assert page.locator('.game').count() == len(docs)
    verified = set()
    for doc in docs:
        slug = doc['prototype'].split('/')[0]
        if names and slug not in names:
            continue
        if not (ROOT / 'apps' / slug / 'spec.json').exists():
            continue
        verified.add(slug)
        spec = read('apps/' + slug + '/spec')
        refs = spec.get('gene_refs', spec.get('genes'))
        assert ('draw' in spec) != (refs is not None), slug
        genes_drawn = draws[spec['draw']]['genes'] if 'draw' in spec else refs
        assert [genes[key]['dimension'] for key in genes_drawn] == dimensions, slug
        assert genes_drawn == registered[doc['idea_id']]['gene_refs']
        assert spec['title'] == doc['title']
        page.fill('#search', doc['title'])
        page.click('[data-view="' + doc['id'] + '"]')
        page.wait_for_function("document.querySelector('#shot').naturalWidth>0")
        page.click('#viewer .next')
        page.wait_for_function("document.querySelector('#shot').naturalWidth>0")
        assert '2 / ' in page.inner_text('#caption')
        page.click('#start')
        page.wait_for_selector('.stage')
        for width in (1280, 768, 375, 320):
            page.set_viewport_size(dict(width=width, height=840))
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (slug,width)
        launch_open_dialog()
        page.click(f'a[href="../?preset={slug}#mix"]')
        page.wait_for_selector(f'[data-preset="{slug}"][aria-current=true]')
        assert page.input_value('#presetSelect') == slug
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), slug
        for key in genes_drawn:
            dim = genes[key]['dimension']
            assert page.input_value(f'[data-id="{dim}"] select') == key, (slug,dim)
        page.click('#undo')
        assert page.inner_text('#pick-genre') == '推理解谜'
        page.click('#pick-presetSelect')
        page.fill('#pickQuery',doc['title'])
        page.click(f'#pickList [data-value="{slug}"]')
        page.click(f'#presets a[href="{slug}/index.html"]')
        page.wait_for_selector('.stage')
        launch_open_dialog()
        page.click('a[href="../../#games"]')
        page.wait_for_selector('.game')
        page.click('a[href="apps/"]')
        page.click('a[href="#archive"]')
        page.wait_for_selector('#saved a.play')
        page.fill('#query',doc['title'])
        page.click('#saved a.play')
        page.wait_for_selector('.stage')
        assert doc['title'] in page.title()
        launch_open_dialog()
        page.click('a[href="../../#games"]')
        page.wait_for_selector('.game')
        assert not errors,errors
        label = f"draw {spec['draw']}" if 'draw' in spec else 'hand-picked genes'
        print('PASS',label,slug,'catalog, screenshots, dimensions, undo, selection and archive',flush=True)
    assert not names or verified==set(names), set(names)-verified


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--public', action='store_true', help='check the published GitHub Pages gamehall')
    parser.add_argument('slugs', nargs='*', help='limit the run to one or more game slugs')
    args = parser.parse_args()
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=shutil.which('chromium'))
        try:
            if args.public:
                verify(b.new_page(has_touch=True), 'https://tiee7.github.io/Game-Idea-Lab/', args.slugs)
            else:
                with ThreadingHTTPServer(('127.0.0.1', 0), Project) as server:
                    Thread(target=server.serve_forever, daemon=True).start()
                    try:
                        verify(b.new_page(has_touch=True), f'http://127.0.0.1:{server.server_port}/Game-Idea-Lab/', args.slugs)
                    finally:
                        server.shutdown()
        finally:
            b.close()
