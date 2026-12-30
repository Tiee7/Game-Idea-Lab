# 黑白熔线 · 逐款验收

作品编号：#66 · 主分类：清版动作 · 游戏厅标签：动作 / 策略 · 验收日期：2026-12-30 · 状态：本地通过，线上检查待部署

## 验收内容

- 本作采用双角色近战与炉台改地形：黑手和白手分别克制同色外甲，切换不耗行动；走位、出击、救援、护架和旋转炉台都会推进敌方节拍。
- 三段厂区从 7×7 扩到 9×7、再扩到 9×9。每段要救出炉工、清除守卫并让双人小队一起撤离。炉台旋转会同步换位墙、热口和轨道标记，非法落点不消耗资源或行动。
- 守卫预告锁定的目标格；队员受护架保护时，本轮所有指向该目标的来袭都会被挡住。击中后的守卫冷却一拍，给玩家切换角色和反击窗口。
- 两张截图由 Chromium 逐步操作游戏后捕获，未合成： [首段敌群与热口](../shots/dualforge-1.png) · [双人推进至炉工附近](../shots/dualforge-2.png)。游戏厅封面为本作定制原创插画 [dualforge.webp](../covers/dualforge.webp)。

## 实际检查

- `node --test apps/dualforge.test.mjs`：11 项规则测试通过，覆盖黑白克制、热口失败、成组护架、救援、旋转置换、三图可达性、升级、胜负、暂停与存档。
- `python apps/dualforge/smoke.py`：Chromium 完整通关三段战役；320、375、430、768、1280px 无横向溢出；救援、颜色战斗、旋转、暂停、重开、刷新续战和触屏移动通过。
- `python apps/capture.py dualforge`：两张实际游戏截图捕获成功。
- `python apps/series_smoke.py dualforge`：游戏厅入口、两张截图、16 维回填、撤销、档案和返回路径通过。
- `python apps/arcade_smoke.py`：76 款本地目录、筛选、收藏、移动导航及《白俄罗斯方块》无尽和 18 行炸弹流程通过。
- `python apps/check.py`：107 条来源、148 个基因、106 个案例、79 份创意的数据检查通过。
- `node --test apps/*.test.mjs`：整仓 364 项通过；`python -m unittest discover -s apps`：4 项通过。
- `node tools/engines/pack.mjs /workspace/Game-Idea-Lab-offline-check.html`：离线单文件收录 76 款，大小 27,426 KiB；断网烟测已启动本作并返回目录。
- `node tools/production300.mjs --draw 66`：复现本作采用的 16 维组合；当前制作账为 65/300 已验收、1 款制作中。

当前证据覆盖本地 Chromium 与断网浏览器模拟。实体手机、实体 GPU 帧率和真人试玩尚未验证；公网检查将在部署后补记。
