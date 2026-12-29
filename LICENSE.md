# Game Idea Lab · 授权范围

Copyright © 2026 Game Idea Lab contributors。按照 [0001](decisions/0001-foundation.md) 分层适用。

|原创部分|本地正式文本|核对来源|
|---|---|---|
|apps/ 中的源代码、测试及 taxonomy/ 下的 schema|[Apache-2.0](LICENSES/Apache-2.0.txt)|[ASF](https://www.apache.org/licenses/LICENSE-2.0.txt)|
|skills/|[MIT](LICENSES/MIT.txt)|[OSI](https://opensource.org/license/mit)|
|docs/method.md 与 taxonomy/README.md 以及公开库内的原创定义与设计分析|[CC BY-SA 4.0](LICENSES/CC-BY-SA-4.0.txt)|[CC](https://creativecommons.org/licenses/by-sa/4.0/legalcode.txt)|
|明确公开的数据库整体，即 taxonomy/dimensions.json、genes/catalog.json、cases/catalog.json、cases/sources.json 的汇编|[ODbL 1.0](LICENSES/ODbL-1.0.txt)|[ODC](https://opendatacommons.org/licenses/odbl/1-0/)|

署名请保留 [Game Idea Lab contributors](https://github.com/Tiee7/Game-Idea-Lab)、相应许可链接并说明改动。数据库声明：Game Idea Lab is made available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). 对象的 license 标明数据库或档案范围，第三方材料、商标及外链内容不在授权内。source.rights 仅记录上游声明，不转授上游许可。其余内容（含创意档案和个人反馈）保留权利。

## 网页美术

apps/assets/font/ 随附 [缝合像素字体 12px 简中 2026.11.10](https://github.com/TakWolf/fusion-pixel-font/releases/tag/2026.11.10) 原始 WOFF2、OFL-1.1 正文及其上游声明，按该目录内许可使用。apps/assets/tide.png、apps/assets/reef.webp 和 apps/reef/ocean.webp 为项目生成的像素插画，apps/shots/ 为实机截图，未单独开放授权。根入口 index.html 的源码与 apps/ 源码同按 Apache-2.0 授权。

## 游戏运行库及素材

- [Three.js r180](https://github.com/mrdoob/three.js/tree/r180) 和 [Phaser 3.90.0](https://github.com/phaserjs/phaser/tree/v3.90.0) 的浏览器发行版按各自的 MIT 许可使用，原始声明在 apps/vendor/THREE-LICENSE.txt 与 apps/vendor/PHASER-LICENSE.txt。打包工具依赖版本记录在 tools/engines/package-lock.json。
- 《棱港突袭》采用 Poly Haven 的 [CC0 资源](https://polyhaven.com/license)，将原始 JPG 等比例转码为 WebP，保留漫反射、法线及粗糙度贴图。天幕 sky 来自 [Industrial Sunset 02 (Pure Sky)](https://polyhaven.com/a/industrial_sunset_02_puresky)，Sergej Majboroda、Jarod Guest。地面 quay 与蓝色金属 metal 来自 Rob Tuytel 的 [Concrete Floor Damaged 01](https://polyhaven.com/a/concrete_floor_damaged_01)、[Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate)。红色金属 oxide 来自 Amal Kumar 的 [Rusty Painted Metal](https://polyhaven.com/a/rusty_painted_metal)。本地文件位于 apps/beacon/materials/。
- 《烬火回廊》的角色与地宫、《双星照影》的山景、《霜垒空战》《失名群岛》《与鸦争秋》《灰沼夜车》《白塔飞骑》《岸防工事》《狼口末班》《第七邮亭》《铁环围猎》《镜中来客》《雨港十一人》的插图及图集，以及《静默舱段》《蓝礁前哨》《赤湾夜哨》《铸色护卫》《云桥双翼》《金枝商队》的场景和棋子图集均为本项目生成，未单独开放授权。apps/covers/ 是首张实机图的 WebP 转码。
- 音效和《脉冲车间》的原创打击节奏由本地 Web Audio 程序合成，无外部音轨。
