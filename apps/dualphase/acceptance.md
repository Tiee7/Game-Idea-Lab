# #115 · 双相工域验收

## 结论

本地与 GitHub Pages 公开入口均已验收，可计入 300 款配额。固定组合由 `node tools/production300.mjs --draw 115` 复现；独立玩法、完整规则、游戏厅入口、两张实机截图和本记录齐备。

## 游戏规则与操作

- 黑白相位决定工网站点之间哪些轨道连通。每轮最多执行两条有效指令；领航员、运料机和守炉机各负责越子拆巡检机 / 闪避与转相、回收熔芯 / 加工护幕、保护炉心。
- 监工会提前标出目标站和倒数。玩家可在末拍把被瞄准单位移到相邻空站躲过冲击，也能让邻近岗位反制。护幕会吸收一次命中；炉心失守则失败，检查点重试会保留已清区域与关键记录。
- 四个固定区域逐步扩张并增加装甲。相位钥匙可开启旧区封存库；打通第四区获胜。游戏不宣称每局随机。
- 桌面：1 / 2 / 3 选单位，M 移动，J 越子，D 闪避，E 切相，Q 读取，H 搬运，F 加工，G 架盾，K 反制，P 暂停，R 重开。手机点选单位、指令和地图站点。

## 执行证据

- `node --test apps/dualphase.test.mjs`：14/14 通过，覆盖相位连通、两指令轮转、越子拆除、末拍闪避、搬运、护幕、反制、检查点和四区终局。
- `node --test apps/*.test.mjs`：652/652 通过；`python apps/check.py`、`node tools/production300.mjs --write` 与相关数据结构检查通过。
- `python apps/dualphase/smoke.py` 与 `python apps/dualphase/smoke.py --public` 均通过：375px 触屏架盾、越子、末拍闪避、存档续接和重开；桌面 Chromium 实际打通黑白交替路线与完整四区战役。页面没有浏览器运行错误。
- `python apps/portrait_smoke.py dualphase` 检查 320px 手机竖屏和至少 44px 全屏触控目标；`python apps/series_smoke.py dualphase` 检查游戏厅、截图、原型、组合台和创意档案之间往返及 16 维回填。
- `python apps/arcade_smoke.py --public` 通过公开目录、分类筛选、收藏、截图和白俄罗斯方块无尽模式 / 18 行炸弹商店回归。另从公开游戏厅搜索《双相工域》、点击卡片并在 375px 触屏视口启动成功。
- 离线包 `node tools/engines/pack.mjs /tmp/Game-Idea-Lab-115.html` 收录 119 款；`python tools/offline_smoke.py /tmp/Game-Idea-Lab-115.html dualphase` 通过断网启动、操作、组合台与工作室回程。
- 两张真实游戏画面为[工网初区](../shots/dualphase-1.png)和[黑轨岔站](../shots/dualphase-2.png)，封面为 `apps/covers/dualphase.webp`。
- GitHub CI [52907749831](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52907749831) 与 Pages 部署 [52907748542](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52907748542) 成功。公开试玩入口：[双相工域](https://tiee7.github.io/Game-Idea-Lab/apps/dualphase/)。

## 测试边界

尚未在实体手机、独立 GPU 或真人试玩中验证；自动路线通过说明该固定战役可完成，不代表已证明平衡性或玩家趣味。玩法为单人，不包含公网联机。
