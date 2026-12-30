# 赤廊突入 · 逐款验收

2026-12-30 · #69 · 第一人称射击 · 第一人称 FPS · 破门突击

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/breachline/) · [策划](spec.json) · [规则测试](../breachline.test.mjs)

## 战斗与重试

击退甲兵，用霰弹枪突破四道封锁。逼近能打出散射加成，却缩短敌人的出枪时间。保留一次强装填给最后两名重装兵。

前推近身增伤，横移避开火线。拖动扫射，停火逐发装填，强装填瞬间补满。红色照射带锁死后横移。只剩一发时，等敌人靠近或主动逼近再开火。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`breachline` 的操作](../salvo/routes.json)，约 17.0 秒触发「突破成功，警戒室解除封锁」，剩余耐久 2/6，得分 2250。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「防线封锁。火线亮起后向其侧面冲刺」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[红廊第一道封锁线](../shots/breachline-1.png)、[近身使用霰弹枪](../shots/breachline-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/breachline.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py breachline
python apps/series_smoke.py breachline
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html breachline
```
