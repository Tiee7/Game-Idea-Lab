# 0011 统一游戏厅主分类与升级登记脚本

2026-12-29 · 降低社区与后续迭代的维护摩擦，同时收口游戏厅中过度分散的分类标签。

## 问题

1. **登记工具只认旧抽签池**：[tools/register.mjs](../tools/register.mjs) 过去只接受 `ideas/draws.json` 的随机编号，无法登记已有的 `parent_ids` 演化提案（如 `idea.reef-glide`、`idea.reef-draft`、`idea.reef-parry`）或社区通过 [tools/scaffold.mjs](../tools/scaffold.mjs) 创建的新原型。
2. **游戏厅标签碎片化**：51 款作品产生了 **60 个 `arcade.categories` 标签**，大量近义项与单游戏标签（如 `体育`/`体育竞技`/`足球`、`消除`/`三消`/`下落方块`、`肉鸽`/`轻度肉鸽`/`肉鸽地牢`/`地牢探索`、`卡牌`/`卡牌对战`/`集换式卡牌`）削弱了筛选价值。

## 决策

1. **升级 `tools/register.mjs` 支持三种登记模式**（并增加 `--dry-run` 预演模式）：
   - **已有创意模式**：`spec.json` 指定 `idea_id`（或存在同名 `idea.<slug>`），复用已有 `idea` 记录及其 `parent_ids` / `evaluation` / `version`，避免重复创建创意对象。
   - **演化/自建模式**：`spec.json` 提供 `parent_ids`（0–2 个合法 `idea.*`）与可选 `genes`/`custom`；单亲且省略 `genes` 时默认继承父级维度，校验无冲突且无环后同时写入 `idea.<slug>` 与 `gdd.<slug>`。
   - **旧抽签兼容模式**：保留 `draw` 编号登记路径，完全兼容既有 44 款抽签作品。
2. **将游戏厅主分类从 60 个收敛到 13 个规范主类**，每个分类至少包含 3 款作品，并通过 [taxonomy/design.schema.json](../taxonomy/design.schema.json) 的 `enum` 持续校验：
   - `策略`、`解谜`、`动作`、`经营`、`竞速体育`、`射击`、`肉鸽`、`卡牌`、`节奏`、`合作`、`生存`、`叙事`、`消除`
   - 映射关系同步写入 `ideas/designs.json` 及对应 `apps/*/spec.json`（保证 `apps/series.test.mjs` 一致性）。细分玩法关键词仍保留在标题、模式与 `pitch` 文案中，不影响搜索。
   - 顶部快捷筛选保持 `全部 / 解谜 / 动作 / 策略 / 射击 / 更多`，点击「更多」后可从其余规范主类中直接筛选。
