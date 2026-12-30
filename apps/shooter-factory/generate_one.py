#!/usr/bin/env python3
"""List or generate exactly one playable entry from the shooter matrix.

Without --slug this command only prints the next available matrix row. Passing
--slug writes one wrapper and appends its idea, design, and claim records. The
declared screenshot path is an instruction for a later capture step; this
helper never creates images.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
FACTORY = ROOT / 'apps' / 'shooter-factory'
MATRIX_PATH = FACTORY / 'matrix.json'
CLAIMED_PATH = FACTORY / 'claimed.json'
IDEAS_PATH = ROOT / 'ideas' / 'catalog.json'
DESIGNS_PATH = ROOT / 'ideas' / 'designs.json'

PERSPECTIVES = {'fps': '第一视角', 'tps': '肩后视角'}
WORLDS = {'dock': '盐港', 'orbital': '轨道站', 'foundry': '铸炉', 'ice': '冰原', 'temple': '古庙'}
MECHANICS = {
    'echo': ('回声扫描', '发出回声脉冲，短暂显形敌人；射击也会暴露你的位置'),
    'phase': ('相位切换', '短时进入相位状态避开来袭攻击，再切回实体状态承担交火风险'),
    'wind': ('风偏射击', '持续变化的侧风会推偏弹道，主动反转风向来重新校准准星'),
    'pressure': ('压力阀控', '连续射击蓄积压力，达到阈值后释放近距冲击并清空压力槽'),
    'cover': ('掩体推进', '躲进掩体可大幅降低来袭伤害，但更窄的射击窗口会增加失准'),
    'salvage': ('战场回收', '从补给点回收弹药与装甲；击破目标也会返还少量弹药')
}
OBJECTIVES = {
    'clear': ('清场', '逐波清除全部敌人'),
    'survive': ('生存', '在倒计时结束前维持自身装甲'),
    'protect': ('守护', '压制攻击者并让任务资产撑过防守时限'),
    'collect': ('收集', '同时沿左右和纵深移动，逐个穿过补给缓存'),
    'extract': ('撤离', '先削减巡逻队人数，待出口开启后及时抵达撤离门')
}


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding='utf-8'))


def write_json(path: Path, value: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def display_title(row: dict[str, Any]) -> str:
    """Stable Chinese library title derived only from the matrix dimensions."""
    try:
        return '·'.join((PERSPECTIVES[row['perspective']], WORLDS[row['world']],
                         MECHANICS[row['mechanic']][0], OBJECTIVES[row['objective']][0]))
    except KeyError as exc:
        raise ValueError(f'unsupported matrix dimension: {exc.args[0]}') from exc


def build_idea(row: dict[str, Any]) -> dict[str, Any]:
    title = display_title(row)
    mechanic_name, mechanic_rule = MECHANICS[row['mechanic']]
    objective_name, objective_rule = OBJECTIVES[row['objective']]
    perspective = PERSPECTIVES[row['perspective']]
    world = WORLDS[row['world']]
    if row['objective'] == 'clear':
        target = f"在 {row['waves']} 波中逐波清除每名敌人"
    elif row['objective'] == 'survive':
        target = f"在 {row['duration']} 秒倒计时中保住装甲"
    elif row['objective'] == 'protect':
        target = f"防守任务资产直到 {row['duration']} 秒时限结束"
    elif row['objective'] == 'collect':
        target = f"沿左右与纵深路线穿过全部 {row['goalCount']} 个补给缓存"
    else:
        target = f"削减巡逻队并在 {row['duration']} 秒窗口内进入撤离门"
    description = (f"在{world}的{perspective}遭遇战中，{mechanic_rule}；玩家需要{target}。"
                   f"核心取舍是：{row['tradeoff']}")
    return {
        'id': f"idea.{row['slug']}", 'kind': 'idea', 'schema_version': 1, 'version': 1,
        'title': title, 'description': description, 'status': 'active', 'license': 'reserved',
        'sources': [], 'relations': [], 'gene_refs': list(row['gene_refs']), 'parent_ids': [],
        'evaluation': None, 'custom': {}
    }


def build_design(row: dict[str, Any]) -> dict[str, Any]:
    title = display_title(row)
    mechanic_name, mechanic_rule = MECHANICS[row['mechanic']]
    objective_name, objective_rule = OBJECTIVES[row['objective']]
    perspective = PERSPECTIVES[row['perspective']]
    camera_mode = 'FPS · 第一人称' if row['perspective'] == 'fps' else 'TPS · 第三人称'
    world = WORLDS[row['world']]
    slug = row['slug']
    target_line = {
        'clear': f"清完 {row['waves']} 波、共 {row['enemyCount']} 名敌人后获胜。",
        'survive': f"在 {row['duration']} 秒内维持装甲大于零即获胜。",
        'protect': f"在 {row['duration']} 秒内守住资产；资产耐久归零则失败。",
        'collect': f"触碰 {row['goalCount']} 个补给点即完成收集；每个点都需要对准横向与纵深位置。",
        'extract': f"计时达到任务时限的 72% 且至少削减半数敌人后开启出口；走到出口完成撤离。"
    }[row['objective']]
    rules = (f"{perspective}、{world}场景。{mechanic_rule}。{objective_rule}。"
             f"每局有 {row['enemyCount']} 名敌人；使用 12 发弹匣，R 换弹；清场波次之间自动补满弹匣。"
             f"方向键或 WASD 移动，鼠标拖动调整横向准星，Space 开火，Q 使用特殊能力，P 暂停。")
    risks = (f"容易忽略的选择是如何把特殊能力留给关键窗口：{row['tradeoff']}。"
             f"准星、敌人数、装甲/资产条、弹药和 {mechanic_name} 状态同时显示，让误判的代价可读；"
             f"重试时可改变射击顺序、掩护时机或路线。")
    acceptance = [
        f"启动后呈现{perspective}前向透视场景、{world}色彩环境、准星、武器/角色剪影与可读状态栏。",
        f"触发 {mechanic_name} 后可见其状态变化和实际战斗后果；重新选择时能看到代价或收益改变。",
        target_line,
        "WASD 与方向键可移动，鼠标拖动可调整瞄准，Space 开火，R 换弹，Q 特殊动作，P 暂停；暂停期间模拟停止。"
    ]
    return {
        'id': f'gdd.{slug}', 'schema_version': 1, 'version': 1,
        'idea_id': f'idea.{slug}', 'idea_version': 1, 'title': title,
        'core': f"在{world}{perspective}战场中运用{mechanic_name}，完成{objective_name}目标：{target_line}",
        'loop': f"读取透视场景和任务状态，移动并瞄准威胁或目标，决定何时使用{mechanic_name}，观察敌人/资源/目标条变化，再调整路线与开火节奏。",
        'rules': rules,
        'resources': f"单人浏览器短局；{row['enemyCount']} 名敌人，{row['waves']} 波配置，12 发弹匣，100 点玩家装甲；任务时长 {row['duration']} 秒，目标数 {row['goalCount']}。",
        'outcome': target_line + "失败时可重新开始，并改变目标优先级、移动路线或特殊能力时机。",
        'input': 'WASD/方向键移动；鼠标拖动调整准星；Space 开火；R 换弹；Q 特殊能力；P 暂停；触屏可使用 FIRE、RELOAD、SPECIAL 按钮。',
        'scope': f"单人{perspective}伪 3D Canvas 射击原型，{world}主题由 CSS 和矢量绘制；无第三方素材。读取同目录 game.json 并共享 shooter-factory runtime。",
        'risks': risks,
        'prototype': f'{slug}/index.html',
        'acceptance': acceptance,
        'arcade': {
            'categories': ['射击', '动作'],
            'mode': f"{camera_mode} · {row['waves']} 波配置",
            'pitch': f"在{world}的{perspective}战场中，{mechanic_rule}，再完成{objective_name}。",
            'screens': [
                {
                    'file': f'shots/{slug}-1.png',
                    'caption': f'{title} · 特殊动作触发后的实机画面',
                    'steps': ['#start', '#special']
                },
                {
                    'file': f'shots/{slug}-2.png',
                    'caption': f'{title} · 开火后的实机战斗状态',
                    'steps': ['key:Space']
                }
            ]
        }
    }


def wrapper_html(title: str) -> str:
    safe_title = title.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')
    return (f'<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8">\n'
            f'<meta name="viewport" content="width=device-width,initial-scale=1">\n'
            f'<title>{safe_title}</title></head><body>\n'
            '<div data-shooter-factory></div>\n'
            '<script type="module" src="../shooter-factory/play.js"></script>\n'
            '</body></html>\n')


def existing_design_slugs(designs: list[dict[str, Any]]) -> set[str]:
    return {design['prototype'].split('/', 1)[0] for design in designs
            if isinstance(design.get('prototype'), str) and '/' in design['prototype']}


def next_row(rows: list[dict[str, Any]], claimed: list[dict[str, Any]],
             apps_dir: Path, designs: list[dict[str, Any]]) -> dict[str, Any] | None:
    claimed_rows = {entry['matrix_slug'] for entry in claimed}
    registered = existing_design_slugs(designs)
    for row in rows:
        if row['slug'] in claimed_rows or row['slug'] in registered or (apps_dir / row['slug']).exists():
            continue
        return row
    return None


def validate_records(root: Path, idea: dict[str, Any], design: dict[str, Any]) -> None:
    """Fail before writing if generated records break the repository schemas."""
    try:
        from jsonschema import Draft202012Validator
    except ImportError as exc:
        raise RuntimeError('Install apps/requirements.txt to validate generated records.') from exc
    object_schema = read_json(root / 'taxonomy' / 'object.schema.json')
    design_schema = read_json(root / 'taxonomy' / 'design.schema.json')
    Draft202012Validator(object_schema['$defs']['idea']).validate(idea)
    Draft202012Validator(design_schema).validate(design)


def generate(root: Path, matrix_slug: str) -> dict[str, str]:
    factory = root / 'apps' / 'shooter-factory'
    rows = read_json(factory / 'matrix.json')
    row = next((item for item in rows if item['slug'] == matrix_slug), None)
    if row is None:
        raise ValueError(f'unknown matrix slug: {matrix_slug}')
    ideas_path, designs_path, claimed_path = root / 'ideas/catalog.json', root / 'ideas/designs.json', factory / 'claimed.json'
    ideas, designs, claimed = read_json(ideas_path), read_json(designs_path), read_json(claimed_path)
    app_dir = root / 'apps' / matrix_slug
    if any(item.get('matrix_slug') == matrix_slug for item in claimed) or app_dir.exists() or matrix_slug in existing_design_slugs(designs):
        raise ValueError(f'matrix row is already claimed or game already exists: {matrix_slug}')
    idea, design = build_idea(row), build_design(row)
    validate_records(root, idea, design)
    if any(item.get('id') == idea['id'] for item in ideas):
        raise ValueError(f"idea already exists: {idea['id']}")
    if any(item.get('id') == design['id'] for item in designs):
        raise ValueError(f"design already exists: {design['id']}")

    config = dict(row)
    config['title'] = display_title(row)
    claim = {'matrix_slug': matrix_slug, 'game_slug': matrix_slug,
             'reason': idea['description'], 'title': config['title']}
    # Each invocation registers only this row. No screen image is produced here.
    app_dir.mkdir(parents=True, exist_ok=False)
    (app_dir / 'index.html').write_text(wrapper_html(config['title']), encoding='utf-8')
    write_json(app_dir / 'game.json', config)
    ideas.append(idea)
    designs.append(design)
    claimed.append(claim)
    write_json(ideas_path, ideas)
    write_json(designs_path, designs)
    write_json(claimed_path, claimed)
    return {'slug': matrix_slug, 'title': config['title'], 'idea_id': idea['id'],
            'design_id': design['id'], 'prototype': f'apps/{matrix_slug}/index.html',
            'screenshot': f'apps/shots/{matrix_slug}-1.png (declared, not generated)'}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--slug', help='generate this one matrix row; without it, list the next available row')
    args = parser.parse_args(argv)
    if args.slug:
        try:
            print(json.dumps(generate(ROOT, args.slug), ensure_ascii=False, indent=2))
        except (ValueError, RuntimeError) as exc:
            print(f'error: {exc}', file=sys.stderr)
            return 2
        return 0
    rows = read_json(MATRIX_PATH)
    claimed = read_json(CLAIMED_PATH)
    designs = read_json(DESIGNS_PATH)
    row = next_row(rows, claimed, ROOT / 'apps', designs)
    if row is None:
        print('No unclaimed shooter matrix rows remain.')
    else:
        print(json.dumps(row, ensure_ascii=False, indent=2))
        print(f"\nGenerate exactly this row with: python apps/shooter-factory/generate_one.py --slug {row['slug']}")
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
