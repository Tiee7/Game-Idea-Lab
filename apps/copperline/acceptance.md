# 铜轨列炮 · 逐款验收

2026-12-30 · #77 · 第三人称射击 · 第三人称 TPS · 三轨守车

[试玩](https://tiee7.github.io/Game-Idea-Lab/apps/copperline/) · [策划](spec.json) · [规则测试](../copperline.test.mjs)

## 战斗与重试

抵御十九辆劫轨车，保住运矿列车。远处车阵相当密集，要在保护列车和攒穿甲炮多杀之间做决定。重型劫轨车撞击会损失两格耐久。

左右控制炮塔或按住目标所在轨道射击。机炮打最近一辆，贯轨炮清空一条轨道。射击命中可以给贯轨炮充能。近处轨道亮红时，那辆车马上就要撞上你。

## 实测结果

- Node 以每秒 60 步从初始状态重放 [`copperline` 的操作](../salvo/routes.json)，约 16.1 秒触发「矿车出井！截停了 19 辆劫轨车」，剩余耐久 7/7，得分 3379。这是固定操作的模拟用时。
- 同一初始状态不输入时触发「尾车被撞脱钩。先集火最前端的重车」。Chromium 通过键鼠事件重放成功路线，检查胜负后的重试、暂停、失焦和刷新。
- 手机模拟检查 320×568、375×812 布局，双指同时操作摇杆和开火，松手复位、技能、暂停及隐藏后恢复。未在实体手机上测帧率或进行真人试玩。
- 从游戏厅检查两张实机截图（[三条轨道上的突袭](../shots/copperline-1.png)、[车载机炮切换战线](../shots/copperline-2.png)），加载 16 维组合、撤销、选择并往返档案。断网时从专场启动、进入组合台再返回游戏厅。

## 复验命令

```sh
node --test apps/copperline.test.mjs apps/salvo.test.mjs
python apps/salvo_smoke.py copperline
python apps/series_smoke.py copperline
node tools/engines/pack.mjs /tmp/salvo.html --salvo
python tools/offline_smoke.py /tmp/salvo.html copperline
```
