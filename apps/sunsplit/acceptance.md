# 砂行裂甲 · 逐款验收

2026-12-30 · #93 · 第三人称射击 · 第三人称 TPS · 牵引攻坚

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/sunsplit/) · [策划](spec.json) · [规则测试](../sunsplit.test.mjs)

## 战斗与重试

击毁两台沙漠步行机的动力舱。横穿时可抢先掀翻步行机，但会暴露在扫射下。也能在安全位置耐心射击小散热口。

点拖索自动挂腿，横移拉满索绳使巨机跪倒。扫射橙核，提前躲开红色激光。在场边挂索，朝另一头跑。倒地后的步行机无法开炮，抓紧时间输出。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`sunsplit` 的操作](../salvo/routes.json)，约 8.8 秒触发「两具铁甲轰然倒下」，剩余耐久 6/6，得分 2400。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「没有离开激光扫射带」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[神庙前的巨型步行机](../shots/sunsplit-1.png)、[挂索横移拉倒装甲](../shots/sunsplit-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/sunsplit.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py sunsplit
python apps/series_smoke.py sunsplit
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html sunsplit
```
