# 赤岩围城 · 逐款验收

2026-12-30 · #82 · 第一人称射击 · 第一人称 FPS · 巨炮攻坚

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/bastion-red/) · [策划](spec.json) · [规则测试](../bastion-red.test.mjs)

## 战斗与重试

击毁两侧炮台，再打穿巨蟹的中央炉心。把泄压用在连续输出会失去下一次近身清弹的机会，先拆速射炮或重炮都会改变第二轮弹幕。

摇杆移动，左右拖动转向连射，泄压可立即降温并清除身边炮弹。炮口变红时横向移动，机炮快过热就松手，留着泄压对付密集齐射。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`bastion-red` 的操作](../salvo/routes.json)，约 9.1 秒触发「巨蟹失去动力，峡谷通路已打开」，剩余耐久 39/100，得分 1426。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「炮火击穿装甲，看到红光后换方向横移」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[火炮巨蟹正面迫近](../shots/bastion-red-1.png)、[移动瞄准侧炮](../shots/bastion-red-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/bastion-red.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py bastion-red
python apps/series_smoke.py bastion-red
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html bastion-red
```
