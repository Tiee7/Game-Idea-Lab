// Build a local, network-independent arcade. Only registered games are included.
// Usage from repository root: node tools/engines/pack.mjs /tmp/game-lab.html
import { salvo } from "../../apps/salvo/collection.js";
import { arcadeOrder } from "../../apps/arcade-order.js";
import { build } from "esbuild";
import { gzipSync } from "node:zlib";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
const output = process.argv[2];
if (!output) throw Error("Supply a path for the HTML edition");
const read = (name) => readFileSync(name, "utf8");
const encode = (text) => gzipSync(text, { level: 9 }).toString("base64");
const uri = (name, mime) => "data:" + mime + ";base64," + readFileSync(name).toString("base64");
const clean = (text) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const mark = uri("apps/assets/mark.svg", "image/svg+xml");
const fullscreen = read("apps/fullscreen.js");
const collections = [
  "ideas/catalog",
  "ideas/designs",
  "taxonomy/dimensions",
  "taxonomy/reels",
  "genes/catalog",
  "cases/catalog",
  "cases/sources",
];
const data = Object.fromEntries(
  collections.map((path) => [path + ".json", JSON.parse(read(path + ".json"))]),
);
const games = data["ideas/designs.json"].filter((g) => g.prototype);
const manifests = {},
  cards = [],
  thumbs = {};
const licenses = [
  "LICENSE.md",
  ...readdirSync("LICENSES").map((n) => "LICENSES/" + n),
  ...readdirSync("apps/vendor")
    .filter((n) => n.endsWith("txt"))
    .map((n) => "apps/vendor/" + n),
];
for (const name of readdirSync("apps/assets/font", { recursive: true }))
  if (name.endsWith(".txt")) licenses.push("apps/assets/font/" + name);
function css(path) {
  if (path === "apps/arcade.css") return "";
  return read(path).replace(/@import\s+"(.+?)";/g, (_, sub) => css(join(dirname(path), sub)));
}
async function pack(slug, base) {
  const editor = slug === "mix";
  const assets = {};
  for (const name of editor ? [] : readdirSync(base, { recursive: true })) {
    const ext = name.split(".").pop();
    if (["webp", "png", "jpg", "svg"].includes(ext))
      assets[name] = uri(join(base, name), "image/" + ({ jpg: "jpeg", svg: "svg+xml" }[ext] || ext));
  }
  let html = read(join(base, "index.html"))
    .replaceAll("../assets/mark.svg", "assets/mark.svg")
    .replaceAll("assets/mark.svg", mark)
    .replace(/<link\s+rel="preload"[^>]*>/g, "")
    .replace(
      /<link\s+rel="stylesheet"\s+href="([^"]+)"\s*\/?\s*>/g,
      (_, file) => "<style>" + css(join(base, file)) + "</style>",
    )
    .replace(/<script src="\.\.\/fullscreen\.js"><\/script>/g, () => "<script>" + fullscreen + "</script>")
    .replace(/<script src="..\/vendor\/phaser.min.js"><\/script>/g, "__PHASER__");
  if (slug === "reef") {
    // Reef calls the shared Arcade font Pixel and uses the ocean only in CSS.
    html = html
      .replace(/@font-face\s*\{[^}]*\bPixel\b[^}]*\}/, "")
      .replaceAll(/\bPixel\b/g, "Arcade")
      .replace("url(ocean.webp)", () => "url(" + assets["ocean.webp"] + ")");
    delete assets["ocean.webp"];
  }
  const entry = html.match(/<script type="module" src="(.*?)"><\/script>/);
  if (!entry) throw Error("Missing entry " + slug);
  const result = await build({
    entryPoints: [join(base, entry[1])],
    write: false,
    bundle: true,
    format: "esm",
    target: "es2022",
    charset: "utf8",
    minify: true,
    legalComments: "inline",
  });
  const code = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
  const init = "<script>globalThis.gameAssets=" + JSON.stringify(assets) + ";<\/script>";
  html = html
    .replace("<title>", () => "<style>__SHARED_CSS__</style><title>")
    .replace(entry[0], () => init + '__BRIDGE__<script type="module">' + code + "<\/script>");
  manifests[slug] = encode(html);
}
for (const item of [...games].sort(arcadeOrder)) {
  const slug = item.prototype.split("/")[0];
  const file = item.arcade.screens[0].file;
  const idea = data["ideas/catalog.json"].find((i) => i.id === item.idea_id);
  const preset = idea.gene_refs.length + Object.keys(idea.custom).length === 16;
  const pic = uri("apps/covers/" + slug + ".webp", "image/webp");
  thumbs[file] = slug;
  const tags = [...item.arcade.categories, item.arcade.mode].join("　/　");
  cards.push(
    '<article><a href="#' +
      slug +
      '" class="launch" aria-label="试玩' +
      clean(item.title) +
      '"><img id="pic-' +
      slug +
      '" loading="lazy" src="' +
      pic +
      '" alt="' +
      clean(item.arcade.screens[0].caption) +
      '"/><div><small>' +
      clean(tags) +
      "</small><h2>" +
      clean(item.title) +
      "</h2><p>" +
      clean(item.arcade.pitch) +
      '</p></div></a><footer><a href="#' +
      slug +
      '">开始游戏　▶</a>' +
      (preset ? '<a href="#mix-' + slug + '">组合方案 ↗</a>' : "") +
      "</footer></article>",
  );
  await pack(slug, join("apps", slug));
}
await pack("mix", "apps");
const shared = read("apps/arcade.css").replace(
  /url\(assets\/font\/(.*?)\)/,
  (_, f) => "url(" + uri("apps/assets/font/" + f, "font/woff2") + ")",
);
const payload = JSON.stringify({
  collection: Object.fromEntries(salvo),
  startCollection: process.argv.includes("--salvo"),
  manifests,
  thumbs,
  phaser: encode(read("apps/vendor/phaser.min.js")),
  library: encode(JSON.stringify(data)),
});
const template = read("tools/engines/kiosk.html")
  .replaceAll("%%MARK%%", mark)
  .replace("%%COMMON%%", () => shared)
  .replace("%%COUNT%%", String(games.length))
  .replace("%%LIBRARY%%", () => cards.join("\n"))
  .replace("%%PAYLOAD%%", () => payload)
  .replace("%%CREDITS%%", () => licenses.map((n) => clean(read(n))).join("\n"));
writeFileSync(resolve(output), template);
console.log(games.length, "playable games,", Math.round(Buffer.byteLength(template) / 1024), "KiB");
