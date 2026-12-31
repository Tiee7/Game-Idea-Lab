# 300 款游戏制作配额与进度

目标：300 款不同玩法，覆盖 76 个主要分类。当前已验收 120/300，分类覆盖 75/76；另有 2 款制作中。

## 可复现规则

- 固定基线：50 款已发布作品。配额只按这份基线计算一次，之后新增验收不会改写分类目标。
- 每个分类至少 3 款；目标余量按基线作品数从少到多分配，同数按 genes/catalog.json 的分类顺序，直到总配额恰好为 300。
- 新组合种子为 `Game-Idea-Lab-production-300-v1/编号/尝试次数`。固定编号可复现完整 16 维；登记后的策划和 spec.json 保存实际采用的组合。
- 只有有独立玩法、规则、可玩入口、两张实机截图和验收记录的作品才进入已验收统计。制作中作品不会计入。
- 复算并更新本文：`node tools/production300.mjs --write`；复现任一组合：`node tools/production300.mjs --draw 编号`。

## 分类账

| 分类 ID | 主要分类 | 配额 | 已验收 | 尚缺 |
|---|---|---:|---:|---:|
| `gene.puzzle` | 推理解谜 | 3 | 2 | 1 |
| `gene.strategy` | 战术策略 | 4 | 2 | 2 |
| `gene.race` | 竞速 | 4 | 2 | 2 |
| `gene.defense` | 据点防守 | 4 | 4 | 0 |
| `gene.simulation` | 经营模拟 | 4 | 2 | 2 |
| `gene.fps` | 第一人称射击 | 4 | 3 | 1 |
| `gene.tps` | 第三人称射击 | 4 | 4 | 0 |
| `gene.tactical` | 战术射击 | 4 | 4 | 0 |
| `gene.hero` | 英雄射击 | 4 | 3 | 1 |
| `gene.extraction` | 撤离射击 | 4 | 3 | 1 |
| `gene.br` | 大逃杀 | 4 | 2 | 2 |
| `gene.topdown` | 俯视射击 | 4 | 2 | 2 |
| `gene.bullet` | 弹幕射击 | 4 | 2 | 2 |
| `gene.action` | 动作 | 4 | 2 | 2 |
| `gene.adventure` | 冒险 | 4 | 2 | 2 |
| `gene.platform` | 平台跳跃 | 4 | 2 | 2 |
| `gene.metroid` | 类银河战士恶魔城 | 4 | 2 | 2 |
| `gene.souls` | 类魂动作 | 4 | 2 | 2 |
| `gene.fight` | 格斗 | 4 | 2 | 2 |
| `gene.beat` | 清版动作 | 4 | 2 | 2 |
| `gene.slash` | 砍杀 | 4 | 2 | 2 |
| `gene.stealth` | 潜行 | 4 | 2 | 2 |
| `gene.rpg` | 角色扮演 | 4 | 2 | 2 |
| `gene.arpg` | 动作角色扮演 | 4 | 1 | 3 |
| `gene.jrpg` | 日式角色扮演 | 4 | 1 | 3 |
| `gene.srpg` | 战棋 | 4 | 1 | 3 |
| `gene.mmorpg` | 大型多人在线角色扮演 | 4 | 1 | 3 |
| `gene.dungeon` | 地牢探索 | 4 | 1 | 3 |
| `gene.creature` | 宠物收集 | 4 | 1 | 3 |
| `gene.rts` | 即时战略 | 4 | 1 | 3 |
| `gene.tbs` | 回合制策略 | 4 | 1 | 3 |
| `gene.moba` | 多人在线战术竞技 | 4 | 0 | 4 |
| `gene.td` | 塔防 | 4 | 1 | 3 |
| `gene.fourx` | 4X策略 | 4 | 1 | 3 |
| `gene.grand` | 大战略 | 4 | 1 | 3 |
| `gene.auto` | 自走棋 | 4 | 1 | 3 |
| `gene.open` | 开放世界 | 4 | 1 | 3 |
| `gene.sandbox` | 沙盒 | 4 | 1 | 3 |
| `gene.survival` | 生存 | 4 | 3 | 1 |
| `gene.craft` | 生存建造 | 4 | 1 | 3 |
| `gene.rogue` | 肉鸽地牢 | 4 | 1 | 3 |
| `gene.lite` | 轻度肉鸽 | 4 | 1 | 3 |
| `gene.survivors` | 幸存者类 | 4 | 3 | 1 |
| `gene.farm` | 农场模拟 | 4 | 1 | 3 |
| `gene.life` | 生活模拟 | 4 | 1 | 3 |
| `gene.city` | 城市建设 | 4 | 1 | 3 |
| `gene.colony` | 殖民地模拟 | 4 | 1 | 3 |
| `gene.resource` | 资源管理 | 4 | 1 | 3 |
| `gene.automation` | 自动化工厂 | 4 | 1 | 3 |
| `gene.transport` | 运输模拟 | 4 | 1 | 3 |
| `gene.flight` | 飞行模拟 | 4 | 4 | 0 |
| `gene.driving` | 驾驶模拟 | 4 | 2 | 2 |
| `gene.card` | 卡牌对战 | 4 | 1 | 3 |
| `gene.deck` | 牌组构筑 | 4 | 1 | 3 |
| `gene.tcg` | 集换式卡牌 | 4 | 1 | 3 |
| `gene.tabletop` | 桌面游戏 | 4 | 1 | 3 |
| `gene.physics` | 物理解谜 | 4 | 1 | 3 |
| `gene.point` | 点击解谜 | 4 | 1 | 3 |
| `gene.match` | 三消 | 4 | 1 | 3 |
| `gene.blocks` | 下落方块 | 4 | 1 | 3 |
| `gene.narrative` | 互动叙事 | 4 | 1 | 3 |
| `gene.vn` | 视觉小说 | 4 | 1 | 3 |
| `gene.detective` | 侦探推理 | 4 | 1 | 3 |
| `gene.horror` | 生存恐怖 | 4 | 1 | 3 |
| `gene.psych` | 心理恐怖 | 4 | 1 | 3 |
| `gene.sport` | 体育竞技 | 4 | 1 | 3 |
| `gene.football` | 足球 | 4 | 1 | 3 |
| `gene.vehicle` | 载具战斗 | 4 | 4 | 0 |
| `gene.rhythm` | 音乐节奏 | 4 | 1 | 3 |
| `gene.runner` | 跑酷 | 4 | 1 | 3 |
| `gene.idle` | 放置增量 | 4 | 1 | 3 |
| `gene.social` | 社交推理 | 4 | 1 | 3 |
| `gene.party` | 派对游戏 | 4 | 1 | 3 |
| `gene.coop` | 多人合作 | 3 | 1 | 2 |
| `gene.third-person-action` | 第三人称动作 | 3 | 2 | 1 |
| `gene.action-roguelike` | 肉鸽动作 | 3 | 2 | 1 |

## 制作队列

- 制作中：双极环域（gdd.bipolar，多人在线战术竞技）。
- 制作中：炉脉巡者（gdd.furnace-ward，动作角色扮演）。
- 下一空位：#123 日式角色扮演（`gene.jrpg`）。
- 尚未达配额的分类按当前完成数优先为：多人在线战术竞技、动作角色扮演、日式角色扮演、战棋、大型多人在线角色扮演、地牢探索、宠物收集、即时战略、回合制策略、塔防、4X策略、大战略。

## 验收底线

1. 玩法循环与既有作品实质不同，策划写清选择、代价、胜负和重玩理由。
2. 16 维来源可复现，页面从游戏厅进入后可操作并返回；移动端触控和布局可用。
3. 单测覆盖适用规则，浏览器烟测覆盖胜负、暂停、重试和关键输入；多人标签须核对双端状态。
4. 两张真实游玩画面、应用级验收记录、组合台往返与离线包检查齐备。
5. 验收记录只写实际执行的检查；未测真人体验、异设备直连或实体机帧率不作通过声明。
