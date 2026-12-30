# 荆棘回刃 · 逐款验收

2026-12-30 · #83 · 英雄射击 · 第一人称 FPS · 回旋猎场

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/sawgarden/) · [策划](spec.json) · [规则测试](../sawgarden.test.mjs)

## 战斗与重试

孢子铺满林地之前摧毁四座花巢。飞锯未回收就不能再发射，同时召回会出现短暂无刀可用的空当。换一个移动方向就能改变回程穿透的目标。

移动摇杆走位，横拖屏幕发射三枚飞锯，召回让所有飞锯立即折返。飞锯回程伤害翻倍，来回共命中两次还能回血。用脚步牵引回程轨迹。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`sawgarden` 的操作](../salvo/routes.json)，约 8.8 秒触发「四座花巢已切开，孢子潮消散」，剩余耐久 100/100，得分 1810。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「刺蛛围住了你，错步召回飞锯清出退路」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[荆棘花巢包围猎场](../shots/sawgarden-1.png)、[投出飞锯后改变回程](../shots/sawgarden-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/sawgarden.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py sawgarden
python apps/series_smoke.py sawgarden
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html sawgarden
```
