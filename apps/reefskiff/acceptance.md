# 珊瑚猎雷 · 逐款验收

2026-12-30 · #76 · 载具战斗 · 第三人称 TPS · 舰队反击

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/reefskiff/) · [策划](spec.json) · [规则测试](../reefskiff.test.mjs)

## 战斗与重试

在潮汐封锁前击沉海峡里的三艘战舰。反雷不消耗弹药但有冷却，故意撞向密集鱼雷能一次打回多发，也可能挨炸。

左右掌舵，拖动开炮。鱼雷接近时按反雷，脉冲能把鱼雷弹回敌舰。白色尾迹指向来雷，亮起金圈时最适合反击。反雷充能期间走位避开下一波。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`reefskiff` 的操作](../salvo/routes.json)，约 14.4 秒触发「海峡封锁解除了！」，剩余耐久 5/6，得分 1862。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「船底破裂。鱼雷进入金圈，再开脉冲」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[珊瑚礁上的封锁舰队](../shots/reefskiff-1.png)、[绕开敌舰鱼雷](../shots/reefskiff-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/reefskiff.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py reefskiff
python apps/series_smoke.py reefskiff
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html reefskiff
```
