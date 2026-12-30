# 废港磁暴 · 逐款验收

2026-12-30 · #90 · 英雄射击 · 第三人称 TPS · 磁轨反攻

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/magnecho/) · [策划](spec.json) · [规则测试](../magnecho.test.mjs)

## 战斗与重试

接住红色磁弹，摧毁三座岸炮。蓄盾不能开火。磁场用尽会留下缺口，保留部分电力比全程举盾更安全。

横移对准弹道，按住磁盾吸收近身炮弹，松盾瞄准射出穿甲弹。空仓可用轻枪。治疗不了的损伤会累积。看准红色落点再开盾，尽量在弹道交汇时接住两发。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`magnecho` 的操作](../salvo/routes.json)，约 8.2 秒触发「磁轨炮阵已摧毁」，剩余耐久 6/6，得分 2580。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「装甲被击穿，试着缩短每次举盾时间」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[磁弹飞过废港平台](../shots/magnecho-1.png)、[开盾迎击岸炮](../shots/magnecho-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/magnecho.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py magnecho
python apps/series_smoke.py magnecho
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html magnecho
```
