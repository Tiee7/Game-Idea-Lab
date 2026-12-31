# 《翻轨货场》逐款验收 · #109

验收目标：确认本作的同设备双队货运玩法有独立规则、可操作入口、完整胜负、真实 3D 画面，并从公开游戏厅实际进入。验收日期：2026-12-31。

| 项目 | 结果 | 证据 |
|---|---|---|
| 可复现抽签 | 通过 | `node tools/production300.mjs --draw 109` 重现 16 维组合：派对、越障、拖动、小队、隐藏订单、连接、产能、堵路、奇幻、驾驶、方格、工业、顿悟、3D、波次、短局。 |
| 规则边界 | 通过 | `node --test apps/switchyardparty.test.mjs`：8 项覆盖私有订单、合法铺线、输送产能、货箱拾取、通电交付、越障移除、行动上限、订单轮换、拆线补钉、胜负和终局冻结。 |
| 桌面浏览器 | 通过 | `python apps/switchyardparty/smoke.py`：实际跑完交付、三波结算、重新开赛；另测真实 Three.js 点选和拖动铺线，未发现页面异常。 |
| 公开大厅入口 | 通过 | `python apps/switchyardparty/smoke.py --public`：从公开游戏厅卡片进入；跑完同一流程，并在公开 Three.js 场景中拖动铺线、点选叉车落点。 |
| 手机触控 | 通过 | 上述浏览器烟测在 375px 视口执行触屏铺线；`python apps/portrait_smoke.py switchyardparty` 在 320、375、430px 竖屏及游戏厅返回路径检查通过，无横向溢出和误选文字。 |
| 游戏厅 / 组合入口 | 通过 | `python apps/series_smoke.py switchyardparty`：卡片、两张图、组合回填、撤销、选择与存档返回通过。 |
| 真实截图 | 通过 | `apps/shots/switchyardparty-1.png`、`apps/shots/switchyardparty-2.png` 是实际运行输入后截取的 Three.js 棋盘画面；`apps/covers/switchyardparty.webp` 由首张实机图生成。 |
| 离线游玩 | 通过 | `node tools/engines/pack.mjs /tmp/Game-Idea-Lab-switchyardparty.html` 打包 113 款；`python tools/offline_smoke.py /tmp/Game-Idea-Lab-switchyardparty.html switchyardparty` 断网游玩、组合台和返回检查通过。 |
| 项目交叉校验 | 通过 | `node --test apps/series.test.mjs`、`python apps/check.py`、`node tools/production300.mjs` 通过；云端 CI 为成功。 |

公开入口：<https://tiee7.github.io/Game-Idea-Lab/apps/switchyardparty/>。本游戏为 2–4 人同设备轮流操作，不含在线配对；屏幕交接遮罩隐藏每队的北 / 南收货符门。验收通过后计入 #109，不代表真人派对可用性或不同手机硬件上的帧率已测。
