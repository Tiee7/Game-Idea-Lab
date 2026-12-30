# 雪脊远镜 · 逐款验收

2026-12-30 · #67 · 战术射击 · 第一人称 FPS · 雪山对狙

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/ridgeline/) · [策划](spec.json) · [规则测试](../ridgeline.test.mjs)

## 战斗与重试

在四处雪脊歼灭十二名机械狙击手。边移边射可以避开刚锁死的射线，却让瞄准耗时变长。优先打掉黄环增长最快的狙击手。

按住目标稳定瞄准，满环自动射击。红线变实后移动脱离锁定，烟幕能打断全场瞄准。狙击手头顶黄环将满时先按烟幕，移动会让自动瞄准变慢。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`ridgeline` 的操作](../salvo/routes.json)，约 10.6 秒触发「索道净空，最后一段山脊已拿下」，剩余耐久 5/5，得分 1740。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「遭到多点狙击，红色射线出现后尽快换位」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[积雪山坡上的敌方火线](../shots/ridgeline-1.png)、[烟幕遮住索道下方的射界](../shots/ridgeline-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/ridgeline.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py ridgeline
python apps/series_smoke.py ridgeline
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html ridgeline
```
