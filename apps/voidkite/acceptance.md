# 碎星引力 · 逐款验收

2026-12-30 · #79 · 撤离射击 · 第三人称 TPS · 碎星回收

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/voidkite/) · [策划](spec.json) · [规则测试](../voidkite.test.mjs)

## 战斗与重试

在跃迁前射碎小行星并回收十八枚青晶。标红的爆雷会乘引力冲来。耐久充足可用剩余装甲换最后一批晶体，或先清雷再捡。

驾驶滑翔翼接取青晶，点击拖动射击岩石和爆雷。开启引力能把所有晶体拉到身边。先开火打掉附近的红雷，再开启引力。无引力时，也能直接飞向晶体拾取。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`voidkite` 的操作](../salvo/routes.json)，约 15.6 秒触发「货舱满载，跃迁启动！」，剩余耐久 5/6，得分 2107。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「机翼碎裂。先击破红雷，别把它吸过来」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[进入陨石带](../shots/voidkite-1.png)、[击碎矿石回收青晶](../shots/voidkite-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/voidkite.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py voidkite
python apps/series_smoke.py voidkite
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html voidkite
```
