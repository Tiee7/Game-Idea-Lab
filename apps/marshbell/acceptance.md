# 雾泽空骑 · 逐款验收

2026-12-30 · #81 · 飞行模拟 · 第三人称 TPS · 低空营救

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/marshbell/) · [策划](spec.json) · [规则测试](../marshbell.test.mjs)

## 战斗与重试

飞越七个救援点，至少救回五名机师。稳住机身才能吊起机师。抢时间下绳会暴露在炮火下，先灭掉导弹塔则会损失一段救援时间。

左右飞行并拖动扫射炮塔，悬停在绿环上方自动营救。诱饵能引爆飞行中的追踪弹。机下绳索变绿就松开方向。离开后救援进度会回退，来弹快到时再投诱饵。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`marshbell` 的操作](../salvo/routes.json)，约 17.9 秒触发「五人都上来了，安全返航！」，剩余耐久 4/7，得分 2310。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「旋翼受损。用诱饵打断追踪弹，左右急转也能避弹」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[沼泽救援区与防空炮塔](../shots/marshbell-1.png)、[机枪扫射沿线威胁](../shots/marshbell-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/marshbell.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py marshbell
python apps/series_smoke.py marshbell
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html marshbell
```
