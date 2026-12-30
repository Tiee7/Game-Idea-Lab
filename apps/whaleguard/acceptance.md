# 云鲸护航 · 逐款验收

2026-12-30 · #94 · 飞行模拟 · 第三人称 TPS · 天鲸护送

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/whaleguard/) · [策划](spec.json) · [规则测试](../whaleguard.test.mjs)

## 战斗与重试

护送云鲸飞越一千米高空猎场。提前击落一侧猎艇，另一侧可能已经挂索。留住翼刃来救回速度，避免鲸背持续受伤。

瞄准两侧飞艇射击。向挂索的飞艇靠近再点掠切，能切断附近的拖索并击落飞艇。蓝鲸越慢，下一批猎艇越容易追上。优先击落已经挂索的目标，清空拖索即可恢复航速。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`whaleguard` 的操作](../salvo/routes.json)，约 27.0 秒触发「云鲸抵达新家园」，剩余耐久 9/9，得分 3120。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「钩索撕裂了鲸背」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[云鲸与两侧捕猎艇](../shots/whaleguard-1.png)、[飞近猎艇切断钩索](../shots/whaleguard-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/whaleguard.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py whaleguard
python apps/series_smoke.py whaleguard
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html whaleguard
```
