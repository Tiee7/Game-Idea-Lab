# 墓园霆链 · 逐款验收

2026-12-30 · #84 · 幸存者类 · 第一人称 FPS · 连锁灭魂

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/cryptvolt/) · [策划](spec.json) · [规则测试](../cryptvolt.test.mjs)

## 战斗与重试

游走躲过自爆，在四十秒内击破二十四只游魂。游魂稀疏时先开火可能只击伤一只。绕过墓碑重新聚拢敌群，连杀可更早放下下一根诱饵。

移动并横拖转向，雷枪最多串联五只游魂。聚魂会在前方放下诱饵。发红的游魂将要自爆，倒退保持距离。射击聚集的幽灵能快速充回聚魂。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`cryptvolt` 的操作](../salvo/routes.json)，约 19.9 秒触发「游魂溃散，墓园重归寂静」，剩余耐久 100/100，得分 3460。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「红光亮起时退半步，绕碑避开自爆」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[墓碑间出现的游魂](../shots/cryptvolt-1.png)、[电弧枪压制聚集的敌人](../shots/cryptvolt-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/cryptvolt.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py cryptvolt
python apps/series_smoke.py cryptvolt
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html cryptvolt
```
