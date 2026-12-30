# 落日防空 · 逐款验收

2026-12-30 · #66 · 据点防守 · 第一人称 FPS · 港湾防空

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/emberflak/) · [策划](spec.json) · [规则测试](../emberflak.test.mjs)

## 战斗与重试

守住金港，撑过十二架重型轰炸机的空袭。每架轰炸机都能投下两轮炸弹。提前打飞机可减少威胁，等投弹后再防守能用一发拦下多枚炸弹。

移动炮座可缩短同侧弹道，按住开炮布网，清空可瞬间引爆所有落弹。机腹亮起即将投弹。让快降到城里的炸弹先进入破片网，空袭密集时再清空。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`emberflak` 的操作](../salvo/routes.json)，约 22.5 秒触发「末班轮渡安全离港」，剩余耐久 7/7，得分 1440。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「港区失守。留一次清空应对低空弹群」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[轰炸编队与港口岸炮](../shots/emberflak-1.png)、[迎击轰炸机投下的炸弹](../shots/emberflak-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/emberflak.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py emberflak
python apps/series_smoke.py emberflak
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html emberflak
```
