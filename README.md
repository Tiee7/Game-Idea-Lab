# Game Idea Lab

游戏创意实验室：持续积累、组合、评估和演化游戏设计知识，而非单一游戏项目。

[进入游戏厅](https://tiee7.github.io/Game-Idea-Lab/)　·　[全部 127 款原型与实机图](docs/ARCADE.md)　·　[灵感老虎机](https://tiee7.github.io/Game-Idea-Lab/apps/)　·　[进阶组合台](https://tiee7.github.io/Game-Idea-Lab/apps/#mix)

**[动作射击专场](https://tiee7.github.io/Game-Idea-Lab/?set=salvo#games)**　[第一人称 15 款](https://tiee7.github.io/Game-Idea-Lab/?set=fps#games)　·　[第三人称 15 款](https://tiee7.github.io/Game-Idea-Lab/?set=tps#games)

试试在[荆棘回刃](https://tiee7.github.io/Game-Idea-Lab/apps/sawgarden/)里改变飞锯的回程路线，给[赤沙劫车](https://tiee7.github.io/Game-Idea-Lab/apps/dustjack/)的越野车喷氮追上装甲油罐车，或在[绯门对决](https://tiee7.github.io/Game-Idea-Lab/apps/redshroud/)里贴身弹反拔刀斩。手机支持左手移动、右手射击与全屏模式。

**摇一个游戏构想**　[试试《深蓝叠影》](https://tiee7.github.io/Game-Idea-Lab/apps/?roll=puzzle.stack.keys.fuse.reef.pixel&hold=genre.action#studio)，已锁定益智解谜和拼块消行。按「摇一摇」换目标、规则变化、世界和风格，点图标锁定，点名称手选。结果会说明玩家要做的选择和失误后的补救方法。可以复制链接、收藏或导出开发提示词。[查看分类对比](decisions/0012-reels.md)

**本期精选 · [白俄罗斯方块](https://tiee7.github.io/Game-Idea-Lab/apps/reef/)**

把每个大格细分成 6×6 小格，横向填满 60 格就消一行。方块边缘偶尔增减一个小格；商店炸弹可清除底部 18 行，触顶后仍可购买使用。[查看操作与离线玩法](apps/README.md#白俄罗斯方块)

**最新验收 · [炉脉巡者](https://tiee7.github.io/Game-Idea-Lab/apps/furnace-ward/)**

三层悬空熔轨上，近战、弹反与闪步要和布置设备、接通炉心防线同时取舍。三圈首领路线已完成公开验收。

**正在制作 · [纸月灯航](https://tiee7.github.io/Game-Idea-Lab/apps/paper-moon/)**

驾驶月舟穿过黑白相位星网，翻转灯站会改写邻接线路；闭环护城、显形墨影并沿亮线瞄准。四卷星图逐章扩张。

**此前验收 · [静默工坊](https://tiee7.github.io/Game-Idea-Lab/apps/silentworks/)**

独自潜入不断扩建的工坊，每班用三条命令躲开公开巡逻、推移隔音幕或投放声标；按序收集组件，合装核心样件后撤离。

|首批六款游戏|玩法|内容|
|---|---|---|
|[潮汐邮路](https://tiee7.github.io/Game-Idea-Lab/apps/tide/)|潮位轮换、急件、亲签岛（已冻结 · 历史反例）|6 关|
|[折光阵列](https://tiee7.github.io/Game-Idea-Lab/apps/prism/)|双光束、联动镜片|6 关|
|[星环突围](https://tiee7.github.io/Game-Idea-Lab/apps/orbit/)|切换轨道、蓄能或清场|两档无尽挑战|
|[棱港突袭](https://tiee7.github.io/Game-Idea-Lab/apps/beacon/)|第一人称射击，借掩体摆脱锁定，探身射击|3 波巡逻机|
|[风痕剑庭](https://tiee7.github.io/Game-Idea-Lab/apps/blade/)|第三人称剑斗，闪避或弹反后追击|3 名守卫|
|[烬火回廊](https://tiee7.github.io/Game-Idea-Lab/apps/ember/)|肉鸽动作，闪身穿敌，清场后选符印|3 间地宫，含首领战|

## 架构
- docs/：设计思想、方法论、路线图
- decisions/：设计决策与历史
- skills/：可独立调用的 AI Skills
- taxonomy/：分类、术语、数据规范
- genes/：创意基因库
- cases/：游戏案例及来源
- ideas/：创意、评估及演化
- apps/：网页及工具

## 原则
对象化（稳定 ID 与关系）；可读与结构化并存（Markdown 与 JSON）；知识与执行分离。

## 开始使用

在仓库根目录运行 `python -m http.server 3000 --bind 127.0.0.1`，访问 [游戏厅](http://127.0.0.1:3000/) 或 [组合台](http://127.0.0.1:3000/apps/)。开发与贡献前推荐先读 [51 款原型复盘与避坑指南](docs/LESSONS.md) 与 [贡献与二次开发指南](CONTRIBUTING.md)；其余参考：[应用说明及测试命令](apps/README.md)、[分类规范](taxonomy/README.md)、[研究与拆解方法](docs/method.md) 和 [开发路线图](docs/ROADMAP.md)。

## 授权

见 [许可范围与正式文本](LICENSE.md)。代码 Apache-2.0、Skills MIT、指定原创方法论 CC BY-SA 4.0、列明数据库 ODbL 1.0。其他内容保留权利，第三方原授权优先。

## 当前实验

已收录 148 个基因（其中 76 个类型）、106 个案例、107 条来源、136 份创意档案和 8 个 Skill。300 款计划已有 121 款完成逐款验收，覆盖 75/76 个主要分类；#106《双极环域》和 #123《纸月灯航》在制作，唯一未覆盖分类是多人在线战术竞技。#123 的固定组合可由 `node tools/production300.mjs --draw 123` 复现；下一空位为 #124 战棋。固定分类与复现编号见[300 款计划](docs/PLAN-300.md)。《潮汐邮路》冻结为历史基线，保留作 AI 评分倒挂反例（详见 [决策 0010](decisions/0010-reef-focus.md)）。进展和验证范围见[开发记录](docs/LOG.md)。

[从第一人称射击开始组合](https://tiee7.github.io/Game-Idea-Lab/apps/?genre=fps#mix) · [浏览类型目录](https://tiee7.github.io/Game-Idea-Lab/apps/?genre=#mix)

进阶组合台提供 11 组设计方向，支持中文名、缩写、别名和案例名检索。游戏厅仅收录可直接运行的作品。

「进阶组合台」顶部的「游戏示例」可一次填入 16 维并锁定类型和自定义内容。点「试玩」直接体验该组合。手动填写时，可按下表选择前四维。

|类型分组|类型|机制|行为|交互|
|---|---|---|---|---|
|射击竞技|[第一人称射击](https://tiee7.github.io/Game-Idea-Lab/apps/?preset=beacon#mix)|视线判定|瞄准射击|单人演算|
|动作冒险|[第三人称动作](https://tiee7.github.io/Game-Idea-Lab/apps/?preset=blade#mix)|精准弹反|闪避|一对一对抗|
|动作冒险|[肉鸽动作](https://tiee7.github.io/Game-Idea-Lab/apps/?preset=ember#mix)|局内构筑|闪避|单人演算|

## 游戏厅与组合方案

[游戏目录](docs/ARCADE.md)收录 127 款可玩原型，包括首批 6 款、44 款抽签作品、本期精选《白俄罗斯方块》、独立射击原型和 #51–123 新制作批次；当前已验收 121 款，#106《双极环域》和 #123《纸月灯航》在制作，覆盖 75/76 个主要分类。各游戏从[在线游戏厅](https://tiee7.github.io/Game-Idea-Lab/#games)进入，可按标题、分类或玩法搜索。

已有离线版的玩家可直接在现代浏览器中打开 Game-Idea-Lab.html。构建和测试见[应用说明](apps/README.md)。

- 《棱港突袭》《风痕剑庭》采用 Three.js，分别强化了港区材质、武器动作与剑庭的弹反、受击。Phaser 驱动《烬火回廊》的角色与地宫，也驱动新作《锈环回声》的工业环轨、接线与弹反。
- 44 款抽签作品按[原始抽签记录](ideas/draws.json)选取 16 个维度，登记先后与抽签编号无关。查阅[可执行策划](ideas/designs.json)可了解每款的规则和实机截图。[制作流程](skills/build-game/SKILL.md)列出试玩和验收步骤。
- 试试《夜桥接力》的换道配对、《双星照影》的双舟引力、《停炉调查》的证物推理和《沉海测线》的海上追逐。44 款新作和 3 款重制动作游戏均可从游戏内返回组合台查看完整选择。最初三款保留原有创意档案。
