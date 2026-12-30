# 鸦巷夜巡 · 逐款验收

2026-12-30 · #95 · 幸存者类 · 第三人称 TPS · 霰弹狩猎

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/nightpack/) · [策划](spec.json) · [规则测试](../nightpack.test.mjs)

## 战斗与重试

用双管霰弹歼灭十八头机械狼。远距离安全却要花两发，等狼聚集后再开火更划算。过晚诱敌可能来不及躲扑击。

瞄准狼群开火，两枪后自动装填。点诱饵吸引追击，再移动到安全位置。弹丸会同时打中准星附近的几头狼。等它们靠近诱饵再打，少把两发子弹都浪费在远处。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`nightpack` 的操作](../salvo/routes.json)，约 22.6 秒触发「街区恢复安静」，剩余耐久 6/6，得分 2280。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「被狼群追上，装填时要继续移动」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[雨夜天台的机械狼](../shots/nightpack-1.png)、[换弹时部署诱饵](../shots/nightpack-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/nightpack.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py nightpack
python apps/series_smoke.py nightpack
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html nightpack
```
