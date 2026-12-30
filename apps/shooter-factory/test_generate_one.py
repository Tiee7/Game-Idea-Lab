"""Focused tests for one-row generation and deterministic design text."""
from __future__ import annotations

import importlib.util
import json
import shutil
import tempfile
import unittest
from pathlib import Path

MODULE_PATH = Path(__file__).with_name('generate_one.py')
SPEC = importlib.util.spec_from_file_location('generate_one', MODULE_PATH)
generator = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(generator)
REPO = MODULE_PATH.parents[2]


class GenerateOneTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.row = json.loads((REPO / 'apps/shooter-factory/matrix.json').read_text(encoding='utf-8'))[0]

    def test_chinese_title_and_records_are_deterministic_and_schema_safe(self):
        title = generator.display_title(self.row)
        idea = generator.build_idea(self.row)
        design = generator.build_design(self.row)
        self.assertEqual(title, '第一视角·盐港·回声扫描·清场')
        self.assertEqual(idea, generator.build_idea(dict(self.row)))
        self.assertEqual(design, generator.build_design(dict(self.row)))
        self.assertEqual(idea['title'], design['title'])
        self.assertEqual(idea['custom'], {})
        self.assertEqual(design['arcade']['screens'][0]['steps'], ['#start', '#special'])
        self.assertIn('回声脉冲', idea['description'])
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / 'taxonomy').mkdir()
            shutil.copy(REPO / 'taxonomy/object.schema.json', root / 'taxonomy/object.schema.json')
            shutil.copy(REPO / 'taxonomy/design.schema.json', root / 'taxonomy/design.schema.json')
            generator.validate_records(root, idea, design)

    def test_next_row_skips_claimed_registered_and_existing_apps(self):
        rows = [dict(self.row), dict(self.row, slug='second-row')]
        claimed = [{'matrix_slug': self.row['slug']}]
        with tempfile.TemporaryDirectory() as temp:
            apps = Path(temp) / 'apps'
            apps.mkdir()
            (apps / 'second-row').mkdir()
            self.assertIsNone(generator.next_row(rows, claimed, apps, []))
            rows.append(dict(self.row, slug='third-row'))
            self.assertEqual(generator.next_row(rows, claimed, apps, [])['slug'], 'third-row')

    def test_selected_row_writes_one_wrapper_and_appends_one_claim(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / 'apps/shooter-factory').mkdir(parents=True)
            (root / 'ideas').mkdir()
            (root / 'taxonomy').mkdir()
            row = dict(self.row)
            (root / 'apps/shooter-factory/matrix.json').write_text(json.dumps([row]), encoding='utf-8')
            (root / 'apps/shooter-factory/claimed.json').write_text('[]\n', encoding='utf-8')
            (root / 'ideas/catalog.json').write_text('[]\n', encoding='utf-8')
            (root / 'ideas/designs.json').write_text('[]\n', encoding='utf-8')
            shutil.copy(REPO / 'taxonomy/object.schema.json', root / 'taxonomy/object.schema.json')
            shutil.copy(REPO / 'taxonomy/design.schema.json', root / 'taxonomy/design.schema.json')
            result = generator.generate(root, row['slug'])
            self.assertEqual(result['title'], '第一视角·盐港·回声扫描·清场')
            app = root / 'apps' / row['slug']
            self.assertTrue((app / 'index.html').is_file())
            config = json.loads((app / 'game.json').read_text(encoding='utf-8'))
            self.assertEqual(config['title'], result['title'])
            self.assertEqual(config['gene_refs'], row['gene_refs'])
            self.assertIn('../shooter-factory/play.js', (app / 'index.html').read_text(encoding='utf-8'))
            self.assertEqual(len(json.loads((root / 'ideas/catalog.json').read_text(encoding='utf-8'))), 1)
            self.assertEqual(len(json.loads((root / 'ideas/designs.json').read_text(encoding='utf-8'))), 1)
            self.assertEqual(len(json.loads((root / 'apps/shooter-factory/claimed.json').read_text(encoding='utf-8'))), 1)
            self.assertFalse((root / 'apps/shots').exists())
            with self.assertRaises(ValueError):
                generator.generate(root, row['slug'])


if __name__ == '__main__':
    unittest.main()
