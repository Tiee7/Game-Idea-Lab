# 《雾冠炮庭》逐款验收记录

- **制作编号：** #105 · `gdd.mistcrown`
- **主要分类：** 回合制策略 · `gene.tbs`
- **完成日期：** 2026-12-30
- **固定组合：** `node tools/production300.mjs --draw 105`

## 玩法独立性

本作的主要操作是为连续空间中的实体炮位安排回合命令：舵星师每轮转动一座浮岛炮口或建立一次性遮挡链，弦炮手拖动准星发射，守钟人保护核心。它不铺设护航路线、不按航点图行军，也不操作战斗棋盘连通结构。敌方到达时间公开，玩家在炮口射界、遮挡、弹舱、护符和击退配额之间分配命令。

## 规则测试

- `node --test apps/mistcrown.test.mjs`：13 项通过，覆盖固定种子与扩岛、45°转向、±30°射界、准星、具体遮挡岛、星链错接与使用、空射、护幕、核心防守、章节配额、升级、完整胜利和终局拒绝命令。
- `node --test --test-reporter=dot apps/*.test.mjs`：全仓 542 项通过。
- `python -m unittest discover -s apps -p '*test*.py'`：4 项通过。
- `python apps/check.py` 与 `node tools/production300.mjs`：数据引用、目录入口和 76 类配额校验通过。

## 浏览器与公开入口

- `python apps/mistcrown/smoke.py`：从本机游戏厅进入，在触屏滑杆上调准星后暂停并刷新续战，用页面控件完成 3 段、8 座岛、7 次击退的战役；核心未归零；检查新种子重开、五种宽度和空白选择状态。
- `python apps/mistcrown/smoke.py --public`：从 GitHub Pages 游戏厅进入，触屏调整准星并完成同一完整战役；返回游戏厅后从游戏页进入组合台，确认 #105 的 16 维预设并返回目录。
- `python apps/portrait_smoke.py mistcrown`：320×568、375×812、430×932 的返回和全屏触控热区、页面横向溢出及导航流程通过。
- `python apps/capture.py mistcrown`：通过实际控件录得两张不同的战场 PNG；WebP 封面从第一张图编码生成，没有拼贴或合成游戏画面。
- `node tools/engines/pack.mjs /tmp/Game-Idea-Lab-mistcrown.html` 生成 109 款离线包（31,307 KiB）；`python tools/offline_smoke.py /tmp/Game-Idea-Lab-mistcrown.html` 中 109 款入口均能离线打开。
- GitHub Actions CI `52843149927` 与 Pages 部署 `52843146254` 均成功。

## 结论与范围

可玩入口、完整规则、真实截图和适用的技术验收均齐备，计入 300 款进度。自动化通关只证明规则和入口可用，不作为玩家乐趣的结论；玩家手感仍可由实际试玩反馈继续打磨。
