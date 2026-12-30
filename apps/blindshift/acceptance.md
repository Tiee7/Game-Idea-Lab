# 盲区工序 · 逐款验收

制作编号：#98 · 主分类：潜行 · 游戏厅标签：策略 / 解谜 · 验收日期：2026-12-30 · 状态：已验收，公开可玩。

## 当前实现

- 独立 16 维组合与固定槽位 #98 记录在 [spec.json](spec.json)。这是三班扩张的工业潜入路线游戏：逐格移动、百叶调向、声诱饵与扫描警戒围绕一条不能折返的路线共同结算。
- 三班地图为 5×5 / 2 枚黑匣、6×5 / 3 枚、7×6 / 4 枚。每次有效行动都会前进巡灯；短路可能中警，遮棚能回落警戒，转百叶会花掉行动，单枚诱饵可改写一次扫描落点。
- Three.js 程序生成钢板、栏杆、遮棚、巡检机、扫描光束、发光黑匣与操作员。WebGL 不可用时仍有可点选的二维战术图。进度存于当前浏览器。
- 两张真实浏览器截图依次展示开局扫描与进入遮棚后的地图变化，封面由第一张截图生成，见 [#1](../shots/blindshift-1.png) 和 [#2](../shots/blindshift-2.png)。

## 已执行检查

- `node --test apps/blindshift.test.mjs`：11 项规则通过，覆盖三班扩张、不可折返、目标/撤离、警戒预警与被捕、遮棚、百叶、诱饵、无路失败、重开和完整可复现三班胜利路线；出口行动也推进扫描，暴露在警戒上限时会被捕。
- `node --test apps/*.test.mjs`：全仓 449 项通过。
- `python -m unittest discover -s apps`：4 项通过；`python apps/check.py`：107 来源、148 基因、106 案例、111 创意结构与引用通过；`node tools/production300.mjs`：分类配额校验通过。
- `python apps/blindshift/smoke.py`：Chromium 验证 Three.js 场景与禁用 WebGL 后的可操作二维降级；检查首次行动、控制台百叶、一次性诱饵、暂停、重开、游戏厅返回、无 JavaScript/HTTP 错误和 320、375、430、768、1280px 无横向溢出。
- `python apps/portrait_smoke.py blindshift`：320、375、430px 竖屏布局通过，返回和全屏触控热区宽高均至少 44px。
- `python apps/series_smoke.py blindshift`：目录入口、完整 16 维回填、两张截图、组合撤销和档案返回通过。
- `python apps/arcade_smoke.py` 与 `python apps/arcade_smoke.py --public`：本地和公网游戏厅目录、筛选、收藏、截图浏览与白俄罗斯方块无尽模式、18 行炸弹流程通过。
- `node tools/engines/pack.mjs Game-Idea-Lab.html`：构建包含 102 款、30,125 KiB 的单文件版；`python tools/offline_smoke.py Game-Idea-Lab.html blindshift`：断网进入 #98、组合台返回与工作室流程通过。测试完成后已移除临时离线包。
- `python apps/capture.py blindshift` 与 `node tools/covers.mjs`：两张实机截图与 WebP 封面生成并核对成功。
- 公网 Chromium `python apps/blindshift/smoke.py --public`：Three.js 页面、潜行工具、移动端操作、回游戏厅并定位 #98 卡片通过；入口、截图及封面 HTTP 200。
- GitHub Actions CI `52778252651` 和 Pages 部署 `52778250989` 成功；阶段提交 `8acb6b3` 已发布，公开入口为[盲区工序](https://tiee7.github.io/Game-Idea-Lab/apps/blindshift/)。
- 完成验收后计入 98/300，覆盖 65/76 个主要分类；分类账由 `node tools/production300.mjs --write` 复算。

## 验收边界

- 已在公网游戏厅与直达入口验证可玩、可返回。触屏结果来自 Chromium 设备模拟，未验证实体手机、独立显卡帧率或真实联网环境。
- 尚无授权真人试玩记录；本验收仅证明规则、入口、输入、实机截图、平台兼容与可复现通关，不把主观趣味当作已验证事实。
