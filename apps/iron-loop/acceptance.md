# 锈环回声 · 验收记录

作品编号：#63 · 分类：动作 · 验收日期：2026-12-30 · 状态：通过

## 验收内容

- 环港、铸造区、返回环港与反应堆构成完整三片区路线；环港 2 号门、铸造回路、6 号继电器和反应堆三处继电器按顺序门控。
- 铺设继电器消耗电荷与合金；红色脉冲会公开目标节点，玩家须驶到节点并在最后 0.58 秒弹反。成功返还电荷，漏掉脉冲会损伤核心，有限护卫可拦下一次冲击。
- 浏览器规则测试覆盖完整通关、距离与时机门槛、护卫、失血失败冻结和环轨绕行。
- 375 像素触屏下完成首次安装，计分和铸造门目标正确；重开回到简报状态，无水平溢出或页面错误。
- 三张实机截图从真实浏览器局面捕获，记录简报、首次接线和红色脉冲预警，见 [#1](../shots/iron-loop-1.png)、[#2](../shots/iron-loop-2.png) 和 [#3](../shots/iron-loop-3.png)。

## 实际检查

- `node --test apps/iron-loop.test.mjs`：6 项规则测试通过。
- `python apps/iron-loop/smoke.py`：375 像素触控、安装、门控、重开和无溢出通过。
- `python apps/series_smoke.py iron-loop`：游戏厅截图、组合台 16 维回填与撤销、创意档案往返通过。
- `python apps/capture.py iron-loop`：三张真实游玩截图重新捕获。
- `python apps/arcade_smoke.py` 与 `python apps/arcade_smoke.py --public`：本地目录和已发布站点的游戏厅往返检查通过。
- `python tools/offline_smoke.py /tmp/Game-Idea-Lab-offline.html`：离线包内已登记游戏入口通过。

本记录基于自动化浏览器与规则检查，不代表真人试玩评价。实体手机、不同设备之间的公网联机与实体 GPU 帧率未验证。
