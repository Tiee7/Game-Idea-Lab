# 墨潮护阵 · #118 逐款验收

验收日期：2026-12-31

## 玩法与取舍

固定 #118 的 16 维组合，主要类型为清版动作。它与 #117 的读招格挡、贴身反击不同：本作通过惯性滑行推挤来敌。玩家先看敌序、目标和黑白护色，再预览停点；有限步数下要决定截断信标突袭、调整自己的站位，还是把敌人推过反相砖后靠地形挤压。每岛结束可提高滑行距离、修复信标或增加一次洞察。六岛十八波形成较长战役，信标和守岛者生命让失误有后续代价。

## 已执行检查

- `node --test apps/inkward.test.mjs`：13 项规则测试通过，覆盖固定开局、滑行碰撞预览、同相 / 反相护甲、阻挡挤压、敌序、步数失败、升级、存档校验和完整六岛十八波胜利路线。
- `python apps/inkward/smoke.py` 与 `python apps/inkward/smoke.py --public`：本机和公开 Pages 都从游戏厅卡片启动；检查封面、320 / 375 / 430 / 768 / 1280px 横向溢出、44px 触控目标、触屏拖动、洞察、暂停 / 刷新续接、完整十八波及返回游戏厅。浏览器无页面错误。
- `python apps/series_smoke.py inkward`：组合台预设、16 维回填、撤销、档案入口、游戏厅往返与两张截图登记通过。
- `python apps/arcade_smoke.py --public`：公开游戏厅目录、筛选、收藏、截图查看和白俄罗斯方块移动 / 炸弹商店 / 18 行清除回归通过。
- `python apps/capture.py inkward`：由真实 Chromium 输入生成两张不同局面的实机截图；另生成并核对原创 WebP 封面。
- `node tools/engines/pack.mjs .cache/Game-Idea-Lab-118.html` 与 `python tools/offline_smoke.py .cache/Game-Idea-Lab-118.html inkward`：122 款单文件离线游戏中，本作断网启动、截图步骤操作、组合台 / 工作室返回通过。临时包未纳入仓库。
- `python apps/check.py`、`node tools/production300.mjs --write` 与 `git diff --check`：创意引用、登记、截图、分类账和格式校验通过。
- GitHub CI [52928873613](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52928873613) 与 Pages 部署 [52928871960](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52928871960) 成功。

## 限制

触控使用 Chromium 模拟器，尚未在实体手机、不同 GPU 或慢速设备测量帧率；路线由自动化输入复现，没有真人试玩，因此不据此声称主观趣味已验证。

公开入口：[墨潮护阵](https://tiee7.github.io/Game-Idea-Lab/apps/inkward/)
