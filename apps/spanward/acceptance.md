# 跨脊群岛 · 验收记录

**状态：本地验收通过。** 本记录只说明仓库内代码和 Chromium 自动实操的结果；没有记录真人难度评价或跨设备联机测试。

## 已核对

- `node --test apps/spanward.test.mjs`：9 项规则测试通过，覆盖三章路线、双段吊装、禁止交叉、平台跳跃、对手推进、配重、行动耗尽、升级、重试和损坏/交叉存档拒绝。
- `python apps/spanward/smoke.py`：Chromium 实际从页面开始，建造双跨、跳跃、暂停、刷新续战；从首章重开并通过三章，验证升级、手机候选按钮和 320–1280px 无横向溢出。
- `python apps/capture.py spanward`：使用真实页面输入生成 `shots/spanward-1.png` 与 `shots/spanward-2.png`；第一张展示首章开局，第二张展示蓝色栈桥建成后的跳跃。
- `python apps/check.py`：目录入口、分类基因、创意和设计登记全仓校验通过（62 个作品登记）。
- `node tools/production300.mjs --draw 62`：复现 `gene.platform` 主分类和全部 16 维组合；与 `spec.json` 的 `gene_refs` 一致。
- 封面从首张实机图编码为 `apps/covers/spanward.webp`，组合台使用本机图片资源。
- `python tools/offline_smoke.py /tmp/Game-Idea-Lab-spanward.html`：离线打包后 62 款目录入口逐个打开并通过浏览器检查，包含《跨脊群岛》。
- `python apps/series_smoke.py spanward`：组合台往返、组合维度撤销、收藏档案和截图登记通过。

## 技术和范围

游戏通过本地 Phaser Canvas 运行，不请求网络素材或服务。模式是单人、回合制三章战役；没有真实联机。手机用舞台下方的 44px 候选按钮选平台，桌面可直接点地图节点。

仓库离线单文件包含 62 款可玩入口；全仓离线检查也已通过。
