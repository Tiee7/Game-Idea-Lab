---
name: evaluate-idea
description: 评估创意的六项假设并生成网页可验证的 JSON。
---

在 Game Idea Lab 根目录执行。先读 AGENTS.md、taxonomy/README.md、docs/method.md 和 LICENSE.md。只引用当前库内 ID，不虚构依据。

输入一个完整 idea，读取 docs/ROADMAP.md 的六个评估维度及次序。查其 gene_refs、关联案例与冲突，至少比较一个近邻和一个差异。逐项给出 0–100 分的假设，50 表示利弊接近，说明具体行为、依据和反证条件。缺乏可关联证据时请求补充，不推测玩家数据。

返回单个 JSON 对象。author 填 ai，scores 和 reasons 按路线图次序各填六项，evidence 列参与组合的基因 ID 或与其相交的案例 ID。仅使用这四个键。将输出粘贴到创意档案的录入评估框，由网页按当前权重计算总分。

输出可复核草案，列明未验证事项。新增公共数据时按 taxonomy/object.schema.json 运行 `python apps/check.py`。未获授权不发布个人档案或第三方材料。
