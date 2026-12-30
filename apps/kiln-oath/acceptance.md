# 炉誓回环 · 逐款验收

作品编号：#64 · 主分类：类魂动作 · 游戏厅标签：动作 / 策略 · 验收日期：2026-12-30 · 状态：通过

## 验收内容

- 独立玩法为逐拍环形炉战：每次输入都会结算已公开招式；穿轨矛、扇面横扫和内环压炉分别要求换扇区、驶离三格危险面或离开内圈。
- 闪避芯、可转钢幕、两次散热窗口、外圈一次性补能阀和逐炉扩张共同构成资源与站位取舍。击碎九枚炉印获胜，机舱完整度归零失守。
- 16 维组合固定为抽签 #64 的记录；攻击循环确定且可复现。Three.js 负责立体炉场、熔车、炉卫和三种预警形状，并有 2D 战术图降级画面。
- 两张截图由真实 Chromium 操作捕获：启动后三维首击锁定，以及驶离穿轨矛后的散热窗，见 [#1](../shots/kiln-oath-1.png) 和 [#2](../shots/kiln-oath-2.png)。
- 320、375、768 和 1280px 视口无横向溢出；触屏按钮至少 44px，完整三炉战役可由页面控件打通；预读、暂停、重开与补能提示均有浏览器实测。

## 实际检查

- `node --test apps/kiln-oath.test.mjs`：9 项规则测试通过，包含闪避与格挡、反击窗口、逐炉扩张、补能阀、暂停、完整胜利和失败冻结。
- `python apps/kiln-oath/smoke.py` 与 `python apps/kiln-oath/smoke.py --flat`：Three.js 和 2D 降级分别通过触控、预读、暂停、重开及三炉完整胜利。
- `python apps/capture.py kiln-oath`：按策划步骤重新捕获两张实机图。
- `python apps/series_smoke.py kiln-oath`：游戏厅入口、截图、16 维组合、选择、撤销和档案往返通过。
- `python apps/check.py`：107 条来源、148 个基因、106 个案例、77 份创意通过；`node --test apps/*.test.mjs`：342 项通过；`python -m unittest discover -s apps`：4 项通过。
- `node --test tools/production300.test.mjs`：3 项配额回归通过；`node tools/production300.mjs`：64/300、60/76、总配额 300。
- `python apps/arcade_smoke.py`：本地游戏厅筛选、收藏、镜像关卡、手机导航及白俄罗斯方块商店流程通过。
- `node tools/engines/pack.mjs /tmp/Game-Idea-Lab-300-kiln-oath.html` 与 `python tools/offline_smoke.py /tmp/Game-Idea-Lab-300-kiln-oath.html`：离线包收录 74 款，全部游戏入口和工作室流程逐项通过。
- `python apps/arcade_smoke.py --public`：发布后的游戏厅目录、分类、截图和白俄罗斯方块流程通过；公网 375px 实测 Three.js 页面加载、触控移动和反击、返回入口与无报错通过。
- GitHub Actions：CI `52738811292` 与 Pages 部署 `52738808628` 均成功。

当前记录基于本地与公网 Chromium、软件 WebGL 和规则自动检查。实体手机、实体显卡帧率与真人试玩体验尚未验证。
