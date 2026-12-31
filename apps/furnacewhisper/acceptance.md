# 炉心暗线（#108）验收记录

状态：验收通过并已发布，计入 300 款完成数。配额记录为 #108，公开入口是 GitHub Pages 游戏厅卡片。

## 已核验

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| 独立规则与边界 | 通过 | `node --test apps/furnacewhisper.test.mjs`：13 项覆盖固定种子、一谎言唯一候选、双人施工、逆流、封护、维修、查问、误判、熔压失败、暂停和三章胜利。 |
| 实际浏览器完整流程 | 通过 | `python apps/furnacewhisper/smoke.py`：桌面浏览器完成三章闭环、逆流维修、最终正确指认、复产胜利与重开；375px 触控完成施工并检查无文本选中、无横向溢出。 |
| Three.js 操作入口 | 通过 | 同一浏览器冒烟打开 WebGL 场景并点击 3D 管段；场景拾取后选中状态同步到界面。 |
| 工业画面与实机截图 | 已生成 | `apps/shots/furnacewhisper-1.png`、`apps/shots/furnacewhisper-2.png` 由 `python apps/capture.py furnacewhisper` 实际启动、派遣班组和焊接后截取；游戏厅封面由两张首屏实机图转换。 |
| 公开入口和公开实机流程 | 通过 | `python apps/furnacewhisper/smoke.py --public`：从公开游戏厅卡片进入、完整三章胜利、重开、375px 触屏和公开 Three.js 管段点击通过。 |
| 游戏厅与创意入口 | 通过 | `python apps/series_smoke.py furnacewhisper`：目录卡片、两张截图、组合方案回填、撤销、选择和存档返回通过。 |
| 竖屏适配 | 通过 | `python apps/portrait_smoke.py furnacewhisper`：320、375、430px 竖屏检查、44px 触控目标、返回、页面宽度与游戏区位置通过。 |
| 项目回归 | 通过 | `python apps/arcade_smoke.py`：目录、筛选、收藏、截图浏览、现有游戏和白俄罗斯方块无尽模式、18 行炸弹、触屏移动与返回通过。 |
| 公开目录回归 | 通过 | `python apps/arcade_smoke.py --public`：线上目录筛选、收藏、截图浏览，以及白俄罗斯方块无尽模式、商店和 18 行炸弹通过。 |
| 仓库数据检查 | 通过 | `python apps/check.py`：来源 107、基因 148、案例 106、创意 121；登记、分类和截图路径通过。 |
| 离线包 | 通过 | `node tools/engines/pack.mjs /tmp/Game-Idea-Lab-furnacewhisper.html` 与 `python tools/offline_smoke.py /tmp/Game-Idea-Lab-furnacewhisper.html furnacewhisper`：112 款单文件包完成，断网进入游戏、组合台和返回检查通过。 |

## 已发布版本

- GitHub CI：`52866312975` 成功；Pages 部署：`52866311451` 成功。
- 代码提交：`e86ed90`；后续验收脚本与配额完成状态另有提交。
- 未做实体手机设备性能测量或真人可玩性评估。
