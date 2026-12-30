# 白噪炉界

第 58 款新增作品，主要分类为大逃杀。`game.js` 实现独立规则，`index.html` 提供游戏入口，`scene.js` 以 Canvas 2D 绘制工业棋盘与信号状态。

四支小队轮流行动，唯一亮起的仓位门逐轮轮换。先预告再收缩的热墙逼近中央三乘三；免费探测、单次补给、有限弹药和护盾构成每轮取舍。单人可对抗三队 AI，也可通过本机双人房间分别操作白线和黑炉。

从仓库根目录运行：

```sh
node --test apps/whiteout.test.mjs
python apps/whiteout/smoke.py
python apps/series_smoke.py whiteout
```

完整规则、实机截图与检查限制见[验收记录](acceptance.md)。
