# 轨刃协议 · #119 逐款验收

验收日期：2026-12-31

## 玩法与取舍

固定 #119 的 16 维组合。游戏以实时轨道防守为主：玩家在受限环场走位，随时切换三名不同攻击几何的操作员和黑白相位。红轨破炉者冲向核心，琥珀追猎者追逐小队，二者争夺不同的反应窗口。异相可以先破甲，但会占用下一次攻击；能量不足时移动和闪避仍可继续，且会逐渐恢复。击杀换取熔屑，但每波后只能买一项改装。

## 已执行检查

- `node --test apps/ringblade.test.mjs`：15 项规则测试通过，覆盖固定开局、环场边界、三种攻击范围、同相一击和异相破甲、换人 / 调相冷却、两类敌人目标、能量耗尽后移动、两种失败条件、改装支付、存档边界与完整三波策略胜利路线。完整路线回收 21 枚熔屑、两次改装后护住炉芯。
- `python apps/ringblade/smoke.py` 与 `python apps/ringblade/smoke.py --public`：本机和公开 Pages 都从游戏厅卡片进入并加载 Phaser Canvas。检查 320 / 375 / 430 / 768 / 1280px 无横向溢出、触控目标至少 44px、规则区文字可选中、触屏设瞄准方向并攻击、切换操作员 / 相位、暂停 / 刷新续接 / 重开和返回游戏厅。
- `python apps/series_smoke.py ringblade`：两张截图、16 维组合、组合台预设、撤销、档案入口和游戏厅返回通过。
- `python apps/arcade_smoke.py --public`：公开游戏厅目录、筛选、收藏、截图、封面和《白俄罗斯方块》无尽模式 / 炸弹商店 / 清除 18 行回归通过。
- `python apps/capture.py ringblade`：用真实 Chromium 操作生成两张不同局面的游戏区域截图。
- `node tools/engines/pack.mjs .cache/Game-Idea-Lab-123.html` 与 `python tools/offline_smoke.py .cache/Game-Idea-Lab-123.html ringblade`：123 款单文件包中的本作可断网启动并返回实验台。临时包已删除。
- `python apps/check.py`、`node tools/production300.mjs --write`、`node --test apps/*.test.mjs` 和 `python -m unittest discover -s apps`：创意登记、配额、全仓 704 项 Node 测试和 4 项 Python 测试通过。
- GitHub CI [52933199542](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52933199542) 与 Pages 部署 [52933197304](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52933197304) 成功。

## 限制

触屏流程使用 Chromium 模拟器，未在实体手机或不同 GPU 上测量帧率；自动化胜利路线证明规则有可行解，不代表真人趣味已经验证。

公开入口：[轨刃协议](https://tiee7.github.io/Game-Idea-Lab/apps/ringblade/)
