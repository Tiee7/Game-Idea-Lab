# 风楔斗界 · 逐款验收

作品编号：#65 · 主分类：格斗 · 游戏厅标签：动作 / 策略 · 验收日期：2026-12-30 · 状态：通过

## 验收内容

- 本作与《炉誓回环》的即时环形闪避反击不同，采用三线格斗场上的双角色轮流命令：车手控制惯性滑车与近远攻击，护阵者在守核、织线和保留资源间取舍。
- 五场连续战役包含逐场不同的障碍和风险格、路线选择、持久工坊升级、保存续战和终擂三线封印。危险格在执行前预览，踩入会输；攻击预告公开后，玩家能决定拦截、接受伤害或打断敌招。
- Three.js 视图使用 PBR 金属、实体风轨和格斗者，并保留二维兼容模式。无外部模型或联网依赖。
- 两张截图由 Chromium 在实际操作中捕获：首场攻击预告与滑车站位，以及快拳打断风灵预告招式，见 [#1](../shots/kite-brawl-1.png) 和 [#2](../shots/kite-brawl-2.png)。
- 320、375、430、768、1280px 视口通过布局和触控检查；根目录游戏厅卡片、试玩页和返回路径均可用。

## 实际检查

- `node --test apps/kite-brawl.test.mjs`：11 项规则测试通过，包含轨迹与刹车、危险格、近远攻击、资源、护阵线交叉、五场路线可达性和最终三线封印。
- `python apps/kite-brawl/smoke.py`：Three.js 软件 WebGL 渲染器下通过 320–1280px 视口、首场操作、护阵、路线、工坊、暂停、重开和移动触控。此环境报告为 `three-software`，不代表实体显卡性能。
- `python apps/kite-brawl/smoke.py --public`：同一组 Three.js 与移动操作检查在已部署的 GitHub Pages 页面通过。
- `python apps/kite-brawl/smoke.py --flat`：二维兼容渲染下完整打通五场战役，并通过战斗、暂停、重开和移动触控。
- `python apps/capture.py kite-brawl`：按策划步骤捕获两张实际游戏画面；检查了画面构图。
- `python apps/series_smoke.py kite-brawl`：游戏厅入口、截图、组合台往返、选择、撤销和创意档案流程通过。
- `python apps/arcade_smoke.py`：本地游戏厅筛选、收藏、游戏入口、返回路径、移动端以及白俄罗斯方块无尽与商店流程通过。
- `python apps/arcade_smoke.py --public`：公网目录 75 款入口、筛选、截图、移动导航和白俄罗斯方块商店流程通过。
- `node tools/engines/pack.mjs /workspace/Game-Idea-Lab-offline-check.html` 与 `python tools/offline_smoke.py /workspace/Game-Idea-Lab-offline-check.html`：单文件包收录 75 款游戏；全部入口、工作室抽取、锁定、编辑和返回流程断网通过。
- `python apps/check.py`：来源、基因、案例、创意 schema 和跨库引用检查通过（107 条来源、148 个基因、106 个案例、78 份创意）。
- `node --test apps/*.test.mjs`：353 项通过；`python -m unittest discover -s apps`：4 项通过。
- `node tools/production300.mjs --draw 65`：复现本作记录的 16 维组合；`node tools/register.mjs --dry-run kite-brawl` 与登记检查通过。

当前记录覆盖本地 Chromium 和软件 WebGL。真人试玩、实体手机、实体显卡性能及不同设备联机均未验证。
