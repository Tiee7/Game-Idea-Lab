# 分类与数据规范 v1

[reels.json](reels.json) 是实验室首页的六格选项库。玩法拆为类型和核心动作，规则拆为目标和变化，内容用世界描述，体验用风格描述。每种类型列出可用动作，每个动作列出可搭配的目标和规则变化。世界、风格独立选择。变化要给出关键选择、失误补救、成长和失败后果。见[分类对比与决策](../decisions/0012-reels.md)。

选项 ID 用于复现分享链接。改名保留 ID。新增词条须通过 [reels.schema.json](reels.schema.json) 和 `node --test apps/reel-engine.test.mjs`，检查关联项可达、已知冲突、锁定和档案往返。

进阶页和档案沿用 [dimensions.json](dimensions.json)，按玩法、规则、内容、体验四层各列四维。类型描述整局活动，机制描述状态转移，行为描述玩家动词，交互描述参与者。约束限制行动，目标判定成功，成长改变能力，失败终止尝试。世界观、身份、场景、主题承载叙事。情绪、美术、节奏、时长表达设计预期。同一案例可含多个同维基因，一份组合每维至多一项。

[object.schema.json](object.schema.json) 的 $defs 包含 source、case、gene、idea 和内嵌 relation。对象 ID 采用 kind.slug，永久保留，不随改名改变。删项改 archived，更新内容递增 version，格式不兼容才递增 schema_version。Git 保留历史。关系从所在对象指向 target_id，evidence 是适配或冲突的理由。难度 1–3 对应单一状态、关联状态、跨系统协作的原型成本估计。cases 中 observations 为事实，description 和基因归类为推断。source.rights 记录许可对象。

运行 python apps/check.py 检查 schema 和跨库引用。另传网页导出的 JSON 路径可连同本地档案检查。来源 URL 可达性和证据是否支持结论须人工复核。

[design.schema.json](design.schema.json) 规定设计档案字段与可选相对原型路径。已入库设计的 idea_version 必须对应当前创意快照。[feedback.schema.json](feedback.schema.json) 对应本地反馈，含同意标志、设计与创意版本、六项预测及实际评分、终局、零起算的岛屿编号序列和修订对象。记录 ID 末尾为提交毫秒时间戳，禁止纳入公开库。

## 类型导航

类型基因仍属 genre。tags 的前两项依次为「类型」和导航分组，其余项目用于名称、缩写、别名检索。一个类型只放在一个主分组下。一个案例可以同时支持多个类型。例如一款游戏可以同时涉及第三人称视角和撤离玩法。目录以玩家常用入口组织，分组不代表互斥的学术分类。类型选择、跨界混搭和知识库共用同一组 ID。
