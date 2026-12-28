// Encode the actual first playfield capture for the grid and offline launcher.
// The two source PNGs remain untouched and are used by the full-size gallery.
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
const designs = JSON.parse(readFileSync("ideas/designs.json"));
mkdirSync("apps/covers", { recursive: true });
for (const g of designs.filter((d) => d.prototype)) {
  const png = "apps/" + g.arcade.screens[0].file;
  const file = "apps/covers/" + g.prototype.split("/")[0] + ".webp";
  if ((statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0) >= statSync(png).mtimeMs) continue;
  execFileSync("convert", [png, "-quality", "88", file]);
}
