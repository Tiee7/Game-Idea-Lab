# 天阙拾遗

第 57 款本地新增作品，主要分类为撤离射击。独立玩法规则位于 `game.js`；页面从 `index.html` 进入，Three.js 3D 视图在 WebGL 2 不可用时回退到可操作平面棋盘。

玩法是三层逐步扩大的回合制遗迹撤离：在中央符台互斥翻转日月门，安全带回三种各一枚的遗物。守门灵沿已开放路线逼近；射击、牵制、有限预算、守护与锚印共同约束撤离次序。章节之间选择弹药、守护或扫描改装。

从仓库根目录运行：

```sh
node --test apps/skyshard.test.mjs
python apps/skyshard/smoke.py
python apps/skyshard/smoke.py --flat
python apps/series_smoke.py skyshard
```

完整规则、真实浏览器路线与环境限制见 [验收记录](acceptance.md)。
