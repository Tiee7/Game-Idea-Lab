# 霜喉坠猎 · 逐款验收

2026-12-30 · #89 · 第三人称射击 · 第三人称 TPS · 空中猎龙

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/drakewake/) · [策划](spec.json) · [规则测试](../drakewake.test.mjs)

## 战斗与重试

击落霜龙，躲开标红的吐息航道。开火时滑翔减速。吐息中断后能打出高伤害，提前横移则可以节省瞬飞。

按住龙头连发冰枪，喷火前连续四枪打断蓄力，瞬飞可穿过火线。喷火预告出现后才锁定航道。打断来不及时立刻向两侧飞，或在火柱落下前瞬飞。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`drakewake` 的操作](../salvo/routes.json)，约 10.8 秒触发「巨龙坠入冰川」，剩余耐久 5/5，得分 2080。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「被吐息烧穿了冰翼」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[冰翼猎手追击霜龙](../shots/drakewake-1.png)、[龙喉蓄力时机动](../shots/drakewake-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/drakewake.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py drakewake
python apps/series_smoke.py drakewake
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html drakewake
```
