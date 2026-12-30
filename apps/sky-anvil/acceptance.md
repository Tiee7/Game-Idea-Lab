# 云砧远征 · 逐款验收

制作编号：#100 · 主分类：动作角色扮演 · 游戏厅标签：动作 / 策略 · 验收日期：2026-12-30 · 状态：已验收，公开可玩。

## 玩法与实现

- 固定 16 维组合由 `node tools/production300.mjs --draw 100` 复现，完整记录在 [spec.json](spec.json)。三人小队实时行动：玩家操控一名队员走位、按住攻击或闪步；两名同伴自动靠近并攻击射程内目标。按 Tab 顺序交接主控，头像可直接切换。敌人攻击前会显示红色落点；离开落点能躲开，托尔护阵能挡下一击。
- 每座浮岛有两处晶脉、固定守军和风暴计时。采矿会令主控队员停留在晶脉附近；奥林采集较快且多得一份合金。玩家可以先清敌降低停留风险，也能先冒险取资源。清除守军、回收两处晶脉并到达航路闸才可离岛；两段中场分别选择增产、护层或冲刺改装。
- Three.js 程序生成三座有不同轮廓、岩障、航路闸和矿脉位置的浮岛、五名操作员、三类敌人、预警与生命条。WebGL 不可用时二维地图保留走位、攻击和目标选择。记录刷新后保存在当前浏览器。
- 两张截图由 Chromium 真实操作页面控件与键盘录制：[编队抵达铜帆栈岛](../shots/sky-anvil-1.png)、[前线预警与交战](../shots/sky-anvil-2.png)。游戏厅封面从首张真实截图生成。

## 已执行检查

- `node --test apps/sky-anvil.test.mjs`：10 项规则测试，包含编队、移动边界、警告闪避、连续攻击、奥林采矿、托尔护阵、涅弥娅急救、撤离条件、升级和确定性三岛通关。
- `node --test apps/*.test.mjs tools/*.test.mjs`：全仓 479 项通过；`python -m unittest discover -s apps`：4 项通过；`python apps/check.py`：113 份创意和引用结构通过；`node tools/production300.mjs`：300 款配额总和及分类账通过。
- `python apps/sky-anvil/smoke.py` 与 `python apps/sky-anvil/smoke.py --public`：本地和 GitHub Pages 都验证 Three.js、禁用 WebGL 后二维回退、三人编队、Tab 轮换、持续移动、按住连续攻击、闪步、暂停重开及 320–1280px 无横向溢出。
- `python apps/portrait_smoke.py sky-anvil`：手机纵向布局与控件通过；`python apps/series_smoke.py sky-anvil`：游戏厅截图、固定 16 维回填、撤销、档案入口和返回通过。
- `python apps/arcade_smoke.py` 与 `python apps/arcade_smoke.py --public`：本地与线上游戏厅目录、筛选、相册、白俄罗斯方块炸弹商店和返回流程通过。
- `node tools/engines/pack.mjs /tmp/Game-Idea-Lab-sky-anvil.html`：构建 104 款、30,631 KiB 离线包；`python tools/offline_smoke.py /tmp/Game-Idea-Lab-sky-anvil.html sky-anvil`：断网启动本作及返回组合台通过。
- GitHub CI 和 Pages 部署均成功，链接见 [开发记录](../../docs/LOG.md)。公开入口：[云砧远征](https://tiee7.github.io/Game-Idea-Lab/apps/sky-anvil/)。

## 验收边界

验收来自规则测试、浏览器设备模拟和公开站点检查；未记录实体手机/GPU 帧率或真人玩家主观反馈。
