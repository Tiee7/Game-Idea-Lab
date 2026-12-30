# 环铸灵境 · #104 验收记录

**状态：已验收并公开。** 本作对应可复现生产位 #104 与 `gene.creature`（宠物收集）；当前总数为 104/300、分类覆盖 71/76。公开入口：[游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/ringweld/)。

## 已完成

- `node --test apps/ringweld.test.mjs`：10 项规则测试通过，覆盖三层尺寸、24 个固定种子安全路线、闭环和资源、错误配对、交叉与越界、热口防护、识纹、铜炉回收、领队能力和固定战役。
- `python apps/ringweld/smoke.py`：Three.js 加载、触屏识纹和搭环、暂停、自动保存与刷新续战、六组收录、三次扩场、换种子重开、320 / 375 / 430 / 768 / 1280px 布局和返回游戏厅通过。
- `python apps/series_smoke.py ringweld`：游戏目录入口、两张真实截图、16 维方案回填、撤销、档案选择和往返通过。
- `python apps/arcade_smoke.py`：目录、筛选、收藏、截图浏览、镜像关卡、六岛导航、轨道玩法和白俄罗斯方块商店流程通过。
- `python apps/arcade_smoke.py --public`：公开目录、筛选、收藏、截图浏览、游戏导航，以及白俄罗斯方块无尽与 18 行炸弹商店流程通过。
- `python apps/ringweld/smoke.py --public`：从公开游戏厅的 #104 卡片进入，Three.js 页面、触屏识纹和搭环、保存续战、完整六组收录、三次扩场、重开、320–1280px 五档布局和返回通过。
- `python apps/check.py`：创意档案、策划、截图和分类引用检查通过。
- `node --test apps/*.test.mjs`：529 项通过；`python -m unittest discover -s apps`：4 项通过。
- `node tools/engines/pack.mjs /tmp/Game-Idea-Lab-ringweld.html` 与 `python tools/offline_smoke.py /tmp/Game-Idea-Lab-ringweld.html ringweld`：108 款、31,071 KiB 离线版可启动本作，并通过离线组合台返回流程。
- 两张 PNG 是 Chromium 实际游玩截取；`apps/covers/ringweld.webp` 由第一张实机图生成，没有合成画面。

## 待完成

- 未验证实体手机帧率、真人试玩体验或不同 GPU 的性能。

GitHub Actions CI `52833456388` 和 GitHub Pages 部署 `52833454299` 成功。
