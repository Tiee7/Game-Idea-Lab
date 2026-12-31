# #123 纸月灯航 · 逐款验收

## 结论

**已验收，计入 122/300。** 从公开游戏厅搜索「纸月灯航」并进入，即可启动四卷十二波战役：<https://tiee7.github.io/Game-Idea-Lab/apps/paper-moon/>。固定组合由 `node tools/production300.mjs --draw 123` 复现。

## 玩法与规则

月舟驾驶员在黑白二元星网中独自守护归航灯城。每轮两道命令；翻转一座灯站会同时翻转上下左右相邻站，改变移动和射击网络。恢复环绕灯城的白相位闭环会阻断敌人直达核心并生成护幕，但星线也随之改写。玩家要在行驶、闭环、读兆显形、沿亮线月针射击、折符护灯和月泉补给之间选择。地图按四卷从 5×5 扩张到 11×11，每卷三波，三次卷间选择永久改装。

完整胜负条件、行动经济、资源、敌人最短路径、困航缓冲、存档和输入写在 [spec.json](spec.json)。它与既有《黑炉白轨》的多人三人小队和双轨命令系统不同：本作使用单驾驶员、二元星网、五站十字翻相和闭环护城。

## 验收证据

- `node --test apps/paper-moon.test.mjs`：13 项玩法规则测试通过。
- `node --test apps/*.test.mjs`：750 项全仓 Node 测试通过；`python -m unittest discover -s apps`：4 项 Python 测试通过；`python apps/check.py` 与 `node tools/production300.mjs --write` 数据、引用和配额检查通过。
- `python apps/paper-moon/smoke.py` 与 `--public`：本机及公开页通过五档宽度、移动触控、闭环、读兆、射击、暂停、续战、重开和返回。
- `python apps/paper-moon/campaign_smoke.py` 与 `--public`：从实际浏览器按钮完成固定十二波；灯城耐久 5/5，完成三次改装。
- `python apps/series_smoke.py paper-moon` 与 `python apps/series_smoke.py --public paper-moon`：从本机及公开游戏厅卡片进入，核对两张截图、组合台 16 维回填、撤销、档案与返回大厅。
- `python apps/portrait_smoke.py paper-moon`：320、375、430px 竖屏导航和触控目标通过；127 款单文件包构建后，`python tools/offline_smoke.py /tmp/Game-Idea-Lab-paper-moon.html paper-moon` 断网启动和返回通过。
- [实机图 1：启航星图](../shots/paper-moon-1.png) 与 [实机图 2：读兆显形墨影](../shots/paper-moon-2.png) 来自 Chromium 实际操作；[封面](../covers/paper-moon.webp)由实机图制作。

发布提交 `07def11` 已推送 `main`。GitHub CI `52968551720` 和 Pages 部署 `52968550038` 均成功；公开入口、游戏厅回程和固定战役路线已复验。

## 未覆盖范围

没有进行真人可用性访谈、实体手机测试、读屏器测试或跨 GPU 性能测量。该作品完成后，分类配额仍为 75/76；唯一未覆盖分类由制作中的 #106《双极环域》代表。
