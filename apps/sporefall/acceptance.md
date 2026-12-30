# 荧苔猎场 · 逐款验收

2026-12-30 · #92 · 生存 · 第三人称 TPS · 菌巢清剿

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/sporefall/) · [策划](spec.json) · [规则测试](../sporefall.test.mjs)

## 战斗与重试

赶在营地被吞没前清掉五座母巢。只打巢口，漏掉的孢子会损伤营地。持续拦截换来更强的清巢火力。

拖动连发，拦截孢子储能。净焰会烧掉整条纵线上的孢子并重创母巢。孢子会追着你横移。把它们引到一个巢口下方再放净焰，越挤收益越高。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`sporefall` 的操作](../salvo/routes.json)，约 14.6 秒触发「菌雾退散，营地安全」，剩余耐久 7/7，得分 3355。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「漏网的孢子侵入了营地」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[菌雾中发亮的母巢](../shots/sporefall-1.png)、[孢子逼近营地](../shots/sporefall-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/sporefall.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py sporefall
python apps/series_smoke.py sporefall
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html sporefall
```
