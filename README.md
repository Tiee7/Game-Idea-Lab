# Game Idea Lab

游戏创意实验室：持续积累、组合、评估和演化游戏设计知识，而非单一游戏项目。

## 架构
- docs/：设计思想、方法论、路线图
- decisions/：设计决策与历史
- skills/：可独立调用的 AI Skills
- taxonomy/：分类、术语、数据规范
- genes/：创意基因库
- cases/：游戏案例及来源
- ideas/：创意、评估及演化
- apps/：网页及工具

## 原则
对象化（稳定 ID 与关系）；可读与结构化并存（Markdown 与 JSON）；知识与执行分离。

## 开始使用

在仓库根目录运行 `python -m http.server 3000 --bind 127.0.0.1`，访问 [组合台](http://127.0.0.1:3000/apps/)。使用 [应用说明及测试命令](apps/README.md)、[分类规范](taxonomy/README.md)、[研究与拆解方法](docs/method.md) 和 [开发路线图](docs/ROADMAP.md)。

## 授权

见 [许可范围与正式文本](LICENSE.md)。代码 Apache-2.0、Skills MIT、指定原创方法论 CC BY-SA 4.0、列明数据库 ODbL 1.0。其他内容保留权利，第三方原授权优先。
