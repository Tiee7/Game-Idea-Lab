# 双曜合围 · 验收记录

作品编号：#53 · 分类：战术策略 · 验收日期：2026-12-30 · 状态：本地通过

## 验收结果

- 玩法与前两款策略/射击作品不同：双车按次轮替；玩家在追击、炉台产能、翻转镜门和修复心火之间分配行动。两条命令后影队推进，战役共三章六波，章间可选强化。
- 棋盘、敌人、路线和车辆均为原创 SVG 绘制，属于 2D 战术棋盘，没有引入 Three.js。拖动车辆和点选车辆后触屏点格均可下令；错过节拍窗不损失行动。
- 镜门会改变双方路线。影队撞上心火后只造成一点伤害并消散；回归测试覆盖此规则。确定性战役模拟使用三组种子完成六波并通关。
- 两名驾驶者按当前回合分别控制日巡车与月巡车。临时双浏览器房间测试覆盖轮次权限、镜门同步、共同暂停、断线和单人续局。
- 实机截图由当前浏览器局面捕获：[白磷峡](../shots/twinward-1.png)、[日月翻相](../shots/twinward-2.png)。

## 实际检查

- `node --test apps/twinward.test.mjs`：13 项规则检查通过，包含三组种子完成六波战役。
- `python apps/twinward/smoke.py`：320–1280 像素布局、拖动、手机触屏点选、节拍奖励、镜门切换、暂停和保存后恢复通过。
- `python apps/twinward/team_smoke.py`：临时双端房间的回合权限、状态同步、暂停、断线和单人续局通过。
- `python apps/series_smoke.py twinward`：目录入口、组合台载入与撤销、截图登记和档案往返通过。
- `python apps/capture.py twinward`：两张真实游玩画面重新捕获。
- `python apps/check.py`：目录与组合数据通过；`node --test --test-reporter=dot apps/*.test.mjs`：全仓库规则测试通过。
- `python apps/arcade_smoke.py`：游戏厅筛选、入口和六关镜像/群岛流程检查通过。
- `node tools/engines/pack.mjs /tmp/Game-Idea-Lab-300.html` 与 `python tools/offline_smoke.py /tmp/Game-Idea-Lab-300.html`：53 款离线包构建完成，逐款断网入口检查通过，包含本作。

本记录来自自动化规则和浏览器检查，不代表真人试玩评价。尚未用真实公网设备验证双端直连，也未在实体手机或不同 GPU 上测帧率。
