# #113《熔线群岛》验收记录

状态：已验收。2026-12-31；固定制作槽 #113，主分类 `gene.adventure`。

## 玩法交付

维修艇连续穿越三段、每段 300 米的浮岛航程，与巡检艇竞速并守护炉心。每段可在一处危险、两枚可收集锻芯的外环，和更快、三处危险的内航间选择。红色危险线在 47 米前预告，玩家可侧移切线、刹车或在安装护网后主动挡击。每次离岛从磁脉线圈、相位护网、引锻牵头中选择一件，并安装到船首、左舷或尾机；路线、模块与硬点都会改变下一段的速度、耐久或锻芯储备。

Three.js 使用本地原创几何、PBR 材质、阴影和程序生成工业面板纹理；模型没有引用外部图片或模型。没有 WebGL 2 时会切到可操作的简化航图。游戏位于 [熔线群岛入口](https://tiee7.github.io/Game-Idea-Lab/apps/molten-isles/)，已排在游戏厅第二张卡片；三张支路只在岛坞公共端点连接，中间不交叉。

## 已执行检查

- `node tools/production300.mjs --draw 113`：复现 `gene.adventure, gene.draft, gene.place, gene.duel, gene.planar, gene.record, gene.expand, gene.hazard, gene.factoryworld, gene.driver, gene.islands, gene.protect, gene.tension, gene.volume, gene.fast, gene.long`，与 `spec.json` 和登记创意一致。
- `node --test apps/molten-isles.test.mjs`：8 项规则测试通过，覆盖固定种子、双路径不交叉、模块与硬点、过载、护网、撞击、锻芯、暂停、失败和完整三岛胜利。
- `node --test apps/*.test.mjs`：全仓 625 项通过。
- `python apps/check.py`：来源 107、基因 148、案例 106、创意 126，校验通过。
- `python apps/molten-isles/smoke.py`：Chromium 六档宽度（320 / 375 / 430 / 740 / 821 / 1280）无横向溢出；触屏选航线、模块与硬点，侧移和加速躲避预警，使用过载和护网，暂停 / 续接 / 重开；真实完成三岛路线并替换三件模块。
- `python apps/molten-isles/smoke.py --public`：公开 Pages 上复跑六档布局和完整三岛路线，三座炉岛均保住，终局成功，未出现页面或资源错误。
- 公开 Chromium 入口检查：从游戏厅点击《熔线群岛》进入泊位，再点游戏厅返回并找到该卡片。
- `python apps/series_smoke.py molten-isles`、`python apps/portrait_smoke.py molten-isles`：组合台 / 创意档案往返、320 / 375 / 430 竖屏入口通过。
- `python apps/arcade_smoke.py --public`：公开目录、搜索、收藏、截图画廊和既有关键游戏回归通过。
- Chromium 禁用 WebGL 的 375px 冒烟：简化航图可绘制、选路线、启航和加速。
- `python apps/capture.py molten-isles`、`node tools/covers.mjs molten-isles`：生成并人工核对 [岛坞画面](../shots/molten-isles-1.png) 和 [飞行预警画面](../shots/molten-isles-2.png)，以及游戏厅 WebP 封面。
- `node tools/engines/pack.mjs /tmp/Game-Idea-Lab-113.html`：117 款可玩游戏、32,326 KiB；`python tools/offline_smoke.py /tmp/Game-Idea-Lab-113.html molten-isles`：离线入口与返回工作室通过。
- [CI run 52890947914](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52890947914) 与 [Pages run 52890945817](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52890945817) 均成功；公开入口 HTTP 200。

## 测试边界

浏览器检查使用 Chromium 与触屏视口模拟，不代表实体手机帧率或真人试玩评价。禁用 WebGL 检查覆盖简化航图启动、操控和加速，没有模拟其完整三岛通关。
