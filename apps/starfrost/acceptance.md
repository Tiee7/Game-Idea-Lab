# 雪原堡垒 · 逐款验收

2026-12-30 · #87 · 据点防守 · 第一人称 FPS · 冰箭守核

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/starfrost/) · [策划](spec.json) · [规则测试](../starfrost.test.mjs)

## 战斗与重试

拦住三波飞翼，守住身后的反应堆。连续射中同一目标能稳妥击落它，分散射击则能用碎冰收割整群，过早引爆会错过下一批俯冲。

移动并横拖转向射冰箭，命中减速三秒。碎冰会击碎所有挂霜的飞翼。橙色警示条越长，敌机离反应堆越近。先给最快的一架挂霜，转火时再碎冰。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`starfrost` 的操作](../salvo/routes.json)，约 28.1 秒触发「三波攻势瓦解，反应堆安全」，剩余耐久 90/100，得分 2450。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「反应堆失守，给最快的飞翼挂霜」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[冰原反应堆与飞翼群](../shots/starfrost-1.png)、[冰箭命中后转向](../shots/starfrost-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/starfrost.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py starfrost
python apps/series_smoke.py starfrost
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html starfrost
```
