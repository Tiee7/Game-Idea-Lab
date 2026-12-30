---
name: build-game
description: 将一次 16 维随机抽样做成有独立玩法、美术和验收证据的可玩游戏，检查游戏厅、组合台与离线包。
---

## 输入

从仓库根目录读取 AGENTS.md、docs/LESSONS.md、decisions/0008-action.md、decisions/0010-reef-focus.md、apps/README.md、taxonomy/dimensions.json 与相应基因的定义。优先从已评估或带 `parent_ids` 的演化提案（如 `ideas/catalog.json` 中的 `idea.reef-*`）或经作者确认的自建提案选题；**不再强制**从 `ideas/draws.json` 盲抽开工。若要新建目录，可先运行 `node tools/scaffold.mjs <slug> --title "游戏名" [--parent idea.<id>] [--category 分类]` 生成规范底座。开工前必须先过 docs/LESSONS.md 的「开工前乐趣门禁」。

## 设计和制作

1. 写明玩家在何时要牺牲什么、怎样从画面读出代价、重玩会做何不同决定。先用键盘和触屏演练一次胜负。锁定主视觉和一个有意思的局面，检查与已入库游戏在动作、目标及空间规则上的实质区别。玩法重复时重做核心决策。
2. 分离确定性规则与表现。三维默认用 Three.js，使用真实几何、正确遮挡、材质、环境光和接触阴影。移动角色须有重心和受击响应，命中判定与瞄具一致。二维按需要用 Phaser 的场景、交互、动画、镜头或粒子。文字与纯界面玩法可优先用语义化 HTML。加载具体作品时才加载其依赖。
3. 建立独立的色彩、空间、材质与动作语言，画面须能辨别敌我、危险、可交互对象和剩余资源。战斗反馈应在输入、命中、失败三个时刻有区别。提供音效开关和视觉替代，避免连续强闪。尊重减少动态效果设置。记录素材来源和授权，保留必要署名。
4. 在 apps/<slug>/ 内提供 index.html、game.js、play.js、spec.json 和其他资源。引用 ../game.css、../sound.js 和本地引擎。图片通过 ../assets.js 的 asset(相对路径) 加载，以便离线打包。页面有 .stage、../../#games 和 ../?preset=<slug>#mix。脚本和首帧完成前不得启用开始按钮。过关、暂停、重试和切后台后均核对计时、声音及输入状态。
5. spec.json 参照 apps/ash/spec.json。300 款队列中的作品先用 `node tools/production300.mjs --draw <编号>` 固定分类与 16 维组合；把抽签号写入 `draw`。已确认的手选组合按 `taxonomy/dimensions.json` 顺序写入完整的 `gene_refs`，并用 `production_slot` 记录预留编号。说明输入、资源、结算顺序、风险与验收。按需要使用真实的关卡、场景和策略变化。不得给未实测的内容标上真人评测结论。

## 交付检查

- 写 apps/<slug>.test.mjs，覆盖可通关路径、失败、最后一步、非法输入和重试等适用场景。建立 apps/<slug>/smoke.py 检查真实键盘或触屏交互、移动端布局与结果。对快节奏玩法额外检查低帧率、焦点丢失和重载。
- 通过后用 `node tools/register.mjs <slug>` 写入创意与设计，再运行 `python apps/capture.py <slug>`。核对至少两张真实画面和说明，确保有可见局面变化。用 `node tools/covers.mjs` 更新封面。检查 320、375、768 及桌面宽度。确认入口、资源和方案在项目子路径可用。
- 运行 `python apps/check.py`、`node --test apps/*.test.mjs`、`python apps/series_smoke.py <slug>`。按 apps/README.md 构建离线 HTML，并以断网模式打开新作品。把卡顿、设备降级、尚缺的测试记入交付说明。仅统计已实现并通过实际检查的游戏。
- 新纳入 300 款计数前，为作品添加 `apps/<slug>/acceptance.md`，只写已实际执行的检查；再运行 `node tools/production300.mjs --write` 复算进度。分类覆盖和配额由固定 50 款基线及保存的编号种子生成，不要手改报告数字。
