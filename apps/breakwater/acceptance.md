# 断潮护航 · 验收记录

作品编号：#51 · 分类：战术射击 · 验收日期：2026-12-29 · 状态：通过

## 验收内容

- 三港各交付两枚核心；标准与强袭两种时限均可完成。推进中松开会保留进度，推进艇不能射击，另一艇可独立掩护。
- 岛礁遮挡射线，持续射击会过热；有限干扰能打断附近锁定。时间或护盾耗尽失败，暂停、重试和重开会正确冻结或清理状态。
- 本地双端房间可分别驾驶两艇、共享资源与配额、交棒推送和掩护；断开后双方都能继续单人局。
- 320、375、768、820、1024、1280 像素视口无水平溢出，主要触控按钮不小于 44 CSS 像素。短触控点按能触发单发；烟测记录了会快速衰减的热度 HUD 瞬态。
- 三维场景不可用时使用相同规则的平面海图；两种画面路径都能从开始走到交付、暂停、重试和失败。
- 两张实机图从真实浏览器局面捕获：锁定交火与推送进度，见 [#1](../shots/breakwater-1.png) 和 [#2](../shots/breakwater-2.png)。

## 实际检查

- `node --test apps/breakwater.test.mjs apps/ironwake.test.mjs`：16 项通过，其中断潮护航规则项通过。
- `python apps/breakwater/smoke.py`：三港通关、触控短点、干扰、暂停、重试与失败通过。
- `python apps/breakwater/smoke.py --flat`：禁用 WebGL 后的平面海图路径通过。
- `python apps/breakwater/team_smoke.py`：两个独立浏览器通过本机临时房间完成协作、共享暂停、重置、断线与单人续局。
- `python apps/series_smoke.py breakwater`：游戏厅、组合台回填与撤销、截图登记和创意档案往返通过。
- `python apps/capture.py breakwater`：重新生成并检查两张实际游玩截图。
- `python tools/offline_smoke.py /tmp/Game-Idea-Lab-300.html`：同一离线包中的全部 52 个游戏入口均通过；包括本作的进入、组合台和返回路径。

本记录描述自动化浏览器与规则检查，不代表真人试玩评价。双设备公网直连、实体手机与实体 GPU 帧率未验证。
