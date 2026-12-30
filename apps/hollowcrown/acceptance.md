# 暮城夺冠 · 逐款验收

2026-12-30 · #88 · 大逃杀 · 第一人称 FPS · 暮色决圈

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/hollowcrown/) · [策划](spec.json) · [规则测试](../hollowcrown.test.mjs)

## 战斗与重试

在缩小的暮色结界内击败最后一名骑士。隐身等对手厮杀更安全，但会错失补枪回血。抢占内圈能躲过缩圈，也会陷入多方火线。

移动并横拖转向射击，隐身解除所有锁定，可隐蔽三秒或提前开火现身。红线外持续扣血。对手之间也会交火，亲自补枪击倒可回二十点生命。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`hollowcrown` 的操作](../salvo/routes.json)，约 11.0 秒触发「暮色降临，你是最后的骑士」，剩余耐久 100/100，得分 1380。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「被淘汰，避开交叉火力再进圈」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[结界中的竞技场](../shots/hollowcrown-1.png)、[转身寻找新的射击角度](../shots/hollowcrown-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/hollowcrown.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py hollowcrown
python apps/series_smoke.py hollowcrown
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html hollowcrown
```
