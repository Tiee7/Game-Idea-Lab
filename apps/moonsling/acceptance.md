# 月背引弧 · 逐款验收

2026-12-30 · #72 · 弹幕射击 · 第一人称 FPS · 陨石穿越

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/moonsling/) · [策划](spec.json) · [规则测试](../moonsling.test.mjs)

## 战斗与重试

在月球背面穿越二十四颗大陨石的轨迹。早开炮能获得更长反应时间，也会制造额外碎片。放到近处再击破需要更快的目标切换。

侧喷改变航线，点射轨道炮。引力井把场上陨石拉向准星，便于一炮连消。紫环大陨石会分裂，红环大陨石能一炮蒸发。侧喷躲开危险红线。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`moonsling` 的操作](../salvo/routes.json)，约 27.6 秒触发「远离碎石带，成功驶入月背」，剩余耐久 6/6，得分 3030。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「船体破裂，侧喷避让或打掉红环目标」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[月背陨石迎面飞来](../shots/moonsling-1.png)、[引力井将陨石拉到一起](../shots/moonsling-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/moonsling.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py moonsling
python apps/series_smoke.py moonsling
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html moonsling
```
