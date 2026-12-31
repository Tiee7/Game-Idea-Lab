# #112 星篆猎手 · 逐款验收

主分类按固定编号登记为俯视射击，16 维按 [抽签结果](../../ideas/production-112.md) 固定，并保存在 [spec.json](spec.json)。这是七乘七棋盘上的回合制短局：每轮两次命令，拖接同纹星印产出有颜色的弹药，驾驶符艇避开公开的扫射线，并用当前匹配颜色击穿镜骑士镜甲。

## 玩法与实现

- 单人、最多八轮。符艇有 3 点耐久；镜骑士有三层轮换弱点镜甲。击碎三层即胜，耐久耗尽或最后一轮结束仍有镜甲则败。
- 三组不同颜色的双星印各产出一枚符弹。配对、移动、开火和升盾各消耗一条命令；一轮两条。无匹配弹药不能开火，无效移动、错误配对和被阻挡射线不会扣资源。
- 骑士预告行、列或斜线攻击。命令用尽时，符艇仍在线上且无护盾就失去一点耐久；击中当前颜色弱点会使骑士失衡并跳过扫射。四座石碑阻挡驾驶和炮线。
- 鼠标与触屏支持拖动配对、从符艇拖线瞄准；面板支持点选配对和自动瞄准。方向键 / WASD 驾驶，F 开火，G 升盾，P 暂停，R 重开。顶部音效开关可静音；命中、预警、耐久和状态变化也有视觉提示。
- 每个 seed 固定符印位置与预告顺序；重开复现当前 seed，换阵按钮递增 seed。本机自动保存，刷新后恢复为暂停。
- [开局态势](../shots/sigil-hunt-1.png)和[命中后的局面](../shots/sigil-hunt-2.png)均由 Chromium 真实控件操作后截取。游戏厅封面从第一张实机图生成。

## 已执行检查

| 检查项 | 结果 | 证据 |
|---|---|---|
| 固定组合与数据 | 通过 | node tools/production300.mjs --draw 112 与 spec 中的 16 维顺序一致；python apps/check.py 检查 107 个来源、148 个基因、106 个案例和 125 份创意。 |
| 独立规则 | 通过 | node --test apps/sigil-hunt.test.mjs：9 项覆盖配对产弹、命令预算、移动边界、射线阻挡、弱点伤害、非法输入、预告扫射、护盾、存档状态和胜负。 |
| 本机与线上实机 | 通过 | python apps/sigil-hunt/smoke.py 与 python apps/sigil-hunt/smoke.py --public 检查 320、375、430、740、821、1280px 布局；在 375px 触控模拟和 1280px 桌面实际拖动配对 / 瞄准，并操作移动、键盘、护盾、暂停、刷新续接、换阵、重开与三层镜甲胜利路线。 |
| 游戏厅、组合台与竖屏 | 通过 | python apps/arcade_smoke.py 与 python apps/arcade_smoke.py --public 检查目录、筛选、收藏、截图、返回流程，并回归白俄罗斯方块炸弹商店；python apps/series_smoke.py sigil-hunt 检查入口、16 维回填、撤销、档案和截图；python apps/portrait_smoke.py sigil-hunt 检查 320、375、430px 竖屏。 |
| 全仓规则回归 | 通过 | node --test apps/*.test.mjs：617 项通过；GitHub [CI](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52886050418) 成功。 |
| 实机画面 | 通过 | python apps/capture.py sigil-hunt 生成两张未合成 PNG；node tools/covers.mjs 从第一张生成游戏厅封面。 |
| 单文件离线版 | 通过 | node tools/engines/pack.mjs /tmp/Game-Idea-Lab-112.html 收录 116 款，32,080 KiB；python tools/offline_smoke.py /tmp/Game-Idea-Lab-112.html sigil-hunt 验证断网进入本作、组合台往返并返回游戏厅。 |
| 发布 | 通过 | GitHub Pages [构建与部署](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52886048534)成功；公开入口：[星篆猎手](https://tiee7.github.io/Game-Idea-Lab/apps/sigil-hunt/)，也可从[游戏厅](https://tiee7.github.io/Game-Idea-Lab/#games)进入。 |

逐款验收后计入 111/300；主要分类覆盖为 75/76，#106《双极环域》继续制作。验证范围仅包含 Chromium 桌面、触控模拟、公开 Pages 与离线包；未把这些结果外推为实体手机性能或真人试玩结论。
