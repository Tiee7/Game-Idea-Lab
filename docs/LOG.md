# 开发与验收记录

## 2026-12-30 · 白俄罗斯方块边缘变化与炸弹商店

移除四种旧道具和手动破局。原来的大块变异改为低概率沿形状外边缘增减恰好 1 个小格，轮廓保持连通，同一块不叠加变化。商店以 6 点能量出售炸弹；使用后清除底部 18 行、下移上方方块，并计入 18 行进度与得分。商店和炸弹可在触顶后使用，成功腾出落点即可续局。更新玩法说明、版本档案、游戏厅验收流程和实机截图。

规则单测 13 项、全仓 Node 219 项、Python 4 项、`apps/check.py`、游戏厅流程、目标手机视口、触屏与全屏回归、实机截图、离线单文件构建和 GitHub Pages 线上流程均通过。

## 2026-12-29 · 升级登记脚本与收敛游戏厅 13 个规范主分类

按 [决策 0011](../decisions/0011-registry-and-categories.md) 完成两项开发体验与维护收口：

- 升级 [tools/register.mjs](../tools/register.mjs)：支持复用已有 `idea_id` 演化提案、基于 `parent_ids`（及可选 `genes`/`custom`）创建新原型、保留旧 `draw` 兼容模式，并新增 `--dry-run` 预演与规范主类校验；[tools/scaffold.mjs](../tools/scaffold.mjs) 默认分类同步改为 `动作`。
- 将 51 款作品的 60 个分散 `arcade.categories` 标签收敛为 **13 个规范主类**（策略、解谜、动作、经营、竞速体育、射击、肉鸽、卡牌、节奏、合作、生存、叙事、消除，每类至少 3 款），通过 [taxonomy/design.schema.json](../taxonomy/design.schema.json) `enum` 持续约束。同步更新 `ideas/designs.json`、39 份有变动的 `apps/*/spec.json`、[arcade_smoke.py](../apps/arcade_smoke.py)、[portrait_smoke.py](../apps/portrait_smoke.py)、[CONTRIBUTING.md](../CONTRIBUTING.md) 与 [ROADMAP.md](ROADMAP.md)。

验证：`register.mjs --dry-run` 三条路径（`parent_ids` 继承、已有 `idea_id`、非法分类拦截）、`python3 apps/check.py`、`python3 -m unittest discover -s apps`（4/4）、`node --test apps/*.test.mjs`（200/200，含 `series.test.mjs` 对 `spec.json` 的一致性校验）、`python3 apps/arcade_smoke.py` 及 `python3 apps/portrait_smoke.py reef` 全部通过。

## 2026-12-29 · 经验复盘、社区贡献规范、CI 与脚手架

提交并推送前一批改动（`1cc4be2`）后，补齐面向后续开发与社区协作的基础设施：

- 新增 [docs/LESSONS.md](LESSONS.md)：诚实复盘 51 款原型的六个常见反模式、开工前五问乐趣门禁，以及给社区开发者的阅读分层。
- 新增 [CONTRIBUTING.md](../CONTRIBUTING.md)、[.github/workflows/ci.yml](../.github/workflows/ci.yml)、[.github/PULL_REQUEST_TEMPLATE.md](../.github/PULL_REQUEST_TEMPLATE.md) 及两份 Issue 模板（案例/基因/关系边、Bug/自愿试玩感受）。
- 新增零依赖脚手架 [tools/scaffold.mjs](../tools/scaffold.mjs)，一键生成遵循 `apps/game.css`（`.deck > .hud + .stage`）的最小原型、纯逻辑 `game.js`、移动端防误选 CSS、全屏/玩法折叠、单测、375px 触屏 smoke 与带 `parent_ids` 的 `spec.json` 模板。实测过程中修复了脚手架初版 `.hud` 置于 `.stage` 内导致 375px 下按钮被 `.playfield` 遮挡的问题。
- 更新 [skills/build-game/SKILL.md](../skills/build-game/SKILL.md)（不再强制从 `ideas/draws.json` 盲抽，接入乐趣门禁与脚手架）、[README.md](../README.md) 与 [docs/README.md](README.md)。

验证：脚手架端到端 `node --test`（3/3）与 Playwright 375px 触屏 smoke 通过后已清理临时目录；`tools/*.mjs` 语法检查、`python3 apps/check.py`、`python3 -m unittest discover -s apps`（4/4）与 `node --test apps/*.test.mjs`（200/200）全部通过。

