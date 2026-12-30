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
IDEAS = ROOT / 'ideas' / 'catalog.json'
DESIGNS = ROOT / 'ideas' / 'designs.json'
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
    ideas = json.loads(IDEAS.read_text())
    designs = json.loads(DESIGNS.read_text())
    genes = {g['id']: g for g in catalog if g.get('kind') == 'gene' and g.get('status') == 'active'}
    ideas_by_id = {row['id']: row for row in ideas}
    designs_by_prototype = {row['prototype']: row for row in designs if row.get('prototype')}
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
        design = designs_by_prototype.get(entry['game_slug'] + '/index.html')
        idea = ideas_by_id.get(design['idea_id']) if design else None
        require(idea is not None and design is not None, f"claimed game {entry['game_slug']} is not registered")
        require(design['prototype'] == entry['game_slug'] + '/index.html', f"invalid claimed prototype {entry['game_slug']}")
        matrix_row = row_by_slug[entry['matrix_slug']]
        perspective = matrix_row['perspective']
        require('gene.' + perspective in idea['gene_refs'], f"claimed game {entry['game_slug']} is not {perspective.upper()}")
        if entry['game_slug'] == entry['matrix_slug']:
            config_path = ROOT / 'apps' / entry['game_slug'] / 'game.json'
            require(config_path.is_file(), f"generated game {entry['game_slug']} is missing game.json")
            config = json.loads(config_path.read_text())
            require(set(config) == EXPECTED_FIELDS, f"{entry['game_slug']} game.json fields differ from matrix schema")
            require(all(config[key] == matrix_row[key] for key in EXPECTED_FIELDS if key != 'title'), f"{entry['game_slug']} game.json differs from its matrix row")
            require(isinstance(config['title'], str) and config['title'].strip(), f"{entry['game_slug']} is missing its display title")
        claimed_matrix.add(entry['matrix_slug'])
        claimed_games.add(entry['game_slug'])
    require(13 <= len(claimed) <= len(rows), f'expected at least 13 completed shooters and at most {len(rows)} mapped rows, found {len(claimed)}')
    generated = set()
    for row in rows:
        slug = row['slug']
        if slug in claimed_matrix:
            continue
        design = designs_by_prototype.get(slug + '/index.html')
        if not design:
            require(not (ROOT / 'apps' / slug / 'index.html').exists(), f'{slug} exists but is not registered')
            continue
        idea = ideas_by_id.get(design['idea_id'])
        require(idea is not None and 'gene.' + row['perspective'] in idea['gene_refs'], f'{slug} has an invalid perspective gene')
        config_path = ROOT / 'apps' / slug / 'game.json'
        require(config_path.is_file(), f'{slug} is missing game.json')
        config = json.loads(config_path.read_text())
        require(set(config) == EXPECTED_FIELDS, f'{slug} game.json fields differ from matrix schema')
        require(all(config[key] == row[key] for key in EXPECTED_FIELDS if key != 'title'), f'{slug} game.json differs from its matrix row')
        require(isinstance(config['title'], str) and config['title'].strip(), f'{slug} is missing its display title')
        generated.add(slug)
    built = len(claimed) + len(generated)
    print(f'OK: {len(rows)} unique matrix combinations; {built}/300 shooters complete ({len(claimed)} mapped rows, {len(generated)} additional registrations), {len(rows)-built} remaining')

if __name__ == '__main__':
    main()
