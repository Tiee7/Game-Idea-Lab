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
