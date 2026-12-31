# #111 潮环泊务 · 逐款验收

主分类按固定抽样登记为经营模拟，完整 16 维由 `node tools/production300.mjs --draw 111` 复现并保存在 [spec.json](spec.json)。玩家在扩张环港里分配扫描、转环、派船、架罩和争货工单；要兼顾最短航程、风暴预告、竞争船长和返回出口所需工票。

## 玩法与实现

- 单人三段经营战役。环港依次为 8、10、12 个泊位，回收配额为 2、3、4 件浮货。固定种子生成隐藏浮货、碎片雷、工票箱与竞争船长位置。
- 派船沿圆环最短路线移动，按航程格数消耗工票并自动揭示目标；扫描提前揭示、转环改变货位、架罩吸收一次冲击。对手每三次有效工单前进一步并抢货，玩家可用两张工票夺回其所在泊位上的货物。
- 风暴每次操作前公开目标泊位。到达时先消耗护罩，否则损伤船体。船体、剩余工票或可用浮货不足配额会清楚结束班次。带够浮货回 A 出口并使用最后一张工票也能安全撤离。
- 每段成功后选择修复船体、增加两张工票或补充护罩。战役按次保存到当前浏览器；刷新后停在暂停状态续接。Phaser 3 绘制线框环港，触屏与桌面使用同一组泊位和工单控件。
- [开班态势](../shots/tidal-harbor-1.png)和[扫描 / 架罩后的状态](../shots/tidal-harbor-2.png)由实际页面操作截取；[游戏厅封面](../covers/tidal-harbor.webp)从首张实机图生成。

## 已执行检查

| 检查项 | 结果 | 证据 |
|---|---|---|
| 固定抽签与登记 | 通过 | `node tools/production300.mjs --draw 111` 与 spec 中的 16 维顺序一致；`python apps/check.py` 校验 107 个来源、148 个基因、106 个案例与 124 份创意。 |
| 规则边界 | 通过 | `node --test apps/tidal-harbor.test.mjs`：9 项覆盖固定环图、揭示、最短航程、同步转环、风暴、对手夺货 / 争回、护罩、最后工票撤离、段间整备和三波胜利路线。 |
| 本机与公开浏览器 | 通过 | `python apps/tidal-harbor/smoke.py` 与 `python apps/tidal-harbor/smoke.py --public` 检查 375px 触屏和 1280px 桌面、Phaser 画布、扫描、派船、暂停和刷新续接；两端均通过 17 道实际页面工单完成三段，护送 9 件浮货并保有 1 点船体。 |
| 游戏厅、组合台与竖屏 | 通过 | `python apps/arcade_smoke.py --public` 核对公开目录、封面和入口，并回归白俄罗斯方块炸弹商店；`python apps/series_smoke.py tidal-harbor` 验证入口、组合回填与档案返回；`python apps/portrait_smoke.py tidal-harbor` 验证 320、375、430px。 |
| 全仓规则回归 | 通过 | `node --test apps/*.test.mjs`：608 项；合并到 `fe37c21` 后的 GitHub CI 规则测试通过。 |
| 实机画面 | 通过 | `python apps/capture.py tidal-harbor` 使用实际页面控件生成两张 PNG；封面由 `node tools/covers.mjs` 从首图生成。 |
| 单文件离线版 | 通过 | `node tools/engines/pack.mjs tidal-harbor-offline-check.html` 收录 115 款，32,022 KiB；`python tools/offline_smoke.py tidal-harbor-offline-check.html tidal-harbor` 验证断网进入、存档续接和工作室返回。 |
| 发布 | 通过 | GitHub [CI](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52881734815) 与 [Pages 部署](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52881733188)成功。公开入口：[潮环泊务](https://tiee7.github.io/Game-Idea-Lab/apps/tidal-harbor/)，也可从[游戏厅](https://tiee7.github.io/Game-Idea-Lab/#games)搜索进入。 |

逐款验收后计入 110/300；主要分类覆盖仍为 75/76，#106《双极环域》继续制作。已验证本机与公开 Chromium 的桌面和触屏模拟；未据此推断实体手机性能或真人体验。
