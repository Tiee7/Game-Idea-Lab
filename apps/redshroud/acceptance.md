# 绯门对决 · 逐款验收

2026-12-30 · #91 · 第三人称动作 · 第三人称 TPS · 近身决斗

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/redshroud/) · [策划](spec.json) · [规则测试](../redshroud.test.mjs)

## 战斗与重试

趁鬼将拔刀和失衡时开火，破尽六层刃甲。侧闪比弹反安全，近身弹反则换来更长的开火窗口。鬼将失去一半刃甲后会加快出刀。

按住目标连射，金光出现时轻点弹反。退步避斩，靠近能打出双倍伤害。每次收刀前都能补枪。弹反失败会有冷却，先向红线外横移，再抓收刀时机。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`redshroud` 的操作](../salvo/routes.json)，约 8.8 秒触发「刀锋折断，朱门开启」，剩余耐久 5/5，得分 1900。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「被斩击命中，注意金色闪光」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[石灯与鸟居间的对决](../shots/redshroud-1.png)、[鬼将锁定斩击范围](../shots/redshroud-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/redshroud.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py redshroud
python apps/series_smoke.py redshroud
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html redshroud
```