## 2026-12-29 · 冻结潮汐邮路、沉淀白俄罗斯方块并派生三份演化提案

按作者真实试玩判断记录 [决策 0010](../decisions/0010-reef-focus.md)：冻结《潮汐邮路》（保留历史数据与反例），重心转向《白俄罗斯方块》。新增 `source.reef` 与 `case.reef`，为 9 个核心基因补充来源并新增 6 条 `fits`/`conflicts` 关系边。`idea.reef` 升至 v7、`gdd.reef` 升至 v9，保留原 AI 预测 73.0 对照《潮汐邮路》74.2。同步更新 README、路线图、方法论与游戏目录。

基于 `idea.reef` 通过 `apps/engine.js` 的 `mutate` 与 `hybrid` 跑通首批带 `parent_ids` 的演化提案：`idea.reef-glide`（单维变异，seed `reef-mut-1`）、`idea.reef-draft`（与 `idea.ember` 杂交，seed `reef-draft-0`）、`idea.reef-parry`（与 `idea.blade` 杂交，seed `reef-blade-1`），仅录入 `ideas/catalog.json` 供挑选，未登记未实现游戏。

打磨《白俄罗斯方块》本体：将 `apps/reef/ocean.png`（1.93 MB）转为 `ocean.webp`（205 KB，1672×941，缩小约 89.3%）并同步 `reef.css`、`package_reef.py`、`pack.mjs` 与 `LICENSE.md`；修复 `package_reef.py` 中残留的 `dives`/`undo` 引用，恢复离线单文件打包（约 1.6 MB）；新增顶部 24 行高堆警戒线与边框脉冲、升级提示与破个人纪录高亮提示。

验证：`python3 apps/check.py`（`source: 107, gene: 148, case: 106, idea: 54`）、`python3 -m unittest discover -s apps`（4/4）、`node --test apps/reef.test.mjs apps/repair.test.mjs apps/engine.test.mjs`（34/34）、`python3 apps/smoke.py`、Chromium 实测桌面/375px 离线单文件/新纪录/警戒态截图均通过。三份演化提案尚属 AI 假设，未做真人试玩。

## 2026-12-29 · 白俄罗斯方块手机触控选择修正

为标题栏、棋盘和游戏控件显式关闭文字选择与 iOS 长按呼出；玩法说明正文仍允许选择复制。增加移动端样式断言和触控后选区检查。28 项规则测试、数据校验和本地触屏 smoke 通过。

## 2026-12-29 · 白俄罗斯方块升级节奏

每消 15 行升一级，下落速度每级提高 5%，单格间隔最低 26 毫秒。更新经验条、帮助文案、策划与验收项；保留已有连击得分算法。

Node 28 项规则与破局测试、`apps/check.py`、本地 `apps/arcade_smoke.py` 与线上 `python apps/arcade_smoke.py --public` 均通过。

## 2026-12-29 · 白俄罗斯方块无尽模式与封面

按玩家要求移除寻珠挑战入口、关卡数据、规则与截图步骤，只保留连续下落的无尽模式。保留手动破局和四种道具。创意档案与策划升至 idea v5 / GDD v6，更新游戏厅条目。用无尽模式的实机画面重新生成三张截图和游戏厅封面。

Node 27 项规则与破局测试通过，`apps/check.py` 通过；`apps/arcade_smoke.py` 与 `python apps/arcade_smoke.py --public` 均通过，覆盖游戏厅进入、无尽道具、手动破局、六行消除和重开。

## 2026-12-29 · 白俄罗斯方块长条与异形

按玩家反馈将无尽模式长条收敛为五种（高×宽：6×24、5×24、1×24、6×25、6×23）。等面积异形改为连通、无封闭空洞且底边铺满整行的三层轮廓；小于两行面积的 1×24 窄条保留直条，异形放不下时自动尝试普通旋转。`apps/check.py` 通过，Node 全套 209 项通过，`apps/arcade_smoke.py` 的白俄罗斯方块桌面、移动端和寻珠流程通过。真人可玩性尚待用户验收。

## 2026-12-28 · P0

