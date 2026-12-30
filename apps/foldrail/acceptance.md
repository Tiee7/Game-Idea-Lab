# 折轨断锋 · 逐款验收

制作编号：#97 · 主分类：砍杀 · 游戏厅标签：动作 / 策略 · 验收日期：2026-12-30 · 状态：已验收，公开可玩。

## 当前实现

- 固定 16 维组合登记在 `spec.json`。这是回合制 3D 工业近战：修复断轨会封闭炉芯进线，却把敌机导进外环；玩家须在守货心、绕盾机、节省铆钉弹和完成闭环巡线之间做选择。
- 三章线路从 12 站扩至 14、16 站，分别要求 4、6、8 次击毁。完整胜利还要接通道岔、走完闭环并保住货心与车体。
- Three.js 绘制轨道、检修车、炉芯货车和敌机；WebGL 不可用时有 2D 战术图降级。进度保存在本机浏览器。
- 两张实机图由 Chromium 按实际操作捕获，展示开局威胁与修线后射击；封面由第一张实机图生成，见 [#1](../shots/foldrail-1.png) 和 [#2](../shots/foldrail-2.png)。

## 已执行检查

- `node --test apps/foldrail.test.mjs apps/series.test.mjs`：13 项通过；规则覆盖非法行驶、道岔封线与分流、弧刃、背击、铆钉枪、闭环胜利、失败与三章可复现通关策略。
- `python apps/foldrail/smoke.py`：桌面与触屏 Chromium 验证 WebGL 开局、行驶、修线、射击、暂停、375px 触控，以及 320、375、768、1280px 横向布局。
- `python apps/portrait_smoke.py foldrail`：320、375、430px 竖屏返回入口和全屏触控热区均至少 44px，画面位置与横向溢出通过。
- `python apps/series_smoke.py foldrail`：游戏厅目录、16 维组合、两张截图、撤回、选择与返回档案通过。
- `python apps/arcade_smoke.py`：本地游戏厅目录、分类筛选、收藏、截图浏览、关卡与白俄罗斯方块商店流程通过。
- `python apps/arcade_smoke.py --public`：公开游戏厅目录、分类筛选、收藏、截图、组合台返回、海岛战役和白俄罗斯方块无尽模式/18 行炸弹流程通过。
- 公网 Chromium 直接打开本作：HTTP 200；修线、铆钉射击、暂停与 375px 触控通过；320、375、430、768、1280px 无横向溢出，返回热区不小于 44px，无页面异常。
- `python apps/capture.py foldrail` 与 `node tools/covers.mjs`：两张真实游玩图和 WebP 封面生成成功。
- `node tools/engines/pack.mjs /workspace/Game-Idea-Lab-300-offline.html` 构建收录 101 款的离线包；`python tools/offline_smoke.py /workspace/Game-Idea-Lab-300-offline.html foldrail` 断网启动 Foldrail 与组合台返回流程通过。
- `node --test apps/*.test.mjs`：全仓 438 项通过；`python -m unittest discover -s apps`：4 项通过；`python apps/check.py` 与 `node tools/production300.mjs` 通过。
- GitHub Actions CI `52770773650` 与 Pages 部署 `52770771042` 成功；公开游戏厅和本作入口已发布。
- 进度更新为 97/300，分类覆盖与配额报告由 `node tools/production300.mjs --write` 生成。

## 验收边界

- 已发布入口：[折轨断锋](https://tiee7.github.io/Game-Idea-Lab/apps/foldrail/)；游戏厅目录与公开 Pages 版本均通过 Chromium 验证。
- 实体手机和真人试玩尚未执行；当前记录不声称真实设备帧率或主观乐趣已验证。
