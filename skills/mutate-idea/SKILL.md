---
name: mutate-idea
description: 从一个父级创意产生可对照的单维变体。
---

在 Game Idea Lab 根目录执行。先读 AGENTS.md、taxonomy/README.md、docs/method.md 和 LICENSE.md。只引用当前库内 ID，不虚构依据。

恢复父档案并指定不可变维度。用 apps/engine.js 的 explore，mode 设为 mutate，记录 seed。核对仅一维改变并复查 inspect；若无解说明限制。输出新快照、parent_ids、改动前后值及有待比较的玩家行为。不要继承旧评价。

输出可复核草案，列明未验证事项。新增公共数据时按 taxonomy/object.schema.json 运行 `python apps/check.py`。未获授权不发布个人档案或第三方材料。
