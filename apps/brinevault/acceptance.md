# 潮港夺箱 · 逐款验收

2026-12-30 · #85 · 撤离射击 · 第一人称 FPS · 重载撤离

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/brinevault/) · [策划](spec.json) · [规则测试](../brinevault.test.mjs)

## 战斗与重试

取回三只金箱并回到青色的撤离光柱。击落首批运输艇后增援会逼近，携带黄金减速。下次可先移动到回程路线旁再击落目标。

移动靠近金箱自动拾取，横拖转向射击，磁吸会牵引七米内的全部金箱。雷达金点是货物，青点是码头。红灯预告双发导弹，利用货柜阻挡火线。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`brinevault` 的操作](../salvo/routes.json)，约 9.4 秒触发「三箱黄金已登船，顺利离港」，剩余耐久 100/100，得分 1490。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「护甲被击穿，先借货柜挡住追击」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[港口货箱与哨兵](../shots/brinevault-1.png)、[掩体间突入取货](../shots/brinevault-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/brinevault.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py brinevault
python apps/series_smoke.py brinevault
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html brinevault
```
