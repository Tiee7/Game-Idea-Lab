# 本地实验台

在仓库根运行 `python -m http.server 3000 --bind 127.0.0.1`，打开 http://127.0.0.1:3000/apps/ 。不需服务端模型或构建。锁定保留当前值，停用移除该维。固定种子和同一输入用于重抽复现。批量最多 50 条，候选不足或采样耗尽会返回较少条目。档案依赖同源 localStorage，请导出备份。

开发检查使用 Python 3.11+、Node 22.18+ 与 Chromium。先运行 `python -m pip install -r apps/requirements.txt`，若缺少系统 chromium 再运行 `python -m playwright install chromium`。

```sh
python apps/check.py
python -m unittest discover -s apps
node --test apps/*.test.mjs
python apps/smoke.py
```

最后一项在临时回环端口启动静态服务器、通过无头浏览器访问 /apps/，退出时关闭服务。

## 演化

选择模式后生成，批量探索沿用同一模式。定向须先锁定；混搭从未共同出现在同一案例的类型与身份取样；极限限制短局及步数；逆向把目标改为阻止对手；变异只动一个未锁维度。难度上限检查已知基因，自定义内容需自行复核。过滤冲突只覆盖已声明的边。

从创意档案恢复，修改后另存形成分支。杂交需先恢复第一份，选择另一份档案，至少两个可变维度有差异，交替继承差异项。档案中箭头可回到父节点。权重顺序见路线图，输入 0–100 并按总和归一化。将 evaluate-idea Skill 生成的 JSON 粘贴进未评估的收藏，或按模板填入人工评价。网页离线核对字段和依据 ID，语义由人审查。每节点保存一次原评估；调整权重只重算比较分。内置「潮汐邮路」是 Codex 设计预测示例，未经真人试玩。

## 策划与试玩

从「创意档案」展开策划文档。收藏项以基因为起点生成草案，编辑后立即导出 JSON；用 Codex 读取交接包与 skills/write-gdd/SKILL.md 完成规格和实现。网页不调用远程 API。已有完整策划的内置案例附试玩入口，也可直接打开 http://127.0.0.1:3000/apps/tide/ 。验收操作见 ideas/designs.json。

### 动作游戏示例

点击组合台顶部的示例卡会替换当前 16 维，仅锁定类型。点「撤销」可恢复之前的配置。若只想换类型，打开「类型」选择器。示例旁的「试玩」和游戏中的「组合方案」可互相跳转。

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

[线上首页](https://tiee7.github.io/Game-Idea-Lab/) 与本机根路径使用相同相对链接。游戏目录从 ideas/designs.json 读取所有可玩记录。收藏只在当前浏览器保存。首页精选图为插画，每款游戏的相册展示真实游戏区域。

1. 以 apps/<slug>/index.html 为入口，游戏区域设置 class="stage"，用 ../../#games 返回目录。保持状态逻辑可单测。
2. 在 ideas/catalog.json 登记创意，在 ideas/designs.json 写入对应策划与 prototype（相对 apps/）。按 taxonomy/design.schema.json 填写 arcade 的 categories、mode、pitch、screens。精选作品另有 banner。
3. 每张截图指定 shots/ 下唯一的 PNG 文件、说明 caption、从上一张继续的操作 steps。选择器表示点击，wait: 前缀表示等该选择器可见。只使用游戏内控件。运行 `python apps/capture.py` 由 Chromium 操作并截取每个游戏区域，检查实际构图后提交。实时游戏的截图会随帧时序变化。
4. 运行上述检查与 `python apps/arcade_smoke.py`。校验器检查所有游戏子目录均已登记、截图齐全、创意引用和版本有效。新玩法补单元测试和从目录进入试玩的浏览器步骤。发布后可用 `python apps/arcade_smoke.py --public` 复验。
5. 潮汐邮路 v2 的反馈仅在第一关开放，v1 记录单独导出或删除。其他关卡和游戏没有采集入口。

## 类型选择器

打开 `apps/?genre=#mix` 浏览全部类型，或用 `apps/?genre=fps#mix` 定位射击。点击类型后按分组浏览，输入关键词会跨组检索。键盘方向键移动、回车采用、Esc 取消。手选类型默认锁定，仍能直接改选。取消锁定可恢复随机。选择「采用」只更改预览中列出的维度，不会重新启用或覆盖已锁定、自定义的其他维度。点「查看案例」到知识库，展开案例可核对原始来源。

运行 `python apps/picker_smoke.py` 检查游戏厅搜索、子路径、类型全集、别名、键盘、案例、锁定、批量、自定义和五种屏宽。加 `--public` 复查 GitHub Pages 版本。

## 引擎、抽签和离线游戏厅

运行页面不需 npm 或外部 CDN。Three.js 和 Phaser 放在 apps/vendor/。复现供应库和离线版可在仓库根运行以下命令。

```sh
npm ci --prefix tools/engines --ignore-scripts
node tools/engines/sync.mjs
node tools/engines/pack.mjs /tmp/Game-Idea-Lab.html
python tools/offline_smoke.py /tmp/Game-Idea-Lab.html
```

离线单文件包含登记作品、组合台和素材，需支持 DecompressionStream 的现代浏览器，并允许脚本执行。解压按所选游戏进行。单文件与线上站点的本地存档分开。知识库外链仍需联网。测试时通过 Playwright 在断网环境下仅提供这份 HTML，检查进入游戏、载入组合、撤销和返回。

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

截图步骤除点击和 `wait:` 外，还支持 `key:Space` 等键盘操作，用 `cue:` 逐帧等候短时机，以及 `frame:` 加选择器来保留一次短暂的实战提示。后者只推迟下一动画帧，不修改游戏数据。登记后的图像须人工核对构图、玩法可读性与说明。

每次更新截图后，用 `node tools/covers.mjs` 从第一张实机图生成游戏厅和离线版所用的 WebP 封面。该步骤需要 ImageMagick 的 `convert` 命令，保留 apps/shots 中的原始 PNG。直接使用已有封面打包无需安装 ImageMagick。

### 双人联机

有「双人联机」面板的作品在未连接时可单人运行。两台设备打开同款作品后，由一方点生成邀请，另一方粘贴并接受邀请，最后发起方粘贴回执并确认。只把代码交给信任的玩家，内容可能包含网络地址。静态方案使用 WebRTC 主机候选，依赖双方设备直接可达和浏览器支持。未提供公共匹配、穿透或中继。

浏览器无法直连时，可从源码根目录运行 `node tools/lan.mjs 3000`，通过 http://127.0.0.1:3000/ 在两个页面试用房间。若要在可信局域网内使用，可把本机的局域网 IP 作为第三个参数，例如 `node tools/lan.mjs 3000 192.168.1.10`，双方访问该主机的同一地址与端口。使用本地服务时会显示「双人房间」，一人创建并交给同伴十位房号，另一人输入房号后点加入。离开房间会删除内存中的待收消息。无需登录。此服务采用明文 HTTP，仅用于可信本地网络，请勿向公网开放。退出服务可用 Ctrl+C。离线 HTML 没有内置房间服务。

测试时执行 `python apps/cinder/smoke.py` 等各自的验证脚本，在回环地址上启动临时服务，用两个独立 Chromium 页面模拟玩家。不据此推断不同设备的网络可达性。
