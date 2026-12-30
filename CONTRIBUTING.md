# 贡献与二次开发指南

欢迎基于 **Game Idea Lab** 沉淀设计经验、补充案例与基因关系，或打造更扎实的新原型。你可以完全免费 fork 本项目做自己的游戏创意实验室。

开始前建议先花 3 分钟读完：
- [AGENTS.md](AGENTS.md)（知识与执行分离、ID 稳定、数据校验等核心约定）
- [docs/LESSONS.md](docs/LESSONS.md)（51 款原型的诚实复盘、反模式与开工门禁）
- [taxonomy/README.md](taxonomy/README.md)（四层十六维与 schema 说明）

## 你可以贡献什么（无需全栈都会）

1. **沉淀经验 / 案例 / 反例（最推荐）**
   - 通过 Issue 模板提交新游戏拆解、失败教训、或现有基因的 `fits`/`conflicts` 关系边。
   - 特别欢迎 **Steam 与 Simon Tatham 合集之外** 的来源：开源独立游戏、桌游规则、叙事/合作/无障碍设计，以及带真实来源链接与许可说明的复盘。
   - 严格区分**可观察事实**（`observations`）与**设计推断**（`description` / `gene_refs`）。

2. **提出有来源的演化创意**
   - 在线打开 [组合台](https://tiee7.github.io/Game-Idea-Lab/apps/) 或用 `apps/engine.js` 的 `explore()` 派生带 `parent_ids` 的变体提案（如 `idea.reef-glide`、`idea.reef-draft`、`idea.reef-parry`）。
   - 未做出可玩版本前，只写入 `ideas/catalog.json`，**不要**在 `ideas/designs.json` 登记空入口。

3. **认领或开发高质量新原型**
   - 先过 [docs/LESSONS.md](docs/LESSONS.md) 的「开工前乐趣门禁」。
   - 直接用脚手架起目录，自动带齐纯逻辑模块、测试模板、手机触控防误选与全屏按钮：

```sh
node tools/scaffold.mjs my-game --title "我的游戏" --parent idea.reef --category 消除
```

   - 实现规则与界面后，补齐单元测试 `apps/<slug>.test.mjs` 和浏览器回归 `apps/<slug>/smoke.py`。
   - 准备上架游戏厅时，按 [apps/README.md](apps/README.md) 使用 `node tools/register.mjs --dry-run <slug>` 预检（支持 `idea_id` 复用演化提案、`parent_ids` 新建分支与旧 `draw` 模式），分类须从 `taxonomy/design.schema.json` 的 13 个主类中选择；随后运行 `python apps/capture.py <slug>` 生成真实截图、`node tools/covers.mjs` 生成封面。

4. **工程、无障碍与工具改进**
   - 欢迎修复移动端触控、读屏、软键盘、Firefox/WebKit 兼容性、离线打包体积与游戏厅标签收敛问题。

## 本地环境与必跑校验

依赖：Python 3.11+、Node 22+（可选 Chromium / Playwright 用于截图与浏览器测试）。

```sh
python -m pip install -r apps/requirements.txt
# 如需本地浏览器测试或截图：
# python -m playwright install chromium

# 核心校验（CI 也会自动执行）
python apps/check.py
python -m unittest discover -s apps
node --test apps/*.test.mjs
```

本地预览仓库：

```sh
python -m http.server 3000 --bind 127.0.0.1
```

访问 `http://127.0.0.1:3000/`（游戏厅）或 `http://127.0.0.1:3000/apps/`（创意实验室）。

## 数据与许可规范

- **稳定 ID**：格式为 `kind.slug`，一经合并不要改名；淘汰内容将 `status` 改为 `archived` 并保留历史。
- **版本递增**：修改对象内容时递增 `version`；若修改了 `idea.version`，必须同步更新对应 `ideas/designs.json` 中的 `idea_version`。
- **隐私与授权**：见 [LICENSE.md](LICENSE.md)（代码 Apache-2.0、Skills MIT、指定方法论 CC BY-SA 4.0、列明数据库 ODbL 1.0）。**严禁提交未经许可的第三方美术/音频素材或未获授权的个人试玩数据。**
- **重大变更**：涉及分类体系、架构或产品重心调整时，请在 `decisions/` 新增一条 Markdown 决策记录。
