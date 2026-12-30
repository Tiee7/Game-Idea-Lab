# 卷云僚猎 · 逐款验收

2026-12-30 · #75 · 飞行模拟 · 第三人称 TPS · 双机空战

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/cirruswing/) · [策划](spec.json) · [规则测试](../cirruswing.test.mjs)

## 战斗与重试

在穿出云层前击落三对巡航战斗机。持续压住同一架能发射导弹，贪锁定也会被集火。先击落频繁开炮的领机更稳。

上下左右飞行，机炮打击准心内敌机。持续贴准后按导弹重创目标。大红圈会标记敌机齐射的落点。移动出圈再折返追击，可保住大半锁定进度。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`cirruswing` 的操作](../salvo/routes.json)，约 10.2 秒触发「空域肃清，成功会合！」，剩余耐久 8/8，得分 2179。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「截击机坠毁。看到红圈就切换高度」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[云海机群交错](../shots/cirruswing-1.png)、[机炮追射前方目标](../shots/cirruswing-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/cirruswing.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py cirruswing
python apps/series_smoke.py cirruswing
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html cirruswing
```
