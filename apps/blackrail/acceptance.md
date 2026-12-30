# 黑炉白轨 · 逐款验收

制作编号：#101 · 主分类：日式角色扮演 · 游戏厅标签：策略 / 叙事 · 验收日期：2026-12-30 · 状态：已验收，公开可玩。

## 玩法与实现

- 固定 16 维组合由 `node tools/production300.mjs --draw 101` 复现，完整记录在 [spec.json](spec.json)。每轮按岚、澄、律的顺序各行动一次；岚步进或越过相邻敌影清线，澄护炉或在起点/岔站补压，律推进机车并在固定岔站选线。敌群随后按标出的速度逼近。
- 战役包含四章。白轨放置修复炉心的冷却补片，黑轨安排更多煤箱与合金，也有更多快攻威胁；路线会改变可用蒸汽、修复量、回收材料和敌人压力。章间改装可增加蒸汽、修复炉心或强化炉盾，因此同一关口存在路线与资源取舍。
- Phaser 2D 绘制工业前线、双轨岔桥、炉车、队员、敌影及带方向的移动预告。规则模块与绘制分离；操作进度保存在当前浏览器。两张真实浏览器操作截图为[驶离白炉](../shots/blackrail-1.png)和[越子清除快攻手](../shots/blackrail-2.png)，游戏厅封面由首张实机图生成。

## 已执行检查

- `node --test apps/blackrail.test.mjs`：14 项规则测试通过，覆盖队员行动顺序、轨道图边界、越子落点、护盾、冲击、快攻阻挡、补压、资源拾取、蒸汽耗尽、章间整备和确定性四章胜利路线。
- `python apps/blackrail/smoke.py`：本机 Chromium 通过三角色行动、岔站换线、暂停续战、刷新恢复、五种视口，以及用实际页面按钮完成四章战役并看到胜利结算。
- `python apps/blackrail/smoke.py --public`：从线上首页可见的游戏厅卡片进入本作；公网 Chromium 完成三角色行动、换线、暂停续战、五种视口与四章战役通关，未发现页面运行错误。
- `python apps/series_smoke.py blackrail`、`python apps/portrait_smoke.py blackrail`：组合台、截图、返回路径、手机竖屏和交互目标检查通过。
- `python apps/check.py`：创意和引用结构通过。`node tools/production300.mjs`：分类配额总和与固定编号检查通过。
- `node tools/engines/pack.mjs /tmp/Game-Idea-Lab-101-final.html`：生成 105 款离线游戏厅（30,695 KiB）；全量游戏厅入口与工作室离线检查通过。最后的快攻敌速调整后重新打包，并用 `python tools/offline_smoke.py /tmp/Game-Idea-Lab-101-final.html blackrail` 复查本作断网入口和工作室往返。
- GitHub [CI](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52805936898) 和 [Pages 部署](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52805934550)均通过；公开入口：[黑炉白轨](https://tiee7.github.io/Game-Idea-Lab/apps/blackrail/)。

## 验收边界

胜利策略、实际浏览器操作、公开入口和离线启动均已核验。未记录实体手机/GPU 帧率或真人玩家主观体验；这些检查不作为本次通过依据。
