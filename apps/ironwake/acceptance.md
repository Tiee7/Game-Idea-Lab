# 铁潮防线 · 验收记录

作品编号：#52 · 分类：战术射击 · 验收日期：2026-12-29 · 状态：通过

## 验收内容

- 玩家可先守中央信标，也可自由选择西闸坡或东炉台。各外岛的两枚电芯接入后扩大防区；首组电芯开放北潮脊。六枚收齐且信标保有护盾时获胜。
- 普通与重型敌车有不同装甲和推进节奏。射击能打断逼近，朝向正确的冲撞造成双倍伤害并击退；方向过早偏转不会命中远处目标。干扰限两次，计时和信标护盾耗尽会失败。
- 单人和两人车组各自可驾驶、开火和拾取。两台浏览器共见状态，联机时各自控制黄车与青车；共享暂停和干扰，断线后可各自继续单人局。
- 320、375、768、820、1024、1280 像素视口无水平溢出，主要触控按钮不小于 44 CSS 像素。Three.js 与无 WebGL 平面战术图都能完成六枚电芯的真实操作路线。
- 两张实机图从真实浏览器局面捕获：两翼来袭和信标干扰，见 [#1](../shots/ironwake-1.png) 和 [#2](../shots/ironwake-2.png)。

## 实际检查

- `node --test apps/breakwater.test.mjs apps/ironwake.test.mjs`：16 项规则测试通过。
- `python apps/ironwake/smoke.py` 与 `python apps/ironwake/smoke.py --flat`：三维及平面路径通过，任意先后拾取六枚电芯后获胜。
- `python apps/ironwake/team_smoke.py`：本机临时双端房间通过不同驾驶输入、共享脉冲、暂停、断线和单人续局。
- `python apps/series_smoke.py ironwake`：目录入口、组合台回填撤销、截图登记和档案往返通过。
- `python apps/capture.py ironwake`：两张实机图重新捕获。`python tools/offline_smoke.py /tmp/Game-Idea-Lab-300.html` 中的全 52 个作品断网进入检查均通过，包含本作。

本记录描述自动化浏览器与规则检查，不代表真人试玩评价。双设备公网直连、实体手机与实体 GPU 帧率未验证。
