# 从观察到设计假设

2026-12-28 · 第一轮研究，按项目页、手册和论文核对。以下为原创整理。

[Hunicke、LeBlanc、Zubek 的 MDA](https://users.cs.northwestern.edu/~hunicke/MDA.pdf) 区分机制、运行时动态与审美体验。拆解时先写输入改变了哪些状态，再问反复选择会出现什么行为，最后才预测感受。例如有限试探可能引发保守策略，也可能让玩家随手猜。可观察的区别是玩家能否解释下一次试探要区分哪两种可能。

[Björk 与 Holopainen 的设计模式资料](https://gdp.cse.chalmers.se/index.php?title=Main_Page) 以模式和具体设计为入口。本库借鉴这种查找方式，通过案例回指、适配与冲突边检索。四层十六维沿用本项目的草案，未搬运外部词条。两项研究仅链接引用，未认定为开放数据。

## 取样与决策

[Simon Tatham 的手册](https://www.chiark.greenend.org.uk/~sgtatham/puzzles/doc/) 第 3–42 章有独立规则。以 Net、Sixteen、Netslide 为对照，固定网络目标，替换旋转为整行移动，观察一次操作破坏多少既有连接。由此把「目标」与「行为」分栏，允许成组操作搭配不同动词。项目导言的短休息是设计意图，不能当成用户时长分布。

另看 [Wesnoth](https://github.com/wesnoth/wesnoth)、[OpenTTD](https://www.openttd.org/about)、[SuperTuxKart](https://supertuxkart.net/Discover)、[Mindustry](https://mindustrygame.github.io/)。热座和联机影响状态同步；计时和波次改变行动节奏；生产和分章体现不同的累积方式。上游项目的代码许可不自动涵盖素材。逐条证据和授权入口见 cases/sources.json。

这 44 个样本中有 40 个来自同一合集，不能把出现频率当成市场偏好或新颖度。下一轮优先补叙事、合作、无障碍交互，并为只被一个作品支持的基因找反例。

## 拆解工作流

1. 只采集可公开的规则事实，记录原始页面、核对日期和许可适用对象。来源不明就留在研究笔记。
2. 在 observations 用自己的话写条件、动作和结果。在 description 写可被反驳的设计解释。gene_refs 是分析者的归类，包含预期情绪、时长等假设。
3. 去掉专名，说明可迁移的状态变化、最小实现及失败边界，查找已有同义基因。新增边要说明为何在同一场景下适配或冲突。
4. 对照只改变一个维度的两种方案，先写观察指标再试玩。若结果相反，保留旧版本并用新证据修订。
