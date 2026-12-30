# 雷暴炮台 · 逐款验收

2026-12-30 · #73 · 据点防守 · 第一人称 FPS · 电弧阻击

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/stormcoil/) · [策划](spec.json) · [规则测试](../stormcoil.test.mjs)

## 战斗与重试

阻止二十八艘突袭艇登陆海上灯塔。等船队接近可提高连锁覆盖，最前排也会更快着陆。适时松手让炮管降温，或保留热量等下轮突袭。

持续射击令雷电跳到邻艇。移动电极扩大附近传导范围，泄雷会消耗热量轰击全场。把电极放在最密集的船群旁。接近满热时泄雷，过热会损伤塔身并停火。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`stormcoil` 的操作](../salvo/routes.json)，约 20.4 秒触发「雷暴平息，海面恢复畅通」，剩余耐久 7/7，得分 3640。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「灯塔被击穿，注意炮管热量和近岸快艇」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[灯塔外的突袭艇](../shots/stormcoil-1.png)、[电弧跨艇传导](../shots/stormcoil-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/stormcoil.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py stormcoil
python apps/series_smoke.py stormcoil
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html stormcoil
```
