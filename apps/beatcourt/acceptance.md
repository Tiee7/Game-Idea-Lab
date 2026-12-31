# 拍界断浪 · #117 逐款验收

验收日期：2026-12-31

## 玩法与取舍

固定 #117 的 16 维组合，主要分类为格斗。它和下落方块的摆放 / 消行循环不同：这是一个逐拍读招、走位和贴身反击的战术对决。对手先公开攻击种类与红色落点；玩家要在踏出攻击线、正面架势挡招和保留位置之间选一项，防守成功后争取在破绽窗口里贴身还击。镜盘能反射来招并改变整行整列危险相位，洞察可提前显示两招；两项能力争用每局有限的专注点。棋盘逐局扩大，比分打平后必须在 9×9 擂台决胜。

## 已执行检查

- `node --test apps/beatcourt.test.mjs`：9 项规则测试通过，覆盖公开攻击、闪避、方向格挡、反击距离和破绽、镜盘反射与危险相位、洞察、输局、三局赛制和存档校验。
- `node --test apps/*.test.mjs`：全仓 676 项 Node 测试通过。
- `python apps/beatcourt/smoke.py`：375px 触控浏览器从首页游戏厅卡片进入本作，完成 5×5 胜局、7×7 败局和 9×9 决胜局；最高分保存、暂停续战通过。320 / 375 / 430 / 768 / 1280px 页面均无横向溢出，四向架势点击目标至少 44px。
- `python apps/portrait_smoke.py beatcourt`：竖屏页签、触控目标、分类检索、滑动和返回位置通过。
- `python apps/series_smoke.py beatcourt`：固定组合、设计记录、两张截图、组合台编辑、撤销和档案回程通过。
- `python apps/arcade_smoke.py`：游戏目录筛选、收藏、截图查看及白俄罗斯方块移动 / 炸弹商店 / 18 行清除 / 重开检查通过。
- `python apps/check.py` 与 `node tools/production300.mjs`：知识引用、创意数据、逐款登记与 300 款分类配额通过。
- `node tools/engines/pack.mjs /workspace/Game-Idea-Lab-117-offline.html` 和 `python tools/offline_smoke.py /workspace/Game-Idea-Lab-117-offline.html beatcourt`：121 款离线包可启动本作，并能往返组合台与工作室。（离线包会在检查后删除，不纳入仓库。）
- `python apps/capture.py beatcourt`：从真实 Chromium 游戏过程生成两张局面截图；已检查闪避和命中状态画面。游戏厅卡片封面为本作原创图。
- 推送后公网 Chromium 检查首页卡片唯一出现、封面加载、进入游戏及第一拍操作通过。GitHub CI `52923358210` 与 Pages 部署 `52923357052` 成功。

## 限制

触控验证使用 Chromium 模拟器，没有在实体手机、不同 GPU 或慢速设备上测帧率。整局路线由浏览器自动操作完成，未进行真人试玩，因此不据此声称真人趣味性已验证。游戏使用 Phaser 3 和本地程序绘图，不依赖在线模型或贴图。

公开入口：[https://tiee7.github.io/Game-Idea-Lab/apps/beatcourt/](https://tiee7.github.io/Game-Idea-Lab/apps/beatcourt/)
