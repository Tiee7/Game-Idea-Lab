# 炉脉巡者 · #122 逐款验收

固定组合由 `node tools/production300.mjs --draw 122` 复现；对应 16 维和实际玩法保存在 [spec.json](spec.json)。本作是一款三层环轨即时动作角色扮演短战役：移动、近战、弹反、闪步与设备连线都在同一场实时战斗中结算。完成三圈并选择两次改装后，第三圈首领可击败并显示胜利结算。

## 已执行检查

| 范围 | 结果 | 证据 |
|---|---|---|
| 确定性规则 | 通过，11 项 | `node --test apps/furnace-ward.test.mjs`。覆盖环轨移动、部署范围、邻接连线、供能、熔座产出、裂隙保护、炉心伤害、弹反、挥击冷却 / 失衡重击、闪步、三圈升级与胜负、暂停和旧存档迁移。 |
| 全仓 Node | 通过，737 项 | `node --test apps/*.test.mjs`。 |
| Python 与数据 | 通过，4 项；数据检查通过 | `python -m unittest discover -s apps`；`python apps/check.py`（107 来源、148 基因、106 案例、135 创意）。 |
| 组合台与截图档案 | 通过 | `python apps/series_smoke.py furnace-ward`。从大厅选本作、浏览两张图、16 维回填、撤销、档案保存与返回均通过。 |
| 实机截图 | 通过，2 张 | `python apps/capture.py furnace-ward` 实际操作开局、放置熔座 / 护轨、接线并等待裂隙预警后截取游戏区域。图像为 [开局](../shots/furnace-ward-1.png) 和 [供能后预警](../shots/furnace-ward-2.png)，尺寸 881×587，状态不同。 |
| 本机浏览器 | 通过 | `python apps/furnace-ward/smoke.py`。开始、移动、攻击、暂停刷新续接、取消重开、部署 / 接线、320 / 375 / 430 / 768 / 1280px 无横向溢出、手机控件至少 44px，以及三圈首领路线和两次改装均通过。 |
| 公开 Pages | 通过 | `python apps/furnace-ward/smoke.py --public` 同样完成全路线；`python apps/arcade_smoke.py --public` 通过公开游戏厅目录、封面、筛选与入口回归。 |
| 离线试玩 | 通过 | 从 126 款游戏包构建 `/tmp/Game-Idea-Lab-126-final.html`，运行 `python tools/offline_smoke.py /tmp/Game-Idea-Lab-126-final.html furnace-ward`；本作和组合台回程通过。 |
| 发布 | 通过 | commit `860eb31` 已推送 main；GitHub CI `52962065209` 与 Pages 部署 `52962063013` 成功。公开试玩地址：[炉脉巡者](https://tiee7.github.io/Game-Idea-Lab/apps/furnace-ward/)。 |

触屏来自 Chromium 触控模拟，没有实体手机测试；没有真人趣味评价或不同 GPU 帧率结论。Three.js 不可用时会切换到可操作的平面视图。以上检查不把这些未执行项目记作通过。
