# 酸巢喷焰 · 逐款验收

2026-12-30 · #70 · 生存 · 第一人称 FPS · 焚巢生存

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/hivefire/) · [策划](spec.json) · [规则测试](../hivefire.test.mjs)

## 战斗与重试

喷射火焰，烧毁四座不断孵化的虫巢。持续喷射会耗尽燃料。先烧巢能降低孵化压力，也能让追兵聚在一起再一口气引燃。

拖动喷火，松手回气。移动引开虫群，气浪将虫群吹回并补充燃料。起火的虫会点燃周围同伴和巢穴，趁火势蔓延时松手回气。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`hivefire` 的操作](../salvo/routes.json)，约 12.1 秒触发「孵化源全灭，气闸开启」，剩余耐久 5/7，得分 1320。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「酸虫咬穿护服，危险时用气浪击退」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[虫巢开始孵化](../shots/hivefire-1.png)、[气浪将虫群推向后方](../shots/hivefire-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/hivefire.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py hivefire
python apps/series_smoke.py hivefire
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html hivefire
```
