# 炉盟远征 · 逐款验收

制作编号：#103 · 主分类：大型多人在线角色扮演 · 游戏厅标签：策略 · 当前状态：已逐款验收并公开发布；计入 300 款进度。

## 玩法与实现

- 固定 16 维组合由 `node tools/production300.mjs --draw 103` 复现，完整记录在 [spec.json](spec.json)。三名队员分别占格，每轮各行动一次；玩家拖动或点箭头排列行动序，跨分区路线、同伴占位与行动顺序会改变可用攻击和移动目标。
- 竞技场从 7×7 扩张为 9×9、11×11。突击手每轮沿红线向炉心推进，每两轮增援；铸星师每三轮攻击炉心。熔口从首轮预警到亮红，不能进入。第四和第八轮选择永久模块。
- Phaser 绘制金属分区、门位、炉心、铸星师、队员、突击手、工坊和红线；地图格按钮负责点按、读屏和键盘焦点。进度保存在当前浏览器；暂停后刷新仍可继续。两张实机图是[初始铸区](../shots/forgeguild-1.png)和[九乘九扩场](../shots/forgeguild-2.png)。

## 已执行检查

- `node --test apps/forgeguild.test.mjs`：14 项规则测试通过，覆盖 20 个连续种子的三个竞技场尺寸、跨区门位、行动顺序、碰撞停位、核心占格保护、突击手推进、熔口、扩场、模块选择与固定 #103 种子的完整胜利路线。
- `python apps/forgeguild/smoke.py` 与 `python apps/forgeguild/smoke.py --public`：本机和 GitHub Pages 均从游戏厅入口打开，Chromium 以触屏模式通过拖动重排、自动保存/刷新恢复、完整 #103 战役通关并保住炉心、320/375/430/768/1280px 五档无横溢和文字未误选。
- `python apps/series_smoke.py forgeguild` 与 `python apps/arcade_smoke.py`：组合台 16 维回填、档案往返、游戏厅分类/搜索/收藏/截图查看和移动端入口通过。
- `python apps/capture.py forgeguild`：两张 748×748 真实游戏画面已按仓库规范保存；`node tools/covers.mjs` 生成了游戏厅封面。
- `python apps/check.py`、`node --test apps/*.test.mjs`（519 项）与 `python -m unittest discover -s apps`（4 项）全部通过。
- `node tools/engines/pack.mjs forgeguild-103.html` 生成离线游戏厅，`python tools/offline_smoke.py forgeguild-103.html forgeguild` 通过断网入口、试玩和返回。
- `node tools/production300.mjs --draw 103`：16 维顺序与固定组合一致；`node tools/register.mjs forgeguild`：已登记游戏定义、入口、主类和截图。
- GitHub Actions [CI](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52826935088) 与 [Pages 部署](https://github.com/Tiee7/Game-Idea-Lab/actions/runs/52826932215) 均成功。

## 验收边界

完整战役路线由固定种子的规则模拟以及本机、公网浏览器控件分别验证；尚未收集真人玩家体验，也未测实体手机或 GPU 帧率。#103 已计入 103/300，覆盖 70/76 分类；下一空位是 #104 宠物收集。
