# 分类与数据规范 v0.1（草案）

玩法层：类型、机制、行为、交互；规则层：约束、目标、成长、失败；内容层：世界观、身份、场景、主题；体验层：情绪、美术、节奏、时长。分类允许多标签，机制与类型独立。

对象公共字段：id（稳定且全局唯一）、kind、schema_version、title、description、status、sources、relations、license。关系包含 type、target_id、evidence。基因增加 dimension、tags、implementation_notes；案例增加 game、observations、gene_refs；创意增加 gene_refs、parent_ids、evaluation。以上字段为初始提案，正式 JSON Schema 与校验器待实现。
