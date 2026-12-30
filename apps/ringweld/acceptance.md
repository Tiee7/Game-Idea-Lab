# 环铸灵境 · #104 验收记录

**状态：制作中，已开放试玩。** 本作对应可复现生产位 #104 与 `gene.creature`（宠物收集）；当前总数仍为 103/300、70/76。本机验收完成，公开入口和 CI 仍待发布后复核，因此尚未计入完成数。

## 已完成

- `node --test apps/ringweld.test.mjs`：10 项规则测试通过，覆盖三层尺寸、24 个固定种子安全路线、闭环和资源、错误配对、交叉与越界、热口防护、识纹、铜炉回收、领队能力和固定战役。
- `python apps/ringweld/smoke.py`：Three.js 加载、触屏识纹和搭环、暂停、自动保存与刷新续战、六组收录、三次扩场、换种子重开、320 / 375 / 430 / 768 / 1280px 布局和返回游戏厅通过。
- `python apps/series_smoke.py ringweld`：游戏目录入口、两张真实截图、16 维方案回填、撤销、档案选择和往返通过。
- `python apps/arcade_smoke.py`：目录、筛选、收藏、截图浏览、镜像关卡、六岛导航、轨道玩法和白俄罗斯方块商店流程通过。
- `python apps/check.py`：创意档案、策划、截图和分类引用检查通过。
- `node --test apps/*.test.mjs`：529 项通过；`python -m unittest discover -s apps`：4 项通过。
- `node tools/engines/pack.mjs /tmp/Game-Idea-Lab-ringweld.html` 与 `python tools/offline_smoke.py /tmp/Game-Idea-Lab-ringweld.html ringweld`：108 款、31,071 KiB 离线版可启动本作，并通过离线组合台返回流程。
- 两张 PNG 是 Chromium 实际游玩截取；`apps/covers/ringweld.webp` 由第一张实机图生成，没有合成画面。

## 待完成

- 推送后从公开游戏厅启动并完成三波实机通关、移动端布局及返回路径检查。
- 核对 GitHub Actions CI 和 GitHub Pages 部署结果。

这两项完成后再将 #104 标记为验收完成，并更新 300 款进度。
