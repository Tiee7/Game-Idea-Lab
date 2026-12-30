# 风锚战团 · 验收记录

作品编号：#55 · 主要分类：第三人称射击 · 状态：本地通过 · 尚未发布到在线游戏厅

组合由 `node tools/production300.mjs --draw 55` 固定复现。采用第三人称射击、成组操作、战利品、联机、节拍窗口、纪录、生产、侧风危险、奇幻群岛、指挥、守护、紧张感、路线图、波次和长战役等 16 个维度。

## 玩法与规则

- 肩后视角控制游侠移动和射击；连射积累热量并在过热后进入散热。两支翼阵由统一口令切换集火或守点，后续扩产最多四支。
- 3.2 秒一拍，金色窗口内发出的口令让翼阵齐射加伤；错过窗口仍照常执行。敌人接近信标前出现地面攻击预告，三路航线与侧风也会提前标示。
- 击败敌人掉落合金或辉玻。游侠靠近后自动拾取，背包最多三件；满仓可在附近物资列表选择替换格。
- 每波后可花合金扩充翼阵、花合金和辉玻调校锚弩、用辉玻修复信标，或保留物资。信标五格、游侠护甲三格；任一归零则失败。
- 三座浮岛各三波。完成第九波且信标存活获胜；纪录保存在本机，可重开战役。
- 双人本机房间由房主权威模拟战场；房主控制游侠，同伴调度翼阵并在整备时发出资源选择。验收使用两页 Chromium 和仓库临时房间服务。

## 实际检查

- `node --test apps/windanchor.test.mjs`：10 项规则通过，覆盖节拍奖励、过热、三格拾取替换、资源配方、九波推进、预警风带、敌人攻击预告与信标受击。
- `python apps/windanchor/smoke.py`：桌面移动、集火/守点、320–1280px 无水平溢出、暂停冻结与存档恢复通过；触屏瞄准/射击触控区至少 44 CSS 像素，未发生文字选中。
- `python apps/windanchor/shot_smoke.py`：实际浏览器按住鼠标射击后，热量 HUD 出现变化。
- `python apps/windanchor/wave_smoke.py`：第一波在真实运行中自然结束并进入第二波。
- `python apps/windanchor/team_smoke.py`：两个独立 Chromium 页面完成本机房间配对、房主移动同步、同伴下达翼阵命令、共享暂停与断开后回到单人状态。
- `python apps/series_smoke.py windanchor`：游戏厅相册、16 维组合回填与撤销、档案返回和游戏入口通过。
- `python apps/capture.py windanchor`：从实际浏览器操作重录两张未合成实机图：[雾灯岛首波](../shots/windanchor-1.png)和[翼阵齐射](../shots/windanchor-2.png)。
- `python apps/arcade_smoke.py` 与 `python apps/check.py`：游戏厅回归和 JSON/页面/截图引用校验通过。
- `node --test`：全仓 222 项 Node 测试通过；`node tools/production300.mjs --write`：55/300 已验收、51/76 分类覆盖、配额总和 300。
- `node tools/engines/pack.mjs /tmp/game-lab-55.html` 与 `python tools/offline_smoke.py /tmp/game-lab-55.html`：55 款离线入口逐项断网检查通过。

规则模拟覆盖九波状态推进；浏览器自然通关只验到第一波和第二波入口。没有验证真人乐趣、实体手机/GPU 性能或跨公网设备联机。
