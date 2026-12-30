# 飞轨拦截 · 逐款验收

2026-12-30 · #71 · 驾驶模拟 · 第一人称 FPS · 列车追击

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/skyrail/) · [策划](spec.json) · [规则测试](../skyrail.test.mjs)

## 战斗与重试

保护列车，穿过一千米封锁线抵达隧道。割钩快却不能消灭追兵。拖拽会导致失速，判断何时牺牲当前速度解开所有拖钩。

前推提速，左右换轨，持续照射机体或亮黄钩头。甩钩全解，但会损失速度。拖钩落在所在轨道就会挂车。换轨可避开落钩，速度过低时车体持续受损。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`skyrail` 的操作](../salvo/routes.json)，约 18.2 秒触发「列车冲入隧道，追击终止」，剩余耐久 100/100，得分 2030。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「列车被拖停，注意先松钩再提速」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[疾行的轨道列车](../shots/skyrail-1.png)、[换轨追踪机械飞钩](../shots/skyrail-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/skyrail.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py skyrail
python apps/series_smoke.py skyrail
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html skyrail
```
