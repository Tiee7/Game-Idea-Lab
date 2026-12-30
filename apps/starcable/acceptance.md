# 星缆守夜 · 逐款验收

制作编号：#102 · 主分类：战棋 · 游戏厅标签：策略 / 肉鸽 · 验收日期：2026-12-30 · 状态：已验收，公开可玩。

## 玩法与实现

- 固定 16 维组合由 `node tools/production300.mjs --draw 102` 复现，完整记录在 [spec.json](spec.json)。十节点星缆图上藏有三枚星芯；舟手、测绘师和守夜人每轮各行动一次，玩家自由安排先后。舟手驾驶并回收星芯，测绘师扫描或压制，守夜人攻击或架盾；敌影随后向归灯塔推进。
- 第三、第六轮结束后各选一项永久改装。第九轮结束时带回三枚星芯并让核心保持完整才能获胜。公开红色裂隙驶入即败，但地图生成保证星芯有绕行路线。
- Phaser 绘制分岔星图、缆线、队员飞舟、星芯、裂隙、敌影和移动方向。移动端使用独立的航点按钮操作；暂停、重开、换图与完整规则均可从游戏页访问。两张实际游玩截图为[测绘揭示星图](../shots/starcable-1.png)和[飞舟收回星芯](../shots/starcable-2.png)，封面由首张实机图生成。

## 已执行检查

- `node --test apps/starcable.test.mjs`：16 项规则测试通过，覆盖 80 个连续种子的星芯绕行、自由行动顺序、资源、移动、搜寻、敌影、裂隙、两次改装和胜负；公开信息策略在固定 #102 种子中完成完整三波。
- `python apps/starcable/smoke.py` 与 `python apps/starcable/smoke.py --public`：本机和公网 Chromium 均用页面按钮完成移动、扫描、压制、攻击、架盾、整备、暂停/恢复、重开及 #102 完整胜利路线；公网检查从游戏厅卡片进入。
- `python apps/portrait_smoke.py starcable`：320、375、430px 竖屏无横向溢出；游戏厅和全屏控件点按范围不少于 44px。
- `python apps/series_smoke.py starcable`：游戏厅截图、试玩入口、组合方案回填/撤销、灵感选择和档案往返通过。`python apps/arcade_smoke.py --public`：公网目录与《白俄罗斯方块》无尽模式及 18 行炸弹商店流程通过。
- `node tools/engines/pack.mjs /tmp/Game-Idea-Lab-102-final.html`：单文件离线包收录 106 款（30,756 KiB）；`python tools/offline_smoke.py /tmp/Game-Idea-Lab-102-final.html starcable` 验证本作断网入口和工作室旋转、锁定、编辑、返回通过。
- `python apps/check.py` 与 `node tools/production300.mjs`：创意引用、16 维组合和配额通过；全仓 `node --test apps/*.test.mjs` 的 505 项测试、`python -m unittest discover -s apps` 的 4 项测试与工具语法检查通过。
- GitHub [CI](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52814606937) 和 [Pages 部署](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52814603911)均通过。公开入口：[星缆守夜](https://tiee7.github.io/Game-Idea-Lab/apps/starcable/)；可从[在线游戏厅](https://tiee7.github.io/Game-Idea-Lab/#games)搜索进入。

## 验收边界

固定种子的完整胜利路线、本机与公开浏览器操作、游戏厅和断网入口均已核验。未记录实体手机/GPU 帧率或真人玩家主观体验；这些检查不作为本次通过依据。
