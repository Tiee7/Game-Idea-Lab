# 霓虹飞轮 · 逐款验收

2026-12-30 · #78 · 竞速 · 第三人称 TPS · 武装竞速

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/driftbyte/) · [策划](spec.json) · [规则测试](../driftbyte.test.mjs)

## 战斗与重试

让对手打滑两次并在高架赛道率先冲线。先射击能防止对手拉开距离，在尾流区克制射击则更快攒满冲刺。冲刺中可追下一辆。

左右压车，按住射击使前车打滑。跟入青色尾流可充能，攒满后开启超频。被你打滑的车辆无法提供尾流。等青条满了再开火，冲刺到下一辆车身后。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`driftbyte` 的操作](../salvo/routes.json)，约 26.4 秒触发「率先冲线！整座高架都是你的」，剩余耐久 5/6，得分 551。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「机车停摆。红雷落下时变道或击退落雷的前车」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[霓虹高架发车](../shots/driftbyte-1.png)、[在霓虹赛道上变线追击](../shots/driftbyte-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/driftbyte.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py driftbyte
python apps/series_smoke.py driftbyte
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html driftbyte
```
