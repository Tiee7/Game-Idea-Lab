"""Validate the public JSON catalogues and optional browser exports."""
import json
import sys
from collections import Counter
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[1]
FILES = dict(source='cases/sources', gene='genes/catalog', case='cases/catalog', idea='ideas/catalog')


def read(name):
    return json.loads((ROOT / (name + '.json')).read_text(encoding='utf8'))


def require(ok, message):
    if not ok:
        raise ValueError(message)


def schema(name):
    doc = read('taxonomy/' + name + '.schema')
    Draft202012Validator.check_schema(doc)
    return Draft202012Validator(doc, format_checker=FormatChecker())


def check(data, dimensions):
    schema('dimensions').validate(dimensions)
    schema('reels').validate(read('taxonomy/reels'))
    dims = {d['id'] for d in dimensions}
    require(len(dims) == 16 and set(Counter(d['layer'] for d in dimensions).values()) == {4}, 'layers')
    validator = schema('object')
    index = {}
    for kind, rows in data.items():
        require(isinstance(rows, list), kind)
        for row in rows:
            validator.validate(row)
            key = row['id']
            require(row['kind'] == kind and key not in index, key)
            index[key] = row
    for key, row in index.items():
        refs = row['sources'] + row.get('gene_refs', []) + row.get('parent_ids', [])
        refs += [r['target_id'] for r in row['relations']]
        for ref in refs:
            require(ref != key and ref in index, f'{key} -> {ref}')
        if row['kind'] == 'idea':
            ev = row['evaluation']
            if ev:
                require(sum(ev['weights']) > 0, key)
                total = sum(a*b for a, b in zip(ev['weights'], ev['scores'])) / sum(ev['weights'])
                require(abs(total - ev['total']) <= 0.050001, key)
                for evidence in ev['evidence']:
                    require(evidence in index and (evidence in row['gene_refs'] or
                            set(index[evidence].get('gene_refs', [])) & set(row['gene_refs'])), evidence)
            used = [index[g]['dimension'] for g in row['gene_refs']] + list(row['custom'])
            require(used and len(used) == len(set(used)) and set(used) <= dims, key)
    done = set()

    def visit(key, path):
        require(key not in path, 'cycle: ' + key)
        if key not in done:
            for parent in index[key]['parent_ids']:
                visit(parent, path | {key})
            done.add(key)

    for idea in data['idea']:
        visit(idea['id'], set())
    require({g['dimension'] for g in data['gene']} == dims, 'coverage')
    for gene in data['gene']:
        require(any(gene['id'] in c['gene_refs'] and set(gene['sources']) & set(c['sources'])
                    for c in data['case']), 'no case: ' + gene['id'])
    designs = read('ideas/designs')
    require(len({d['id'] for d in designs}) == len(designs), 'duplicate GDD')
    published = [d['prototype'] for d in designs if d['prototype']]
    pages = {p.relative_to(ROOT / 'apps').as_posix() for p in (ROOT / 'apps').glob('*/index.html')}
    require(len(set(published)) == len(published) and set(published) == pages, 'game index coverage')
    for design in designs:
        check_design(design, index[design['idea_id']])
    return {k: len(v) for k, v in data.items()}


def check_design(design, idea):
    schema('design').validate(design)
    require(idea['kind'] == 'idea' and design['idea_id'] == idea['id']
            and design['idea_version'] == idea['version'], 'GDD target')
    if design['prototype']:
        require((ROOT / 'apps' / design['prototype']).is_file(), 'missing prototype')
        arcade = design['arcade']
        assets = [item['file'] for item in arcade['screens']]
        if 'banner' in arcade:
            assets.append(arcade['banner'])
        require(len(assets) == len(set(assets)), 'duplicate image')
        for asset in assets:
            path = ROOT / 'apps' / asset
            require(path.is_file(), asset)
            with path.open('rb') as image:
                header = image.read(12)
            if path.suffix == '.webp':
                require(header[:4] == b'RIFF' and header[8:] == b'WEBP', asset)
            else:
                require(header.startswith(b'\x89PNG\r\n\x1a\n'), asset)


def check_feedback(rows):
    validator = schema('feedback')
    ideas = {i['id']: i for i in read('ideas/catalog')}
    designs = {d['id']: d for d in read('ideas/designs')}
    require(len({r['id'] for r in rows}) == len(rows), 'duplicate feedback')
    for row in rows:
        validator.validate(row)
        idea, design = ideas[row['idea_id']], designs[row['design_id']]
        check_design(design, idea)
        legacy_tide = design['id'] == 'gdd.tide' and row['design_version'] == 1
        require((legacy_tide or row['design_version'] == design['version'])
                and row['idea_version'] == idea['version'], 'feedback version')
        ev = idea['evaluation']
        require(ev['author'] == 'ai' and row['prediction'] == ev['scores']
                and row['weights'] == ev['weights'] and row['total'] == ev['total'], 'prediction')
        score = sum(a*b for a, b in zip(row['weights'], row['scores'])) / sum(row['weights'])
        require(abs(score - row['observed']) <= 0.050001, 'observed')
        proposal = row['proposal']
        allowed = ([x for x in ev['evidence'] if x.startswith('case.')]
                   if proposal['kind'] == 'case' else idea['gene_refs'])
        require(proposal['target'] in allowed, 'feedback reference')


def load():
    return {kind: read(path) for kind, path in FILES.items()}


if __name__ == '__main__':
    data = load()
    if sys.argv[1:2] == ['--feedback']:
        check_feedback(json.loads(Path(sys.argv[2]).read_text(encoding='utf8')))
        print('Feedback schema and references OK')
        sys.exit(0)
    for path in sys.argv[1:]:
        data['idea'].extend(json.loads(Path(path).read_text(encoding='utf8')))
    print(check(data, read('taxonomy/dimensions')))