基线 4f34fc9，仅文档。完成 16 维、64 基因、44 案例、45 来源、3 个 Skill、许可分层和本地网页。按 apps/README.md 执行四条检查通过。负例覆盖重复 ID、断链、难度越界和维度拼写。Chromium 通过 /apps/ 操作锁定、停用、重抽、撤销、批量、收藏去重、刷新检索、恢复自定义、导出校验、跳转原始来源与 375px 检查。暂未覆盖其他浏览器。下一步沿相同输入保存评估及演化证据。

## 2026-12-28 · P1

前序 a9da385。加入规则、八种探索路径、父级图谱、评估与三个 Skill。用内置原创提案「潮汐邮路」演练 AI 评估，按六项假设加权为 74.2，未作实测。apps/README.md 四条命令通过，Node 4 项覆盖模式、锁、过滤与无效权重。Chromium 录入测试评价，再执行变异及双亲合并，导出三代本地档案，校验直接父级数量依次为 2、1、0。下一步用此提案检验可玩性。

## 2026-12-28 · P2

前序 d32fa88。以 idea.tide v1 为输入，Codex 完成 gdd.tide v1 与 apps/tide/index.html。把评估中的潮位假设落实为实虚航线轮换，推迟多关与长期成长。首版 12 条航线穷举无解；增加退潮 F–H 水道后，16 条合法终局路径中 4 胜 12 负。这是枚举结果，不能据此推算真人胜率。

四条检查通过。Node 5 项含穷举和非法输入；Chromium 检查从档案编辑导出的 JSON，进入内置原型，在 375px 宽度下走 B-D-F 失败、撤回、重开、B-H-D 胜利、终局禁止落子。另查看桌面截图。下一步征得授权后才记录本地反馈。

## 2026-12-28 · P3

前序 8c169ec。以同一提交的规则和穷举测试作为 source.tide，新增 case.tide，修订 gene.budget v2 并新增指向 gene.cover 的适配规则。在三个稳定对象之间保留证据链。没有写入玩家数据。

最终执行 apps/README.md 四条命令全部通过。校验 46 条来源、64 个基因、45 个案例、1 个创意及关联 GDD。Python 3 项含断链、父级循环与总分负例；Node 8 项含路线回放、错误版本及校准。Chromium 在一次性上下文内检查未勾选时拦截，主动提交测试表单，校验导出快照及路线，应用建议，删除后恢复默认。初测仅断言首项变化，舍入后该项与原值相同；改为精确检查六项。自动化输入随测试销毁。未经真人验证，不能据此判断趣味或宣称权重已改善。

## 2026-12-28 · GitHub Pages 入口

从 main 根目录按原路径发布静态文件，使用 .nojekyll 保留 JSON 与 ES 模块。根入口跳转至相对路径 apps/ 并保留查询参数和片段链接。校验及 Python 3 项、Node 8 项、Chromium 入口测试通过，含从根路径直达知识库与进入原型。

## 2026-12-28 · 游戏厅

基线 4b44f9b。把首页切到游戏厅，实验室仍在 apps/。三款游戏、六张实机截图。潮汐邮路保留首关，新增五关。关卡穷举分别有 4、4、2、4、1、2 条胜利路线；折光阵列六关最少需 3、4、4、5、5、6 次翻镜。星环突围支持切轨、蓄能追分、消耗能量清场。详见 decisions/0006-arcade.md。

通过结构校验、4 项 Python 测试、12 项 Node 测试。Chromium 复测 320–1360px 宽度下的目录、筛选、收藏、相册、两款游戏逐关通关、街机计分与重试、实验室和反馈流程。首次预览发现手机横幅超宽，已修复。新策划启用 v2 后，将错版负例改为相对当前版本；旧反馈独立保留。未据此推断真人体验。

### 线上复测

首次发布 db5f9ab 的 41 个网页资源与 Git 内容逐字节一致。云端 Chromium 在独立测试配置中使用系统已有的代理 CA，保持 HTTPS 校验。线上连续测试时一次街机启动后没有等到计分，单独打开重试可得分。启动按钮原先在脚本完成前就可见，现改为星图绘制并绑定操作后才开放，测试也检查启动状态转换。避免首帧时间倒退。

## 2026-12-28 · 类型目录与交互修订

基线 d200d44。原先只有五个类型，默认生成会覆盖刚选的类型。新增 69 个类型、12 个其他维度基因、58 个案例与 58 条来源。保留既有 ID 和存档。类型卡放到组合台首屏，提供手选保留、案例预览和一键采用。跨界混搭尊重已锁类型。游戏厅仍按登记作品展示实机截图。

