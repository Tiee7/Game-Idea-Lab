# 雾砦誓约 · 逐款验收

制作编号：#99 · 主分类：角色扮演 · 游戏厅标签：策略 / 动作 · 验收日期：2026-12-30 · 状态：已验收，公开可玩。

## 玩法与实现

- 固定 16 维组合见 [spec.json](spec.json)。玩家从五名誓约者中选两位，亲自走位并向面朝方向刺击前三格；同伴会以不同射程、攻速或专长自动协防。固定三轮分别派出 5、7、8 名敌人，最后一轮出现誓约破坏者。
- 敌军从八个边门逐批进入，贴近雾心后以红圈预告蓄力，蓄力结束才造成核心伤害。玩家在前两轮后从星炬塔、缚雾根、回响井中选一座并放进有效网格格点；站桩只靠同伴和设施会输，走位突刺则有可复现的全战役胜利路线。
- Three.js 程序生成九乘九雾砦、中央晶核、边门、操作员、同伴、敌影和守备设施。WebGL 不可用时，二维地图仍支持编队、移动、攻击和建设。
- 两张截图由浏览器真实点击和按键复录，WebP 封面由首张实机图生成：[开局与首名敌影](../shots/fogpledge-1.png)、[交战中的砦线](../shots/fogpledge-2.png)。

## 已执行检查

- `node --test apps/fogpledge.test.mjs`：16 项规则通过，覆盖编队唯一性、角色专长、攻击与蓄力、建设限制、设施效果、失败冻结、可靠三轮胜利和站桩失败。
- `node --test apps/*.test.mjs tools/*.test.mjs`：全仓 469 项通过；`python -m unittest discover -s apps`：4 项通过；`python apps/check.py`：107 来源、148 基因、106 案例、112 创意结构与引用通过；`node tools/production300.mjs`：配额校验通过。
- `python apps/fogpledge/smoke.py` 与 `python apps/fogpledge/smoke.py --public`：本地及 GitHub Pages 上的 Chromium 验证 Three.js、禁用 WebGL 后的二维回退、两人编队、键盘和触屏移动攻击、暂停重开、首轮建造、第二轮部署、返回游戏厅并找到 #99 卡片，320–1280px 无横向溢出。
- `python apps/portrait_smoke.py fogpledge`：手机纵向布局、44px 触控热区和导航通过；`python apps/series_smoke.py fogpledge`：组合回填、选择、撤销与档案往返通过。
- `python apps/arcade_smoke.py` 与 `python apps/arcade_smoke.py --public`：本地和线上游戏厅目录、分类、收藏与截图浏览通过。
- `node tools/engines/pack.mjs /tmp/Game-Idea-Lab-fogpledge.html` 构建出 103 款、30,376 KiB 离线包；`python tools/offline_smoke.py /tmp/Game-Idea-Lab-fogpledge.html fogpledge`：断网进入本作并返回组合台通过。
- GitHub CI [52786370693](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52786370693) 与 Pages 部署 [52786368832](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52786368832) 成功。公开入口：[雾砦誓约](https://tiee7.github.io/Game-Idea-Lab/apps/fogpledge/)。

## 验收边界

已核对公开页面与浏览器设备模拟，没有记录实体手机/GPU 帧率或真人玩家的主观体验。
