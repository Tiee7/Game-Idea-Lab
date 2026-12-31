# 本地实验台

在仓库根运行 `python -m http.server 3000 --bind 127.0.0.1`，打开 http://127.0.0.1:3000/apps/ 。无需服务端模型或构建。创意档案保存在同源 localStorage，清除站点数据前请导出备份。

## 灵感老虎机

[实验室首页](http://127.0.0.1:3000/apps/)有六格。点图标锁定或解锁，点名称手选，按「摇一摇」或拉桌面摇杆重抽。手选会自动锁定这格，列表会提前标明需要联动修改哪些格子。点「撤销」恢复上个组合和当时的锁定状态。手机竖屏每排三格。

每次抽取生成一个游戏构想，包括名字、操作、目标、取舍和补救。点「复制提示词」带走原型需求和验收要点。在线版可「复制链接」分享六格选项与锁定状态，链接不带本地档案。收藏后可在「档案」查看策划草案，或恢复组合继续抽取。生成可玩的新原型还需开发和测试。

[进阶编辑](http://127.0.0.1:3000/apps/#mix)保留原有 16 维、固定种子、批量探索和演化工具。载入组合时会锁定类型和自定义内容，锁定只阻止随机重抽，仍可手改。停用会移除该维度。批量最多 50 条，候选不足或采样耗尽会返回较少条目。

开发检查使用 Python 3.11+、Node 22.18+ 与 Chromium。先运行 `python -m pip install -r apps/requirements.txt`，若缺少系统 chromium 再运行 `python -m playwright install chromium`。

```sh
python apps/check.py
python -m unittest discover -s apps
node --test apps/*.test.mjs
python apps/smoke.py
python apps/reel_smoke.py
```

最后两项用无头浏览器检查进阶页、灵感机、链接复现、手机触控、档案往返与开发提示词，结束后关闭临时服务器。

## 演化

选择模式后生成，批量探索沿用同一模式。定向须先锁定；混搭从未共同出现在同一案例的类型与身份取样；极限限制短局及步数；逆向把目标改为阻止对手；变异只动一个未锁维度。实现成本上限检查已知基因，自定义内容需自行复核。过滤冲突只覆盖已声明的边。

从创意档案恢复，修改后另存形成分支。杂交需先恢复第一份，选择另一份档案，至少两个可变维度有差异，交替继承差异项。档案中箭头可回到父节点。权重顺序见路线图，输入 0–100 并按总和归一化。将 evaluate-idea Skill 生成的 JSON 粘贴进未评估的收藏，或按模板填入人工评价。网页离线核对字段和依据 ID，语义由人审查。每节点保存一次原评估；调整权重只重算比较分。内置「潮汐邮路」是 Codex 设计预测示例，未经真人试玩。

## 策划与试玩

从「创意档案」展开策划文档。收藏项以基因为起点生成草案，编辑后立即导出 JSON；用 Codex 读取交接包与 skills/write-gdd/SKILL.md 完成规格和实现。网页不调用远程 API。已有完整策划的内置案例附试玩入口，也可直接打开 http://127.0.0.1:3000/apps/tide/ 。验收操作见 ideas/designs.json。

### 动作游戏示例

点击进阶组合台顶部的示例卡会替换当前 16 维，锁定类型和自定义内容。点「撤销」可恢复之前的配置。若只想换类型，打开「类型」选择器。示例旁的「试玩」和游戏中的「组合方案」可互相跳转。

|本地组合链接|键盘与鼠标|再试一局可改变的选择|
|---|---|---|
|[棱港突袭](http://127.0.0.1:3000/apps/?preset=beacon#mix)|WASD 移动，按右键开镜或方向键瞄准，空格或左键射击，R 换弹|换一个入口，利用集装箱中断锁定，留出换弹时间。|
|[风痕剑庭](http://127.0.0.1:3000/apps/?preset=blade#mix)|WASD 或方向键移动，J 挥斩，K 闪避，L 弹反|红区亮起时先避开，或等转金弹反再追击。|
|[烬火回廊](http://127.0.0.1:3000/apps/?preset=ember#mix)|WASD 或方向键移动，自动射击，空格闪身|根据符印改变打法，决定用闪身穿敌还是留到弹幕来袭。|

三款游戏均支持触控和 P 键暂停。运行 `python apps/action_smoke.py` 检查游戏厅、组合台和创意档案的往返、16 维回填、撤销及战斗操作。加 `--public` 可验证已发布版本。仅更新这三款游戏的实机截图可运行 `python apps/capture.py beacon blade ember`。

## 本地反馈

胜负结算后可自愿提交，逐局勾选同意后才保存最终路线、结果、时间、六项分数与修订建议。仅保存在当前浏览器当前站点，未连接采集服务。查看本机比较、应用建议权重后重新打开档案，或删除本站该版本记录并恢复默认值。导出到设备的副本需单独管理，不要把个人反馈提交到仓库。

`python apps/check.py --feedback 路径.json` 检查导出格式、预测快照、评分与知识引用；页面另用同版本规则回放核对终局。比较方法和样本限制见 docs/method.md。

## 游戏厅与上架

[线上首页](https://tiee7.github.io/Game-Idea-Lab/) 与本机根路径使用相同相对链接。游戏厅从 ideas/designs.json 读取可玩记录，现有 [127 款原型](../docs/ARCADE.md)，其中 122 款已计入 300 款验收，#106《双极环域》仍在制作；主要分类覆盖 75/76，唯一缺项为多人在线战术竞技。[《纸月灯航》](https://tiee7.github.io/Game-Idea-Lab/apps/paper-moon/)和[《炉脉巡者》](https://tiee7.github.io/Game-Idea-Lab/apps/furnace-ward/)均已通过公开验收，[《弧域誓线》](https://tiee7.github.io/Game-Idea-Lab/apps/arc-oath/)和[《静默工坊》](https://tiee7.github.io/Game-Idea-Lab/apps/silentworks/)也可直接试玩。首页「本期精选」仍可进入[白俄罗斯方块](https://tiee7.github.io/Game-Idea-Lab/apps/reef/)，[《轨刃协议》](https://tiee7.github.io/Game-Idea-Lab/apps/ringblade/)和[《墨潮护阵》](https://tiee7.github.io/Game-Idea-Lab/apps/inkward/)也可从游戏厅试玩。每款游戏的相册展示真实游戏区域，收藏只在当前浏览器保存。配额和复现步骤见[制作计划](../docs/PLAN-300.md)。

1. 以 apps/<slug>/index.html 为入口，游戏区域设置 class="stage"，用 ../../#games 返回目录。保持状态逻辑可单测。
2. 在 ideas/catalog.json 登记创意，在 ideas/designs.json 写入对应策划与 prototype（相对 apps/）。按 taxonomy/design.schema.json 填写 arcade 的 categories、mode、pitch、screens。在 apps/arcade-order.js 中调整展示顺序，排在最前且设有 banner 的游戏会出现在首页推荐位。推荐图可用 PNG 或 WebP。
3. 每张截图指定 shots/ 下唯一的 PNG 文件、说明 caption、从上一张继续的操作 steps。选择器表示点击，wait: 前缀表示等该选择器可见。只使用游戏内控件。运行 `python apps/capture.py` 由 Chromium 操作并截取每个游戏区域，检查实际构图后提交。实时游戏的截图会随帧时序变化。
4. 运行上述检查与 `python apps/arcade_smoke.py`。校验器检查所有游戏子目录均已登记、截图齐全、创意引用和版本有效。新玩法补单元测试和从目录进入试玩的浏览器步骤。发布后可用 `python apps/arcade_smoke.py --public` 复验。
5. 潮汐邮路 v2 的反馈仅在第一关开放，v1 记录单独导出或删除。其他关卡和游戏没有采集入口。

## 轨刃协议 · #119 已验收

从本机或[公开游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/ringblade/)进入。WASD / 方向键移动，鼠标瞄准，按住 Space / J 攻击；Q 或数字 1–3 切换弧刃、贯线和脉冲盾，E 切换黑白相位。触屏按住方向键移动，点战场设瞄准方向，再按住攻击键。破炉者走红线冲向炉芯，追猎者会转向队伍；相位匹配能一击清除外甲，异相先破甲。三波间用熔屑选一项改装。

`node --test apps/ringblade.test.mjs` 检查相位、攻击形状、目标压力、能量、升级与三波完整路线；`python apps/ringblade/smoke.py` 和 `python apps/ringblade/smoke.py --public` 分别检查本机与公开入口、触控、暂停续接、重开与返回路径。完整范围见[逐款验收记录](ringblade/acceptance.md)。

## 静默工坊 · #120 已验收

从[游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/silentworks/)进入。四层工坊从 9×7 逐层扩展到 12×9。每班三条命令：按 01→02→03 取齐组件，挪动悬空隔音幕改变巡逻视线，或躲进暗格 / 投声标避开扫描；完成装配后带核心样件撤出。前三层选择的陶瓷内衬、静音声标或双齿棘轮会保留到后续工段。

方向键 / WASD 移动，Q 躲藏，F 投声标后点目标，E 装配，Enter 结束班次，P / Esc 暂停；触屏可点相邻地图格和大号方向键。`node --test apps/silentworks.test.mjs` 检查四层胜利路线、组件顺序、巡逻、隔音幕、躲藏、声标、载荷损伤和工装。公开游戏厅、组合台、离线试玩、两张实机截图和 320–1280px 页面检查通过；逐款范围见[验收记录](silentworks/acceptance.md)。固定组合可由 `node tools/production300.mjs --draw 120` 复现。

## 双极环域 · #106 制作中

从[游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/bipolar/)进入，或本地服务打开 `apps/bipolar/`。Phaser 绘制 8→10→12 节环域；双方各有飞步手、调相师和守环者，站在同相信标上取得控制。每边各行动一次后结算，多数方给对手核心施压。练习模式由确定性对手接管极夜，联机按极昼先手、极夜后手轮替。

电脑按 1/2/3 选队员、←/→步进、↑/↓闪避、J 推击、F 调相、G 架盾、R 整备、P 暂停。手机点队员、指令与高亮目标。飞步手每轮首闪免费，调相师可隔一节翻相，守环者可护住自身或相邻队员。

`node --test apps/bipolar.test.mjs` 检查体力、岗位特长、推击与护盾、信标多数、三章扩环和决胜脉冲；`python apps/bipolar/smoke.py` 检查 375px 触屏、本机双浏览器六轮同步、暂停 / 继续和断线转练习。发布后 `python apps/bipolar/smoke.py --public` 从线上游戏厅验证公开入口和触屏流程。`python apps/series_smoke.py bipolar` 检查游戏厅、组合台、截图和档案返回；`python apps/portrait_smoke.py bipolar` 检查 320、375、430px 竖屏。逐项结果见[验收记录](bipolar/acceptance.md)。

公开 Pages 双浏览器测试未在当前 Cloud 浏览器环境中取得 ICE candidate；本机房间服务测试不等于跨公网联机通过。该限制和未完成项记在[验收记录](bipolar/acceptance.md)。

## 弧域誓线 · #121 已验收

从[公开游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/arc-oath/)进入。四名星图员全员参战，每轮最多给三人各下一道命令；滑行、瞄准、守炬和读招会争用同一轮的三道命令。按 01→02→03 击中对手护印，同时挡住预告脉冲；第二、第五场的玻璃门需要折射。棋盘从 7×7 扩展到 9×9、11×11，共六场。

桌面用方向键 / WASD 移动或瞄准，F 切换瞄准，G 守炬，I 读招，1–4 选队员，P / Esc 暂停；触屏点队员和大号命令按钮操作。13 项本作规则测试、726 项全仓 Node 测试、4 项 Python 测试、本机与公开 Chromium 六场路线、320–1280px 五档、375px 触屏首击、组合台与返回游戏厅、125 款离线包和两张真实局面截图均通过。CI `52949384469`、Pages 部署 `52949383158` 成功。完整测试范围与未验证项见[逐款验收记录](arc-oath/acceptance.md)。固定组合由 `node tools/production300.mjs --draw 121` 复现。

## 炉脉巡者 · #122 已验收

从[游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/furnace-ward/)进入。Three.js 绘制三层悬空环轨、中央熔炉、分片盔甲的巡炉人和裂隙兽。键盘使用方向键 / WASD 移动、J / Space 近战、K 弹反、Shift 闪步；手机用大号方向、近战、弹反和闪步按钮。有效挥击后有 0.38 秒回位，普通命中会打开 1.8 秒重击窗口。部署熔座和护轨后，切到接线模式连接相邻插槽；只有接回内圈的节点才通电。敌首逐段压近，裂隙炉纹会提前显示危险段。击败每圈首领后可以修炉、增产或延长弹反窗口。

11 项本作规则测试、737 项全仓 Node 测试、4 项 Python 测试和数据检查通过。本机与 Pages 公开版均从大厅进入并完成三圈首领路线与两次改装；五档宽度、44px 手机触控目标、组合台往返、126 款离线包和两张真实截图通过。CI `52962065209`、Pages 部署 `52962063013` 成功。逐款范围与未验证边界见[验收记录](furnace-ward/acceptance.md)。验收后为 121/300、75/76；#106《双极环域》仍在制作中，#123《纸月灯航》已开工，下一空位 #124。固定组合由 `node tools/production300.mjs --draw 122` 复现。

## 纸月灯航 · #123 已验收

从[游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/paper-moon/)进入。月舟在黑白相位星网中驾驶，每轮最多两道命令；切换灯站会翻转上下左右邻站，闭合灯城外环可挡敌并获得护幕，也会改变射击线路。四卷地图从 5×5 扩到 11×11，共十二波；读兆揭开隐藏敌人，沿连通亮线发射月针，并在月泉补给。

方向键沿亮线行驶，T 翻相，F 瞄准，M 驾驶，I 读兆，G 护灯，Enter 结束本轮，P / Esc 暂停；手机可点地图和大号方向操作。13 项规则测试、750 项全仓 Node 测试、4 项 Python 测试、公开游戏厅入口和十二波完整路线、320–1280px 五档布局、组合台往返、127 款断网包和两张真实状态截图通过。完整逐项证据及未覆盖范围见[验收记录](paper-moon/acceptance.md)。运行 `python apps/paper-moon/campaign_smoke.py` 可复验十二波路线；加 `--public` 检查已发布版本。固定组合由 `node tools/production300.mjs --draw 123` 复现。

## 星渡驿网 · #107 已验收

从[游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/glowrail/)进入，或本地服务打开 `apps/glowrail/`。接通相邻星点后，星井每次巡航自动产生辉光；观测灵使杳星可辨认三格内的未知产量，守护灵使烛心每层能布下一枚护灯结界。把两位灵使派往不同目的站，再手动推进或开启自动巡航。地图上会标出裂隙当前格与下一格；南线花费多但较稳，北线产出高且可能撞上裂隙。三次星门往返逐层扩大星图并保存星图记忆，累计两点可购买下一趟开局辉光或额外结界。

触屏点按调度。桌面按方向键移动地图焦点、Enter 执行，P 暂停；所有线路、站点收益、灵使岗位、资源和裂隙预测均在界面上显示。

`node --test apps/glowrail.test.mjs` 检查 12 项线路、产出、派遣、裂隙、守护、扩张和持久升级规则。`python apps/glowrail/smoke.py` 和 `python apps/glowrail/smoke.py --public` 分别检查本地与公开大厅入口、触屏操作、完整三层通关、失败重开和五档屏宽。`python apps/series_smoke.py glowrail`、`python apps/portrait_smoke.py glowrail` 与 `python tools/offline_smoke.py /tmp/Game-Idea-Lab.html glowrail` 检查大厅、组合台、竖屏和断网试玩。完整证据见[验收记录](glowrail/acceptance.md)。

## 棱幕守印 · #110 已验收

从[游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/prismwarden/)进入，或本地服务打开 `apps/prismwarden/`。沿七乘七棋盘滑行，把白黑棱幕接到中央星核；斗士亮出冲击边后，在闪灯窗口守势或贴近反击。连通棱幕能挡同相冲击并回收电容，拆墙可脱困，相位冲刺每波可用一次。浏览器会自动保存当前战局，刷新后可续接。

桌面按方向键 / WASD 滑行，B 搭幕、T 调相、X 拆幕，数字 2 选冲刺，空格守势，F 贴身反击，Esc 重开。手机点工具后点棋盘操作，并用方向键滑行或冲刺。离开标签页时拍钟暂停。完整固定组合见[抽签门禁](../ideas/production-110.md)，逐项证据见[验收记录](prismwarden/acceptance.md)。

`node --test apps/prismwarden.test.mjs` 检查固定种子、滑行阻挡、棱幕连通和产能、相位、守势窗口、冲击结算、冲刺与存档续接。`python apps/prismwarden/smoke.py` 和 `python apps/prismwarden/smoke.py --public` 检查五档宽度、触屏建幕、刷新续接、守势推进、重开和滑行；`python apps/capture.py prismwarden` 通过真实操作生成两张实机图。完整逐项结果见[验收记录](prismwarden/acceptance.md)。

## 动作射击专场

在[射击专场](http://127.0.0.1:3000/?set=salvo#games)按第一人称和第三人称切换各 15 款单人短局。手机用左侧摇杆移动，右侧按住开火或拖动瞄准，点技能键发动各作的专属能力。自由移动的第一人称游戏横拖转身，追车和飞行游戏可用移动对准火线。上方可全屏、暂停或返回目录。电脑使用 WASD、鼠标或方向键、空格开火、E 技能、P 暂停、R 重试。

各作的 `game.js` 处理战斗，`salvo/flight.js` 管理输入、暂停与结算。浏览器测试使用 [30 段操作记录](salvo/routes.json)控制键鼠，固定动画时钟来验证通关。再用实时动画和两根模拟手指检查竖屏移动、开火和松手。以下命令可在仓库根运行。

```sh
python apps/salvo_smoke.py
python apps/salvo_catalog_smoke.py
node tools/engines/pack.mjs /tmp/动作射击专场.html --salvo
python tools/offline_smoke.py /tmp/动作射击专场.html
```

`--salvo` 让离线包默认打开射击专场，点「全部」恢复完整游戏厅。省略该参数会直接显示完整游戏厅。

## 手机竖屏

游戏厅底栏可切换精选、游戏大厅、收藏和实验室。目录顶部可搜索和筛选，点「更多」展开全部类型。点「截图」后可左右滑动。通过目录试玩后，点游戏内的返回按钮可回到原先的筛选和列表位置。该状态仅保存在当前标签页。

手机进入游戏后，点顶部「全屏」即可切换，点同一位置退出，当前对局会保留。浏览器不允许系统全屏时，游戏会用满网页可见区域，地址栏可能保留。普通和全屏模式下，在棋盘、摇杆和操作键上滑动不会带着页面滚动。需要阅读长内容时从说明文字或画面旁的留白上下滑动。

多数游戏可点顶部「玩法」查看或收起规则。动作游戏的详细说明在操作区下方。《棱港突袭》《风痕剑庭》《烬火回廊》支持同时用两指控制摇杆与动作键。部分游戏可以点状态栏的关卡名选关。长篇故事、调查记录和配牌列表可上下滚动。

运行 `python apps/portrait_smoke.py`，用 Chromium 模拟触屏检验目录操作和所有已登记游戏在 320×568、375×812、430×932 下的布局。命令后可加目录名，如 `python apps/portrait_smoke.py reef orbit`。运行 `python apps/fullscreen_smoke.py` 验证全屏切换、受限浏览器、滑动操作和说明滚动。运行 `python apps/action_smoke.py` 验证双指操作，`python apps/picker_smoke.py` 验证组合台和知识库的触控流程。

## 类型选择器

打开 `apps/?genre=#mix` 浏览全部类型，或用 `apps/?genre=fps#mix` 定位射击。点击类型后按分组浏览，输入关键词会跨组检索。键盘方向键移动、回车采用、Esc 取消。手选类型默认锁定，仍能直接改选。取消锁定可恢复随机。选择「采用」只更改预览中列出的维度，不会重新启用或覆盖已锁定、自定义的其他维度。点「查看案例」到知识库，展开案例可核对原始来源。

运行 `python apps/picker_smoke.py` 检查游戏厅搜索、子路径、类型全集、别名、键盘、案例、锁定、批量、自定义和五种屏宽。加 `--public` 复查 GitHub Pages 版本。

## 白俄罗斯方块

从游戏厅首页「本期精选」进入，或在本地服务打开 `apps/reef/`。游戏只保留无尽模式。棋盘宽 60、高 108 小格，每个大格为 6×6 小格。横向填满 60 个小格即消一行。虚线框显示落点，一格偏移就可能封住下方缺口。

|按键|操作|
|---|---|
|←、→、↓ 或 A、D、S|每次移动一个小格，长按连续移动|
|↑、W、空格或 J|变形，受阻时可先移开再试|
|Enter|直接落底|
|E|打开炸弹商店|
|B|使用一枚炸弹|
|P|暂停或继续|

手机上轻点棋盘变形，左右拖动平移，下滑加速。方向键可点按微调或长按连移，点「落底」直接放下。

### 无尽模式

首根长条保持居中落底可消六行。无尽模式的长条只保留五种尺寸，按高×宽显示：6×24、5×24、1×24、6×25、6×23。横竖朝向仍可旋转。未变化的大块每次变形有 1% 概率沿外边缘增加或减少恰好一个小格，轮廓保持连通；同一块不会叠加第二次边缘变化。若新轮廓与当前礁块冲突，则退回普通旋转。1×24 窄条照常旋转填缝。

每块落定得 10 分。一次消除 n 行另得 `10 × n × (n + 1) × 当前等级` 分。连续消行时，第 k 块再加 `50 × n × (k − 1)` 分。累计每消 15 行升一级，下落速度每级提高 5%（单格间隔最低 26 毫秒）。最高分只保存在当前浏览器。

### 炸弹商店

开局有 6 点能量，最多存 12 点。每块落定回 1 点，本次消除每满 3 行再回 1 点。商店每枚炸弹售价 6 点能量，可以攒能量购买多枚。

使用炸弹会移除棋盘底部 18 行，上方晶块随之下移。即使部分行原本有空格，也会按 18 行计入分数和升级进度。触顶后仍可进入商店并使用炸弹；若新块因此有合法落点，本局继续。点屏幕炸弹按钮或按 B 使用。

## 黑炉白轨 · 已验收

从游戏厅进入[黑炉白轨](https://tiee7.github.io/Game-Idea-Lab/apps/blackrail/)，或在本地服务打开 `apps/blackrail/`。四章路线中，岚先步进或跳过相邻敌影，澄接着护炉或在岔站补压，律最后驾驶一站。固定岔站允许机车选择白轨或黑轨；敌影随后按标出的速度靠近。旅程会保存在当前浏览器。

|按键|操作|
|---|---|
|方向键 / A、D|当前队员步进；律行动时左右键驾驶|
|↑ / W|在固定岔口换轨|
|J / 空格|岚跳过相邻敌影并清除|
|Q|澄架炉盾，挡下一次冲击|
|E|澄在出发台或岔站补压 |
|Enter|律驾驶一站；岔口可选白轨或黑轨|
|P|暂停或继续|
|R|结算后重开|

手机可以点相邻轨道节点和敌影，也可使用下方方向键、行动键与岔口线路按钮。轨道只在亮起的固定节点连接。岚、澄、律按顺序行动，三条命令用完后敌群推进一次。

逐款验收记录见 [acceptance.md](blackrail/acceptance.md)。运行 `node --test apps/blackrail.test.mjs`、`python apps/blackrail/smoke.py` 和 `python apps/blackrail/smoke.py --public`，分别检查规则、本机操作与线上游戏厅入口，并用实际页面控件通关四章。

## 星缆守夜 · 已验收

从[游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/starcable/)进入，或本地服务打开 `apps/starcable/`。这是 10 节点分岔星图上的三波短战役：舟手驶向星芯，测绘师扫描未知航点或压制敌影，守夜人攻击近敌或为归灯塔架盾。每轮三人各行动一次，次序由玩家决定；公开红色断纹是驶入即失败的裂隙。该作固定为 #102 战棋，完整组合可由 `node tools/production300.mjs --draw 102` 复现，已完成公开浏览器通关和逐款验收。详情见[验收记录](starcable/acceptance.md)。

|按键|操作|
|---|---|
|1 / 2 / 3|选择舟手 / 测绘师 / 守夜人|
|方向键 / WASD|沿星缆选相邻航点|
|M / Q / J / F / G|驾驶 / 扫描 / 压制 / 攻击 / 架盾|
|Enter|执行当前聚焦的地图节点|
|P|暂停或继续|
|R|结算后重开|

手机点按队员卡、行动按钮和目标航点。`node --test apps/starcable.test.mjs` 检查种子星图、移动、扫描、护盾、敌影、改装和胜负规则；`python apps/starcable/smoke.py` 检查 375px 触屏上的驾驶、扫描、架盾、回合推进、暂停、重开与页面布局。

## 炉盟远征 · 已验收

试玩入口：[游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/forgeguild/)；本地服务打开 `apps/forgeguild/`。这是一场三阶段公会副本：三名队员分别占据不同分区，玩家重排行动顺序，驾驶动力车穿门、斩手追击、护卫守住炉心。金色节拍窗强化动作；突击手推进、首领攻击和会亮红的熔口都公开预告。第 4、8 轮选择模块，战场从 7×7 扩大至 9×9、11×11。

手机可拖动队员卡或使用卡片旁箭头，点操作按钮与地图格执行命令。方向键 / WASD 移动地图焦点，Enter 执行；P 暂停，R 在结算后重开。完整操作规则在游戏内「完整规则与操作」中。

固定 #103 组合由 `node tools/production300.mjs --draw 103` 复现。`node --test apps/forgeguild.test.mjs` 检查规则和固定种子战役，`python apps/forgeguild/smoke.py` 检查触屏排序、自动保存、扩场、战役通关与五档宽度；`python apps/forgeguild/smoke.py --public` 已从线上游戏厅核验入口并打完整战役。

## 环铸灵境 · #104 已验收

试玩入口：[游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/ringweld/)；本地服务打开 `apps/ringweld/`。用 Three.js 呈现三层逐渐扩大的奇幻铸造园：选中一组双生灵兽后，沿格点逐步布出不交叉的闭环，准确围住两只同谱伙伴。铜炉返还线材，红色热口会惩罚冒险路线；每波收录两组后还要为下一层挑领队。

键盘方向键 / WASD 或下方方向按钮搭线，Backspace 退一步，Escape 撤线，Enter 闭环；P 暂停，结算后 R 换种子重开。固定 #104 组合由 `node tools/production300.mjs --draw 104` 复现。`node --test apps/ringweld.test.mjs` 检查围捕、危险、资源与完整战役；`python apps/ringweld/smoke.py` 与 `python apps/ringweld/smoke.py --public` 分别从本机和公开游戏厅通关三波、检查续存和五档布局。组合台往返、实机截图、断网包和线上目录入口均已通过；逐款结果见[验收记录](ringweld/acceptance.md)。

## 锈环回声

试玩入口：[游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/iron-loop/)；本地服务打开 `apps/iron-loop/`。方向键或 A / D 沿八站椭圆轨道持续驾驶。靠近节点 2、6（环港与铸造区）或 1、3、5（反应堆）后按 E 安装继电器；环港 3 号门、铸造区 0 号返程门、环港 7 号闸门都用 E 操作。

|按键|操作|
|---|---|
|A / D 或 ← / →|沿环轨逆时针 / 顺时针驾驶|
|E / Enter|安装继电器或操作当前闸门|
|空格|驶到脉冲标记节点，在命中前最后 0.58 秒弹反|
|Q|部署护卫，拦下当前脉冲的一次冲击|
|P|暂停或继续；R 在结算后重开|

安装继电器消耗 2 电荷和 1 合金；成功弹反返还 1 电荷。先在环港接通 2 号接口，进入铸造区接通 2 / 6 号位取得相位耦合器，然后折返环港打开 7 号闸门。核心有 6 点完整度，脉冲命中前有 2.15 秒预警；每局可部署两次护卫。手机屏幕底部有持续按压驾驶键和独立的安装、弹反、护卫按钮。

`node --test apps/iron-loop.test.mjs` 验证三片区路线、资源、弹反、护卫和失败条件；`python apps/iron-loop/smoke.py` 检查手机触控、首次安装和重开。

### 测试与离线版

用 `node --test apps/reef.test.mjs` 验证规则、边缘变化和炸弹商店，`python apps/arcade_smoke.py` 检查本地操作和游戏厅往返，`python apps/capture.py reef` 更新无尽模式实机截图与封面。

在仓库根目录运行 `python apps/package_reef.py ../白俄罗斯方块.html` 可生成离线单文件版。若聊天应用只显示预览，请先下载，再用系统浏览器打开。

## 引擎、抽签和离线游戏厅

运行页面不需 npm 或外部 CDN。Three.js 和 Phaser 放在 apps/vendor/。复现供应库和离线版可在仓库根运行以下命令。

```sh
npm ci --prefix tools/engines --ignore-scripts
node tools/engines/sync.mjs
node tools/engines/pack.mjs /tmp/Game-Idea-Lab.html
python tools/offline_smoke.py /tmp/Game-Idea-Lab.html
```

离线单文件包含登记作品、灵感老虎机、进阶组合台和素材，需支持 DecompressionStream 的现代浏览器，并允许脚本执行。解压按所选游戏进行。单文件与线上站点的本地存档分开。知识库外链仍需联网。测试时通过 Playwright 在断网环境下仅提供这份 HTML，检查进入游戏、载入组合、撤销和返回。

在组合台的「游戏示例」中按标题或类型查找已完成的 16 维游戏，点卡片载入，点「试玩」直接进入。创意档案另可查看规则。三维画面通过 WebGL 2 工作，兼容模式和较慢设备可能降低分辨率或改用平面视图。棱港突袭支持方向键上下瞄准，Shift 或右键开镜，鼠标可选锁定。

### 新游戏的登记与核查

复用 [build-game](../skills/build-game/SKILL.md) 完成独立作品。当前使用 `node tools/draw.mjs` 查看及校验原始抽样。脚本首次用 `--new` 产生 44 组，按序号分别派生种子，随机抽取 16 维，已抽取的类型在后续抽取中移出，过滤知识库里显式互斥的组合。原抽签文件受独占写入保护。它只记录候选，不决定上线状态。

在 apps/<slug>/spec.json 写入 draw 编号与策划，完成独立测试后依次运行以下命令。示例中的 slug 需替换为实际目录名。已登记的作品修改策划时应同步更新版本、spec 与 ideas/，保留历史。

```sh
node tools/register.mjs slug
python apps/capture.py slug
node tools/covers.mjs
python apps/check.py
node --test apps/*.test.mjs
python apps/slug/smoke.py
python apps/series_smoke.py slug
```

截图步骤除点击和 `wait:` 外，还支持 `key:Space` 等键盘操作、`delay:` 等待指定毫秒、`drag:<选择器>:<横向像素>` 拖动画面、`cell:列,行` 实际点击 Canvas 格位，用 `cue:` 逐帧等候短时机，以及 `frame:` 加选择器来保留一次短暂的实战提示。后者只推迟下一动画帧，不修改游戏数据。登记后的图像须人工核对构图、玩法可读性与说明。

每次更新截图后，用 `node tools/covers.mjs` 从第一张实机图生成游戏厅和离线版所用的 WebP 封面。该步骤需要 ImageMagick 的 `convert` 命令，保留 apps/shots 中的原始 PNG。直接使用已有封面打包无需安装 ImageMagick。

### 双人联机

有「双人联机」面板的作品在未连接时可单人运行。两台设备打开同款作品后，由一方点生成邀请，另一方粘贴并接受邀请，最后发起方粘贴回执并确认。只把代码交给信任的玩家，内容可能包含网络地址。静态方案使用 WebRTC 手动信令；双极环域还会向 Google / Cloudflare 公共 STUN 查询公网候选。没有 TURN 中继或公共匹配。STUN 可看到连接方公网地址，NAT 和防火墙仍可能阻断双方直连，不能保证每种公网环境都能连接。

浏览器无法直连时，可从源码根目录运行 `node tools/lan.mjs 3000`，通过 http://127.0.0.1:3000/ 在两个页面试用房间。若要在可信局域网内使用，可把本机的局域网 IP 作为第三个参数，例如 `node tools/lan.mjs 3000 192.168.1.10`，双方访问该主机的同一地址与端口。使用本地服务时会显示「双人房间」，一人创建并交给同伴十位房号，另一人输入房号后点加入。离开房间会删除内存中的待收消息。无需登录。此服务采用明文 HTTP，仅用于可信本地网络，请勿向公网开放。退出服务可用 Ctrl+C。离线 HTML 没有内置房间服务。

测试时执行 `python apps/cinder/smoke.py` 等各自的验证脚本，在回环地址上启动临时服务，用两个独立 Chromium 页面模拟玩家。不据此推断不同设备的网络可达性。

## 潮环泊务 · #111 已验收

《潮环泊务》是单人环港经营战役。三段泊站从 8 个节点扩到 10、12 个；玩家扫描或派船寻找配额浮货，旋转外环重排航程，在预告风暴和逐步逼近的竞争船长之间保留工票、护罩与船体，最后从 A 出口撤离。固定组合可由 `node tools/production300.mjs --draw 111` 复现。公开入口已验收并计入分类账：[试玩潮环泊务](https://tiee7.github.io/Game-Idea-Lab/apps/tidal-harbor/)。

鼠标或手机点选泊位，再点扫描、派船、转环、架罩、争夺或安全撤离。工票只在有效操作后消耗；刷新后会保存班次并从暂停状态续接。每段结束可修复船体、加派工票或补护罩。

`node --test apps/tidal-harbor.test.mjs`（9 项）检查固定环图、扫描、移动成本、转环、风暴、对手争货、护罩、末张工票撤离和段间整备；`python apps/tidal-harbor/smoke.py` 与 `python apps/tidal-harbor/smoke.py --public` 检查 375px 触屏、桌面、暂停续接和完整三段胜利路线。两张真实游戏图在 `apps/shots/tidal-harbor-*.png`。

## 星篆猎手 · #112 已验收

从[游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/sigil-hunt/)进入，或本地服务打开 `apps/sigil-hunt/`。符艇在七乘七星盘里与镜骑士轮流行动；每轮两次命令，拖接同纹双星印装填对应颜色弹药，避开提前公开的射线，再沿无遮挡射线击穿轮换弱点镜甲。三次命中获胜，耐久归零或第八轮结束则失败。

鼠标或手指拖动同组星印连接，也可点击符印卡完成。方向键 / WASD 一格驾驶，F 开火，G 升盾，P 暂停，R 重开；手机使用棋盘拖动、方向键和命令按钮。固定阵盘 seed 112 可重开复现，点「换阵」会改变星印位置和攻击线；刷新会从本机存档续接到暂停界面。

`node --test apps/sigil-hunt.test.mjs` 检查 9 项回合、配对、射线、护盾和终局规则；`python apps/sigil-hunt/smoke.py` 检查 375px 触屏和 1280px 桌面交互、胜利路线、暂停续接、存档和重开。逐项结果见[验收记录](sigil-hunt/acceptance.md)，完整固定组合见[开工门禁](../ideas/production-112.md)。

## 熔线群岛 · #113 已验收

从[游戏厅](../#games)或本地 `apps/molten-isles/` 打开。驾驶维修艇在三座浮炉之间竞速，外环回收锻芯，内航压缩时间；每座岛坞可更换线圈、护网或牵引头，并装到船首、左舷或尾机硬点。Three.js 程序化模型、程序生成工业面板纹理和 Three.js 资源都从本地目录加载；没有 WebGL 2 时切换到简化航图。

电脑用 A / D 或方向键侧移、W 加速、S 刹车、Space 过载、G 护网、P 暂停、R 重开。手机长按方向 / 油门 / 刹车按钮，点按过载或护网。固定 seed 113 可复现三段航线；记录里程、模块组合、每岛炉心、回收锻芯和最佳时间。

`node --test apps/molten-isles.test.mjs` 的 8 项规则测试、全仓 625 项测试、本机与公开三岛完整浏览器流程、320–1280px 六档宽度、游戏厅/组合台、竖屏、WebGL fallback 和 117 款断网包检查通过。检查范围见[逐款验收记录](molten-isles/acceptance.md)。

## 铸环疾行 · #114 已验收

从[游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/forge-ring/)进入，也可在本地服务打开 `apps/forge-ring/`。驾驶跃行检修车穿过三座各 252 米的环炉：0° 接通外侧宽轨，90° 接通更快的内轨。车手转向、起跳和避开压床 / 断轨；领航员旋转连接盘并发出揭示脉冲。每段必须收集一种不同模具；投产后会改变后续落台、电量或终端桥。失败会从本段铸台重试并保留此前产物。

桌面按 A / D 或方向键转向、W 加速、S 制动、Space 起跳、E 旋转、F 揭示、P 暂停、R 重开。手机长按驾驶键，点按起跳、旋转和揭示。Three.js 立体工厂与本地程序几何资源在 WebGL 2 不可用时降为可操作航图。完整规则、测试边界和公开验证见[逐款验收记录](forge-ring/acceptance.md)。

`node --test apps/forge-ring.test.mjs` 的 13 项规则测试、全仓 638 项 Node 测试、4 项 Python 单测、完整本地驾驶通关和双浏览器房间服务测试通过。320–1280px 七档布局、320 / 375 / 430px 竖屏点击目标、文字不被误选、游戏厅 / 组合台 / 档案往返、WebGL 降级、离线包入口、两张实机图和封面齐备。线上页面实际加载 Three.js 并驶过外轨连接盘；未测试异地网络双端、实体设备或真人试玩。

## 双相工域 · #115 已验收

从[游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/dualphase/)或本地 `apps/dualphase/` 打开。白黑轨道互锁；每轮两条有效指令，领航员、运料机和守炉机各行动一次。领航员越过巡检机可拆开路线，运料机搬回供能或铸造护幕，守炉机可以替炉心挡下一次预告冲击。赶在监工攻击前规划单位位置，并决定在汇流井切相、回收熔芯或预告末拍反制；打通首区后可继续扩张，也能回访旧区读取封存库。

桌面按 1/2/3 选单位、M 转移、J 越子、D 闪避、E 切相、Q 读取纹码、H 搬运、F 铸造、G 架盾、K 反制、P 暂停、R 重开；手机点单位、指令与线路站点。14 项规则测试、全仓 652 项 Node 测试、公开 375px 触屏与四区通关、游戏厅卡片入口、组合台回程、竖屏、离线包和两张实机截图均通过。规则、测试边界和 CI / Pages 证据见[逐款验收记录](dualphase/acceptance.md)。

## 霜庭织誓 · #116 已验收

从[游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/frostweave/)或本地 `apps/frostweave/` 打开。祭剑者在五座霜庭里读守誓人的预警、闪避和反击；用六枚锚石织出最多四条不相交防线，阻断射向玩家或钟炉的攻击，并持续产出辉光。每波结束后在守炉、织光和观星支援间取舍。

桌面按 WASD / 方向键移动、Space 闪避、K 格挡、J 反击、E 织光打断、点击两枚锚石连线、P 暂停；触屏用方向键盘和战斗按钮。Three.js 斜俯视立体场景与平面视图共用规则；WebGL 不可用时可继续完整通关。15 项本作规则测试、667 项全仓 Node 测试、本机与公开版五波路线、320–1280px 操作、游戏厅卡片、组合台回程、120 款离线包和两张实机图通过。CI `52913599677` 和 Pages 部署 `52913597337` 成功；边界与未验证项目见[逐款验收记录](frostweave/acceptance.md)。

## 拍界断浪 · #117 已验收

从[游戏厅](https://tiee7.github.io/Game-Idea-Lab/apps/beatcourt/)或本地 `apps/beatcourt/` 打开。5×5、7×7、9×9 三局逐步扩台；先读红色攻击区，再踏步避开或用正确方向架势格挡。成功防守会打开破绽，玩家贴身后可用反击打断来招。每局只有两点专注，需在洞察后两招和翻转镜盘之间选择。每拍 2.4 秒，第一拍等待玩家输入。

桌面使用 WASD / 方向键踏步、J 反击、K 朝向对手格挡、I 洞察、F 翻转镜盘、空格停步、P / Esc 暂停；触屏用四向踏步、四向架势和战斗按钮。9 项本作规则测试、676 项全仓 Node 测试、375px 触控完整三局、320–1280px 布局、游戏厅入口、组合台回程、121 款离线包与两张真实截图通过。浏览器自动操作不能代替真人试玩；实体手机与不同 GPU 尚未测试。完整范围见[逐款验收记录](beatcourt/acceptance.md)。
