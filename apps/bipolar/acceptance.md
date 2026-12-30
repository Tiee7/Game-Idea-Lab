# 双极环域（#106）验收记录

状态：**制作中；已部署为公开预览，暂不计入 300 款完成数。**

## 已核验

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| 独立玩法与规则 | 通过 | `apps/bipolar.test.mjs`：12 项规则测试；两种角色、信标控制、核心压力、回合与扩环胜负规则均受测。 |
| 公开入口与单人可玩 | 通过 | `python apps/bipolar/smoke.py --public`：从线上游戏厅卡片进入，375px 触屏移动、暂停、继续、重开均通过。 |
| 双端回合同步 | 通过 | `python apps/bipolar/smoke.py`：两个本机浏览器经项目房间服务完成回合归属、状态同步、六轮扩环、暂停与断线回练习。 |
| 大厅、组合台、归档与移动布局 | 通过 | `python apps/arcade_smoke.py --public`、`python apps/series_smoke.py bipolar`、`python apps/portrait_smoke.py bipolar`。 |
| 真实画面 | 已生成 | `apps/shots/bipolar-1.png`、`apps/shots/bipolar-2.png`；Phaser 实机画面。 |
| 离线包 | 通过 | `/tmp/Game-Idea-Lab-106-final.html` 的 `bipolar` 离线冒烟检查通过。 |
| 全仓回归与上线 | 通过 | 554 个 Node 测试、4 个 Python 测试通过；GitHub CI 和 Pages 部署通过。 |

## 未通过项与影响

在 GitHub Pages 公共页面上用当前 Cloud 浏览器开两个客户端并交换邀请时，未能取得 ICE candidate；页面报告“浏览器无法直连，请使用本地房间服务”。静态 Pages 没有托管房间服务，也没有 TURN 中继。因而目前只证实本机房间服务下的联机消息同步，未证实真实公网两端能建立连接。

单人练习现在可以从公开游戏厅正常游玩。本作的联机标签是主要玩法的一部分，故在真实网络复验或提供受控联机中继前，保持制作中，不把本地双端测试写成公网通过。
