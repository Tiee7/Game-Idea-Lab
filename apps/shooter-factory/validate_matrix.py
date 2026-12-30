#!/usr/bin/env python3
"""Validate the deterministic FPS/TPS combination matrix against the gene catalog."""
import itertools
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
MATRIX = HERE / 'matrix.json'
CLAIMED = HERE / 'claimed.json'
CATALOG = ROOT / 'genes' / 'catalog.json'
EXPECTED_FIELDS = {'slug','title','perspective','mechanic','objective','world','palette','seed','enemyCount','waves','duration','goalCount','tradeoff','gene_refs'}
EXPECTED_PALETTE = {'sky','ground','accent','hazard'}
PERSPECTIVES = {'fps','tps'}
MECHANICS = {'echo','phase','wind','pressure','cover','salvage'}
OBJECTIVES = {'clear','survive','protect','collect','extract'}
WORLDS = {'dock','orbital','foundry','ice','temple'}
CSS_COLOR = re.compile(r'^#[0-9a-fA-F]{6}$')

def require(ok, message):
    if not ok:
        raise AssertionError(message)

def main():
    rows = json.loads(MATRIX.read_text())
    claimed = json.loads(CLAIMED.read_text()) if CLAIMED.exists() else []
    catalog = json.loads(CATALOG.read_text())
    genes = {g['id']: g for g in catalog if g.get('kind') == 'gene' and g.get('status') == 'active'}
    expected = set(itertools.product(PERSPECTIVES, MECHANICS, OBJECTIVES, WORLDS))
    tuples = set()
    slugs, titles, seeds = set(), set(), set()
    require(len(rows) == 300, f'expected 300 rows, found {len(rows)}')
    for index, row in enumerate(rows, 1):
        require(set(row) == EXPECTED_FIELDS, f'row {index}: fields differ from runtime schema')
        combo = (row['perspective'], row['mechanic'], row['objective'], row['world'])
        require(combo not in tuples, f'row {index}: duplicate combination {combo}')
        tuples.add(combo)
        require(row['perspective'] in PERSPECTIVES and row['mechanic'] in MECHANICS and row['objective'] in OBJECTIVES and row['world'] in WORLDS, f'row {index}: invalid combination value')
        for key, seen in [('slug', slugs), ('title', titles), ('seed', seeds)]:
            require(row[key] not in seen, f'row {index}: duplicate {key} {row[key]!r}')
            seen.add(row[key])
        require(row['slug'] == '-'.join(combo), f'row {index}: slug is not canonical')
        require(isinstance(row['seed'], int) and row['seed'] > 0, f'row {index}: invalid seed')
        require(all(isinstance(row[k], int) and row[k] > 0 for k in ('enemyCount','waves','duration','goalCount')), f'row {index}: invalid numeric config')
        require(set(row['palette']) == EXPECTED_PALETTE and all(isinstance(v,str) and CSS_COLOR.fullmatch(v) for v in row['palette'].values()), f'row {index}: invalid CSS palette')
        require(isinstance(row['tradeoff'], str) and len(row['tradeoff']) >= 30, f'row {index}: tradeoff must be concrete prose')
        refs = row['gene_refs']
        require(isinstance(refs,list) and len(refs) >= 5 and len(refs) == len(set(refs)), f'row {index}: expected distinct genes from several dimensions')
        dims = []
        for ref in refs:
            require(ref in genes, f'row {index}: missing or inactive gene {ref}')
            dims.append(genes[ref]['dimension'])
        require(len(dims) == len(set(dims)), f'row {index}: gene_refs repeat a dimension')
        require('gene.' + row['perspective'] in refs, f'row {index}: missing perspective gene')
    require(tuples == expected, f'matrix does not cover full product; missing {len(expected-tuples)} combinations')
    row_by_slug = {row['slug']: row for row in rows}
    claimed_matrix, claimed_games = set(), set()
    for entry in claimed:
        require(set(entry) == {'matrix_slug','game_slug','reason','title'}, 'invalid claim fields')
        require(entry['matrix_slug'] in row_by_slug, f"unknown claimed matrix row {entry['matrix_slug']}")
        require(entry['matrix_slug'] not in claimed_matrix, f"duplicate claimed row {entry['matrix_slug']}")
        require(entry['game_slug'] not in claimed_games, f"duplicate claimed game {entry['game_slug']}")
        require((ROOT / 'apps' / entry['game_slug'] / 'index.html').is_file(), f"missing claimed game {entry['game_slug']}")
        require(entry['title'] and len(entry['reason']) >= 30, 'claim needs title and rationale')
        claimed_matrix.add(entry['matrix_slug'])
        claimed_games.add(entry['game_slug'])
    require(len(claimed) == 10, f'expected 10 completed shooters to count toward the 300-game target, found {len(claimed)}')
    print(f'OK: {len(rows)} unique matrix combinations; {len(claimed)} earlier shooters claimed, {len(rows)-len(claimed)} remaining games to build')

if __name__ == '__main__':
    main()
