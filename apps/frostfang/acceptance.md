# 雪岭破围 · 逐款验收

2026-12-30 · #80 · 跑酷 · 第三人称 TPS · 雪坡突袭

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/frostfang/) · [策划](spec.json) · [规则测试](../frostfang.test.mjs)

## 战斗与重试

抵达山脚前，在空中击落八架围猎机。起跳能闪过冰墙并瞄准高处，落地后需要等到弹簧复位。提早起跳可以追击更多敌机。

左右滑行，按住开火击碎冰墙。腾跃时自动仰射前方敌机并飞越冰墙。跳起后横向转弯较慢。先对正敌机，再按腾跃。冰墙逼近时也可用跳跃躲避。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`frostfang` 的操作](../salvo/routes.json)，约 20.9 秒触发「空中威胁解除，雪岭突围成功！」，剩余耐久 5/6，得分 2650。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「撞上了冰墙。落地前向缺口滑行」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[从雪山高处出发](../shots/frostfang-1.png)、[滑过冰墙拦截无人机](../shots/frostfang-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/frostfang.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py frostfang
python apps/series_smoke.py frostfang
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html frostfang
```
