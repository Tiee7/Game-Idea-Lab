# 熔厂突围 · 逐款验收

2026-12-30 · #86 · 动作 · 第一人称 FPS · 熔潮追逃

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/ironrush/) · [策划](spec.json) · [规则测试](../ironrush.test.mjs)

## 战斗与重试

击破三道防线的铸铁守卫，冲到通道终点。停步清敌会被熔潮追上，空放冲撞则难以规避齐射。可以变换进场距离，或先拉开角度让霰弹覆盖两名守卫。

向前移动，横拖转向打出扇形霰弹，冲撞时穿过子弹并伤害路径上的守卫。贴近四米内霰弹火力翻倍，铸铁守卫启动齐射时迎着弹雨冲撞。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`ironrush` 的操作](../salvo/routes.json)，约 10.3 秒触发「逃离熔潮，六名守卫全部倒下」，剩余耐久 50/100，得分 1150。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「被熔潮追上，向前贴近守卫用霰弹速战」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[熔炉通道的封锁守卫](../shots/ironrush-1.png)、[朝前冲刺越过弹道](../shots/ironrush-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/ironrush.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py ironrush
python apps/series_smoke.py ironrush
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html ironrush
```
