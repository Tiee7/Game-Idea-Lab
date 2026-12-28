---
name: compose-idea
description: 根据设计约束组合可复现的创意候选。
---

在 Game Idea Lab 根目录执行。先读 AGENTS.md、taxonomy/README.md、docs/method.md 和 LICENSE.md。只引用当前库内 ID，不虚构依据。

输入启用维度、固定项、种子和数量，读取 taxonomy/dimensions.json 与 genes/catalog.json。用 apps/engine.js 的 generate 枚举去重，记录输入与实际数量。对每项解释一条核心循环和一个矛盾，引用支持案例。用 toIdea 导出候选数组交给人筛选。

输出可复核草案，列明未验证事项。新增公共数据时按 taxonomy/object.schema.json 运行 `python apps/check.py`。未获授权不发布个人档案或第三方材料。
