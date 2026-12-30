# 赤沙劫车 · 逐款验收

2026-12-30 · #74 · 载具战斗 · 第三人称 TPS · 荒漠追缉

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/dustjack/) · [策划](spec.json) · [规则测试](../dustjack.test.mjs)

## 战斗与重试

在油罐车驶离峡谷前击穿它的装甲。提早冲刺能打满输出，也会压缩躲雷时间。留到车尾的爆雷经过再贴近更安全。

左右追车，按住开火沿车头直射。喷氮两秒内伤害翻倍。车尾红灯亮起就要撒雷。先偏开，再加速贴近打出短连射。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`dustjack` 的操作](../salvo/routes.json)，约 10.4 秒触发「罐车熄火，峡谷拦截成功！」，剩余耐久 3/6，得分 1177。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「车轴被炸断。尾灯变红时提前偏出一车位」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[追进赤色峡谷](../shots/dustjack-1.png)、[加速驶向外侧车道](../shots/dustjack-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/dustjack.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py dustjack
python apps/series_smoke.py dustjack
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html dustjack
```
