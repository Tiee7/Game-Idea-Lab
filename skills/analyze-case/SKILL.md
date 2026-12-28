---
name: analyze-case
description: 根据原始规则资料拆解游戏案例。
---

在 Game Idea Lab 根目录执行。先读 AGENTS.md、taxonomy/README.md、docs/method.md 和 LICENSE.md。只引用当前库内 ID，不虚构依据。

输入游戏名和原始链接。查 cases/sources.json 的重复项，打开原文与许可；证据不足时报告缺口。将操作和状态变化写入 observations，将可证伪解释写入 description。查 genes/catalog.json 做逐项映射，列出暂时无法映射的行为。交付 source 和 case 两个对象并注明原文定位。

输出可复核草案，列明未验证事项。新增公共数据时按 taxonomy/object.schema.json 运行 `python apps/check.py`。未获授权不发布个人档案或第三方材料。
