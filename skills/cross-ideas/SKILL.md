---
name: cross-ideas
description: 从两个已保存的创意产生有来源的混合分支。
---

在 Game Idea Lab 根目录执行。先读 AGENTS.md、taxonomy/README.md、docs/method.md 和 LICENSE.md。只引用当前库内 ID，不虚构依据。

输入两个父 ID 和锁。检查至少两个共有且值不同的可用维度。用 apps/engine.js 的 explore，mode 设为 hybrid，partner 提供第二份维度快照。逐项标出继承来源，检查两个父级均有贡献，解释出现的关系冲突。输出新 ID、双亲、快照和验证问题，清空评价。

输出可复核草案，列明未验证事项。新增公共数据时按 taxonomy/object.schema.json 运行 `python apps/check.py`。未获授权不发布个人档案或第三方材料。
