# 弧域誓线 · #121 逐款验收

验收日期：2026-12-31

## 玩法与取舍

四名职能不同的星图员全员参战，每轮只能给三人各下一道命令。玩家要在瞄准当前护印、滑行布位、守炬拦截和读招之间分配三次行动；谁待命会改变本轮能否同时破印、保住中枢并准备下一枚护印。六场决斗把棋盘从 7×7 扩至 9×9、11×11；第二和第五场的玻璃门要求折射能力或永久导镜。前三场脉冲造成一格损伤，后三场造成两格，失败可有限次复起当前决斗。

## 已执行检查

- `node --test apps/arc-oath.test.mjs`：13 项规则测试通过，覆盖四人唯一行动、滑行与刹停、无效操作、护印方位和次序、射线阻挡、守炬、读招、折射、六场完整路线、改装、复起、暂停和存档校验。
- `node --test apps/*.test.mjs`：全仓 726 项 Node 测试通过；`python -m unittest discover -s apps`：4 项 Python 测试通过。
- `python apps/check.py` 与 `node tools/production300.mjs --write`：创意引用和页面登记校验通过；本作列入完成后为 120/300、75/76 分类，唯一未覆盖的是多人在线战术竞技。
- `python apps/arc-oath/smoke.py --capture`：本机 Chromium 从游戏厅卡片进入，完成首轮射击和六场固定战役；检查暂停刷新续接、重开取消、改装、320 / 375 / 430 / 768 / 1280px 无横向溢出、手机关键触控目标至少 44px、组合台预设和返回游戏厅，并生成两张真实操作状态截图。
- `python apps/arc-oath/smoke.py --public`：公开 Pages 版通过相同的首轮、六场战役、手机触控、五档屏宽、组合台预设和游戏厅返回检查。
- `python apps/series_smoke.py arc-oath`：核对固定 16 维组合、两张不同实机截图、目录入口、页面尺寸、选择、撤销和档案流程。
- `python apps/arcade_smoke.py`：全站游戏厅本机回归通过，并复查《白俄罗斯方块》无尽模式、炸弹商店和炸掉 18 行。
- `node tools/engines/pack.mjs .acceptance-temp/Game-Idea-Lab-125.html` 与 `python tools/offline_smoke.py .acceptance-temp/Game-Idea-Lab-125.html arc-oath`：125 款离线单文件中的本作可断网启动并返回游戏厅；临时包已删除。
- GitHub CI [52949384469](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52949384469) 与 Pages 部署 [52949383158](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52949383158) 均成功。

## 限制

触控使用 Chromium 模拟器，未在实体手机或不同 GPU 上测量帧率；固定路线证明规则存在可行通关路径，不代表真人玩家的乐趣已经验证。

公开入口：[弧域誓线](https://tiee7.github.io/Game-Idea-Lab/apps/arc-oath/)
