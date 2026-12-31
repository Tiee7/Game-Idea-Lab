# #110 棱幕守印 · 逐款验收

固定抽样由 `node tools/production300.mjs --draw 110` 复现，主分类为战术策略；16 维记录在 [spec.json](spec.json)。核心循环是沿格线滑行并搭接相位棱幕，预判镜面斗士的进攻边，在节拍窗口守势或贴身反击。电容、线路覆盖和封路风险会改变建幕与走位顺序；本机存档支持分段继续同一场战役。

## 验收记录

| 检查项 | 结果 | 证据 |
|---|---|---|
| 固定组合与登记 | 通过 | `node tools/production300.mjs --draw 110` 与 `spec.json` 的 16 维顺序一致；`python apps/check.py` 通过，校验 107 个来源、148 个基因、106 个案例及 123 份创意。 |
| 规则边界 | 通过 | `node --test apps/prismwarden.test.mjs`：12 项覆盖种子、滑行、供电、产能、相位、节拍守势、单窗反击、胜负、存档恢复与冲刺。 |
| 手机与浏览器 | 通过 | `python apps/prismwarden/smoke.py`：320、375、740、821、1280px；触屏搭幕、刷新续接、窗口守势、推进下一波、重开和滑行均通过，无页面脚本或资源错误。 |
| 游戏厅与组合台 | 通过 | `python apps/series_smoke.py prismwarden`：目录入口、截图、16 维载入、撤销、预设选择和档案往返通过；`python apps/portrait_smoke.py prismwarden` 的移动版布局检查通过。 |
| 仓库回归与配额 | 通过 | `node --test apps/*.test.mjs`：599 项；`node tools/production300.mjs --write`：109/300，覆盖 75/76，配额总数 300。 |
| 实机截图与封面 | 通过 | `python apps/capture.py prismwarden` 使用游戏内按钮和格位实际操作，生成 [开局截图](../shots/prismwarden-1.png) 与 [守势截图](../shots/prismwarden-2.png)；游戏厅封面从第一张截图生成。 |
| 离线版 | 通过 | `node tools/engines/pack.mjs /tmp/Game-Idea-Lab-prismwarden.html` 打包 114 款游戏；`python tools/offline_smoke.py /tmp/Game-Idea-Lab-prismwarden.html prismwarden` 断网进入、续接入口与返回游戏厅通过。 |
| 公开游戏厅 | 通过 | `python apps/prismwarden/smoke.py --public` 在公开 Pages 上验证五档宽度、触控搭幕、刷新续接和一波守势；`python apps/arcade_smoke.py --public` 核对目录入口列表并完成白俄罗斯方块公开回归。 |
| 自动检查与发布 | 通过 | 完整 GitHub CI 与 Pages 部署成功。 |

逐款验收后计入 109/300，覆盖 75/76 个主要分类；#106《双极环域》仍在制作中。公开试玩入口：[棱幕守印](https://tiee7.github.io/Game-Idea-Lab/apps/prismwarden/)。已验证 Chromium 触控模拟和桌面浏览器，没有以此代替实体设备或真人试玩结论。
