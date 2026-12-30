# 蓝渊猎潜 · 逐款验收

2026-12-30 · #68 · 载具战斗 · 第一人称 FPS · 猎杀潜艇

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/glassfin/) · [策划](spec.json) · [规则测试](../glassfin.test.mjs)

## 战斗与重试

在深海击穿猎鲸号的五十四层装甲。装填时靠走位躲开已锁定的水雷。打掉攻势能争到连射时间，先攻母舰则会更快触发密集布雷。

按住发射鱼雷，四发后装填。移动潜艇避开水雷终点，震荡清雷但会停火。瞄准猎鲸号的前进方向，鱼雷需要半秒抵达。红圈转绿表示威胁已避开。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`glassfin` 的操作](../salvo/routes.json)，约 10.1 秒触发「猎鲸号解体，航道已清空」，剩余耐久 5/5，得分 1380。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「鱼雷舱进水，换位避开已锁定的水雷」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[潜艇穿过珊瑚海沟](../shots/glassfin-1.png)、[鱼雷与水雷交错的航道](../shots/glassfin-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/glassfin.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py glassfin
python apps/series_smoke.py glassfin
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html glassfin
```
