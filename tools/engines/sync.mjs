// Run npm ci --ignore-scripts in this folder before copying the pinned browser builds.
import { copyFileSync, mkdirSync } from "node:fs";
const dir = new URL("../../apps/vendor/", import.meta.url);
mkdirSync(dir, { recursive: true });
for (const [source, target] of [
  ["phaser/dist/phaser.min.js", "phaser.min.js"],
  ["phaser/LICENSE.md", "PHASER-LICENSE.txt"],
  ["three/build/three.module.min.js", "three.module.min.js"],
  ["three/build/three.core.min.js", "three.core.min.js"],
  ["three/LICENSE", "THREE-LICENSE.txt"],
])
  copyFileSync(new URL("./node_modules/" + source, import.meta.url), new URL(target, dir));
