# 分类与数据规范 v1

[dimensions.json](dimensions.json) 按玩法、规则、内容、体验四层各列四维。类型描述整局活动，机制描述状态转移，行为描述玩家动词，交互描述参与者。约束限制行动，目标判定成功，成长改变能力，失败终止尝试。世界观、身份、场景、主题承载叙事。情绪、美术、节奏、时长表达设计预期。同一案例可含多个同维基因，一份组合每维至多一项。

[object.schema.json](object.schema.json) 的 $defs 包含 source、case、gene、idea 和内嵌 relation。对象 ID 采用 kind.slug，永久保留，不随改名改变。删项改 archived，更新内容递增 version，格式不兼容才递增 schema_version。Git 保留历史。关系从所在对象指向 target_id，evidence 是适配或冲突的理由。难度 1–3 对应单一状态、关联状态、跨系统协作的原型成本估计。cases 中 observations 为事实，description 和基因归类为推断。source.rights 记录许可对象。

运行 python apps/check.py 检查 schema 和跨库引用。另传网页导出的 JSON 路径可连同本地档案检查。来源 URL 可达性和证据是否支持结论须人工复核。
