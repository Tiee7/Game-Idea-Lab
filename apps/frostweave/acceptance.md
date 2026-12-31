# 霜庭织誓 · #116 逐款验收

验收日期：2026-12-31

## 玩法与来源

固定 #116 的 16 维组合，主要分类为类魂动作。五波实时战役把读招、闪避与收势反击，和玩家布置的非交叉防线结合起来：守线既挡住视线攻击，也持续产出打断用辉光。每波后的守炉、织光、观星命令改变资源和风险。实战失误会消耗誓火并重试当前波；守住钟炉并击败五波守誓人后结算。

## 已执行检查

- `node --test apps/frostweave.test.mjs`：15 项规则检查通过，覆盖连线相交与端点、辉光、三类攻击防守、资源边界、反击窗口、支援、失败重试、五波通关和存档校验。
- `python apps/frostweave/smoke.py` 与 `python apps/frostweave/smoke.py --public`：本机和 Pages 的 Three.js 场景均启动并进入战斗；两边都用可操作平面视图走通五波、分波支援与终局。两边均检查 320、375、768、1280px 无横向溢出及至少 44px 的触控目标，并操作织线、闪避、暂停、刷新续战。
- 3D 战斗视图的场景启动和进入战斗通过；完整五波自动路线在 `?view=flat` 验证。当前记录不把平面视图通关写成 Three.js 全战役通关。
- `python apps/portrait_smoke.py frostweave`：320、375、430px 竖屏标题栏、全屏目标、战场位置和页面宽度检查通过。
- `python apps/series_smoke.py frostweave`：游戏档案、16 维组合、截图、组合台加载、撤销与档案返回通过。
- `python apps/arcade_smoke.py` 与 `python apps/arcade_smoke.py --public`：目录卡片与游戏厅布局通过；公开整厅回归中的白俄罗斯方块无尽模式、炸弹商店、18 行清除和重开均通过。
- 公开游戏厅中找到《霜庭织誓》卡片，点击后进入 `apps/frostweave/`，默认 Three.js 场景成功开始战斗。
- `python tools/offline_smoke.py /workspace/Game-Idea-Lab-116-offline.html frostweave`：120 款游戏的离线包在断网浏览器中启动本作，回到组合台和工作室的流程通过。
- `python apps/check.py`、`node --test apps/*.test.mjs`（667 项）和 `node tools/production300.mjs` 通过。GitHub Actions CI `52913599677` 与 Pages 部署 `52913597337` 成功。
- `python apps/capture.py frostweave` 通过真实 Chromium 操作生成两张实际画面；已检查首张交锋画面和第二张成功织线画面。

## 限制

全战役路线由浏览器自动化执行，不能证明真人趣味性。实体手机、不同显卡的帧率与 WebGL 全战役连续操作尚未实测。未加入外部模型、纹理、音乐或联网服务。

公开入口：[https://tiee7.github.io/Game-Idea-Lab/apps/frostweave/](https://tiee7.github.io/Game-Idea-Lab/apps/frostweave/)
