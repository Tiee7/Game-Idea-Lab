# 风链群岛 · 逐款验收

制作编号：#96 · 主分类：清版动作 · 游戏厅标签：动作 / 策略 · 状态：已验收，公开可玩

## 当前实现

- 由 #96 固定抽签组合生成：清版动作、惯性滑行、放置、单人演算、有限步数、建立连接、边界扩张、无步可走、奇幻世界、驾驶者、群岛、守护、紧张感、黑白对照、波次推进、短局。
- Phaser 2D 绘制夜空浮岛、灯塔、黑白风帆艇、敌船航路与发光风链；场景与规则代码不依赖外网素材。
- 三波分别为 7×7、9×7、9×9；每波有限预算，清波后可增加风链或修复灯塔。

## 已执行检查

- node --test apps/windchain.test.mjs：7 项规则测试通过，覆盖滑行、放链、黑白伤害、风障、波间升级、保存与重开；固定三波均通过预算内获胜路径搜索。
- python apps/windchain/smoke.py：Chromium 在桌面与 320、375、430、768、1280px 视口通过；768px 和 1280px 操作完整三波获胜，触屏视口验证桥接、战斗、升级、暂停、续存、重开和横向溢出。
- python apps/portrait_smoke.py windchain：返回、全屏触控面积、画面位置与 320、375、430px 横向溢出检查通过。
- python apps/capture.py windchain：两张游戏厅图由实际运行画面和指定操作捕获，未合成；封面从第一张实机图生成。
- python apps/series_smoke.py windchain：游戏厅记录、16 维回填、两张截图、撤销、筛选与档案检查通过。
- python apps/arcade_smoke.py：100 款游戏厅目录、白俄罗斯方块商店流程和返回路径通过。
- python apps/arcade_smoke.py --public：公开游戏厅目录、筛选、截图、游戏入口、白俄罗斯方块无尽模式与 18 行炸弹流程通过；公开风链群岛在 Chromium 返回 HTTP 200，起航并铺链后状态正常、无页面异常。
- node tools/engines/pack.mjs 构建离线版，收录 100 个游戏入口；python tools/offline_smoke.py 对 100 款入口、组合台与返回流程逐个启动通过。
- 全仓 node --test apps/*.test.mjs：427 项通过；python -m unittest discover -s apps：4 项通过；python apps/check.py 与 node tools/production300.mjs 通过。

## 验收边界

- 已登记并发布到 GitHub Pages： https://tiee7.github.io/Game-Idea-Lab/apps/windchain/ 。
- 本地浏览器、触屏模拟、完整三波战役、公网启动与离线启动均已验证；实体手机与真人试玩尚未执行，不据此推断真实设备帧率或主观乐趣评分。
