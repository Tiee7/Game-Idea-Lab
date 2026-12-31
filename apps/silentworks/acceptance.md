# 静默工坊 · #120 逐款验收

验收日期：2026-12-31

## 玩法与取舍

固定 #120 的 16 维组合。玩家单独潜入四层逐步扩建的工坊，每班可下达三条命令，再由巡逻机按公开路线行动。工件必须按 01→02→03 顺序取齐，回到工位合装核心样件后撤离。玩家需要在绕行、推动隔音幕改变视线、躲进暗格冷却警戒，以及消耗声标转移巡逻之间取舍；拿到样件后还要考虑载荷耐久。每层扩大地图并给出一件永久工装选择，玩家可以优先保住载荷、增加声标或更快重排隔音幕。

## 已执行检查

- `node --test apps/silentworks.test.mjs`：9 项规则测试通过，覆盖固定四层胜利路线、地图可达、工件顺序、隔音幕边界与遮挡、巡逻碰撞、躲藏、声标、永久工装、暂停续接和坏档恢复。
- `python apps/silentworks/smoke.py` 与 `python apps/silentworks/smoke.py --public`：本机和公开 Pages 均从游戏厅进入。Chromium 模拟触屏检查 320 / 375 / 430 / 768 / 1280px 无横向溢出、动作控件至少 44px、取件、推幕、声标、规则说明、暂停刷新续接、组合台预设和返回游戏厅。
- `python apps/series_smoke.py silentworks`：两张不同局面的截图、固定 16 维组合、组合台预设、撤销、档案入口和返回路径通过。
- `python apps/arcade_smoke.py --public`：公开游戏厅目录、卡片封面和可玩入口通过；同时回归《白俄罗斯方块》无尽模式、炸弹商店与清除 18 行。
- `python apps/capture.py silentworks`：以真实 Chromium 操作生成两张不同局面的游戏区域截图。
- `node tools/engines/pack.mjs .cache/Game-Idea-Lab-124.html` 与 `python tools/offline_smoke.py .cache/Game-Idea-Lab-124.html silentworks`：124 款单文件包中的本作可断网启动并返回游戏厅。临时包已删除。
- `python apps/check.py`、`node tools/production300.mjs --write`、`node --test apps/*.test.mjs` 和 `python -m unittest discover -s apps`：创意登记、配额、全仓 713 项 Node 测试和 4 项 Python 测试通过。
- GitHub CI [52938240895](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52938240895) 与 Pages 部署 [52938239178](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52938239178) 成功。

## 限制

触屏流程使用 Chromium 模拟器，未在实体手机或不同 GPU 上测量帧率；自动化固定路线证明规则有可行解，不代表真人趣味已经验证。

公开入口：[静默工坊](https://tiee7.github.io/Game-Idea-Lab/apps/silentworks/)
