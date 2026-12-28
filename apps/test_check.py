import unittest
from jsonschema import ValidationError
from check import load, check, read


class Validation(unittest.TestCase):
    def test_corruption(self):
        for key, value in [('id', 'gene.strategy'), ('sources', ['source.gone']),
                           ('difficulty', 5), ('dimension', 'typo')]:
            with self.subTest(key=key), self.assertRaises((ValueError, ValidationError)):
                data = load()
                data['gene'][0][key] = value
                check(data, read('taxonomy/dimensions'))

    def test_parent_cycle(self):
        data = load()
        first = data['idea'][0]
        second = dict(first, id='idea.child', parent_ids=[first['id']])
        first['parent_ids'] = [second['id']]
        data['idea'].append(second)
        with self.assertRaisesRegex(ValueError, 'cycle'):
            check(data, read('taxonomy/dimensions'))

    def test_invalid_prediction(self):
        data = load()
        data['idea'][0]['evaluation']['total'] = 0
        with self.assertRaises(ValueError):
            check(data, read('taxonomy/dimensions'))

    def test_unlisted_game_or_missing_screenshot(self):
        from check import check_design
        design = read('ideas/designs')[0]
        idea = load()['idea'][0]
        design['arcade']['screens'][0]['file'] = 'shots/missing.png'
        with self.assertRaisesRegex(ValueError, 'missing.png'):
            check_design(design, idea)
        del design['arcade']
        with self.assertRaises(ValidationError):
            check_design(design, idea)