按 [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/336a501bafa5d34c3d91f39b45d35636d410252b/.claude/skills/ui-ux-pro-max) 的 ux 域检索焦点、触控和无结果交互。去掉手机横向隐藏的分类，独立标明选中和焦点，支持清空搜索、取消回焦和减少动态效果。选择器按钮及分类触控区按至少 44 CSS 像素检查。未引入该工具的运行时依赖。

数据校验通过，Python 4 项、Node 13 项通过。浏览器回归中发现异步加载时过早读取评分控件，修正为等待控件可见。Chromium 覆盖本地游戏厅、三款现有作品和组合台。选择器检查 320、375、768、844、1440 像素宽度。测试采用浏览器模拟，未覆盖真机和真人偏好。

## 2026-12-28 · 三套动作游戏组合与试玩

基线 321bbe2。补充第三人称动作、肉鸽动作两个类型及精准弹反机制。组合台从创意档案载入 16 维，可撤销。游戏厅与档案登记《棱港突袭》《风痕剑庭》《烬火回廊》，各配两张实机截图。入口及按键见[应用说明](../apps/README.md)。

射击可换入口，利用掩体争取换弹时间。剑斗可趁红区撤离，或等攻击前 0.28 秒转金时弹反。肉鸽的两次符印选择改变本局能力，阵亡后重新构筑。策划中的体验评分为 AI 预测，尚未收集真人反馈。

本地数据校验、Python 4 项、Node 24 项均通过。Chromium 检查原有游戏、选择器、三款新游戏的操作与重试、16 维回填及撤销、档案和目录往返。窄屏用浏览器模拟至 320 像素，未覆盖实体手机。

首次线上复测 bff1f33 时，《棱港突袭》进入游戏后未能开始。延迟加载 play.js 可复现首屏按钮先于事件绑定出现。现等首帧渲染和事件绑定完成才启用入口与开始按钮。新增三款游戏的延迟加载回归检查。

## 2026-12-28 · 本地扩充版

基线 e4632c3。引入 Three.js、Phaser 和可复用的 build-game 制作流程。保留原三款动作游戏入口和创意 ID，更新策划、场景与操作反馈。云端 Chromium 使用软件渲染时，三维场景的持续运动仍可能卡顿。静止视角复用港区画面，切换入口或转动镜头重绘。未测实体显卡帧率。

在 44 组可重放抽签中，首批新增《夜桥接力》《双星照影》《灰潮调度》《雾海引泉》《云穹守望》《霜垒空战》《停炉调查》《日冕之环》《沉海测线》。对应 15 款本地游戏。按作品从策划读取两张实机图，在游戏厅、组合台与创意档案之间双向导航。新增作品不自动生成玩家评分，不自动发布。首批 57 项 Node 测试、4 项 Python 测试通过。

第二批加入《失名群岛》《脉冲车间》《熔炉专线》《逆光圣所》《与鸦争秋》《极昼防线》《灰沼夜车》。22 款本地入口。复测 15 款时修复了日冕环阵在离线页退出后对零尺寸视口计算光晕的问题。首个双人玩法的临时房间已通过两个 Chromium 上下文的连锁消除、送出燃料和断线检查。云端浏览器不返回 WebRTC 主机候选，因此直连仍未验证。未对外启用服务。

本地扩充版完成余下 28 款，[目录](ARCADE.md)现含 50 款。44 组抽签分别对应一份策划与可玩入口，另有 6 款沿用原 ID。22 款使用 Three.js，13 款使用 Phaser，15 款使用浏览器原生技术。游戏厅按需展开更多分类。静态版保留 100 张实机图，游戏卡片和单文件离线版使用 WebP 封面。

逐款验证断网加载、首次操作和返回游戏厅。47 份完整组合可从作品载入并撤销。原有三份不完整组合仍可在创意档案中查看。对 22 款三维游戏模拟 WebGL 上下文丢失与恢复，检查恢复后的画面。七款双人联机作品在本机两个浏览器页面通过临时房间交互。尚未验证不同设备的直连、实机帧率与真人体验。本批未公开发布。

## 50 款游戏发布准备

已获授权将本地扩充版和 47 份完整组合推送到 main，通过现有 GitHub Pages 站点发布。[游戏目录](ARCADE.md)提供逐款试玩入口和实机图。上线范围为静态站点，局域网房间服务仍需在本地启动。
