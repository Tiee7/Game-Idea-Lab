---
name: extract-gene
description: 从已有案例提取可迁移的设计基因。
---

在 Game Idea Lab 根目录执行。先读 AGENTS.md、taxonomy/README.md、docs/method.md 和 LICENSE.md。只引用当前库内 ID，不虚构依据。

输入 case ID，读取 cases/catalog.json 和指向的来源。对照另一个动作相似的案例，以去专名后的状态变化查重。说明适用边界、实现成本和最小反例；输出 gene 对象及对应 case.gene_refs 更新。没有新语义就复用 ID，并保留理由。

输出可复核草案，列明未验证事项。新增公共数据时按 taxonomy/object.schema.json 运行 `python apps/check.py`。未获授权不发布个人档案或第三方材料。
