# 星渡驿网 · #107 验收

状态：已验收。规则、真实浏览器通关、公开游戏厅入口、断网试玩、实机截图与配额复算齐备。

## 已完成

- `node --test apps/glowrail.test.mjs`：12 项规则测试通过，覆盖固定种子、相邻连线和成本、暗云与边界、直线观测、被动产出、唯一派遣目标、灵使速度、裂隙失败、结界吸收、三层扩张胜利、持久升级及暂停。
- `python apps/glowrail/smoke.py`：真实 Chromium 触屏操作、完整三层胜利、北线裂隙失败与新星图重开通过；检查铺线、观测、派遣、手动和自动巡航、暂停、永久升级，以及 320、375、430、768、1280px 五档宽度。
- `python apps/series_smoke.py glowrail`：游戏厅卡片、两张截图、组合方案回填与撤销、灵感选择、创意档案返回通过。
- `python apps/portrait_smoke.py glowrail`：竖屏标签、触控目标、分类搜索、滑动与返回位置通过。
- `python apps/glowrail/smoke.py --public`：从公开游戏厅卡片进入；公开页面触屏铺线、观测、派遣、手动 / 自动巡航、暂停、完整三层胜利、失败重开和浏览器错误检查通过。
- `python apps/arcade_smoke.py --public`：111 款公开目录、筛选、收藏、截图、返回路径和白俄罗斯方块无尽模式及 18 行炸弹商店回归通过。
- `python apps/check.py`：来源 107、基因 148、案例 106、创意 120；创意关系、可玩入口、截图和引用检查通过。
- 两张截图由 `python apps/capture.py glowrail` 实际操作浏览器生成：星图开局与首座星井接入后的巡航局面。
- `node tools/engines/pack.mjs /tmp/Game-Idea-Lab-glowrail.html` 与 `python tools/offline_smoke.py /tmp/Game-Idea-Lab-glowrail.html glowrail`：111 款离线单文件生成成功；关闭网络后可打开本作、运行首段操作、返回游戏厅并验证组合台。
- GitHub CI `52857774889` 与 Pages 部署 `52857772578` 成功。实现版本为 `141ae37`。

未验证实体手机、真人趣味体验和实体设备帧率。
