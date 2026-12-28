// Create a separate, reproducible production queue. Unbuilt ideas never enter the game index.
import { readFileSync, writeFileSync } from "node:fs";
import { explore } from "../apps/engine.js";
const load = (name) => JSON.parse(readFileSync(new URL("../" + name + ".json", import.meta.url)));
const queue = new URL("../ideas/draws.json", import.meta.url);
const replay = !process.argv.includes("--new");
const seed = replay ? JSON.parse(readFileSync(queue)).seed : crypto.randomUUID();
const dims = load("taxonomy/dimensions").map((d) => d.id);
const catalog = load("genes/catalog").filter((x) => x.status === "active");
const index = Object.fromEntries(catalog.map((x) => [x.id, x]));
const pools = Object.fromEntries(
  dims.map((d) => [d, catalog.filter((x) => x.dimension === d).map((x) => x.id)]),
);
const values = Object.fromEntries(dims.map((d) => [d, null]));
const draws = [];
for (let n = 7; n <= 50; n++) {
  const [set] = explore({
    mode: "random",
    locks: [],
    seed: seed + "/" + n,
    strict: true,
    values,
    pools,
    index,
  });
  if (!set) throw Error("No possible draw " + n);
  draws.push({ n, genes: Object.values(set) });
  pools.genre = pools.genre.filter((g) => g !== set.genre);
}
const output = JSON.stringify({ seed, draws }, null, 2) + "\n";
if (!replay) writeFileSync(queue, output, { flag: "wx" });
else if (output !== readFileSync(queue, "utf8"))
  throw Error("Draw catalog no longer matches the recorded seed.");
for (const { n, genes } of draws) console.log(n, genes.map((g) => index[g].title).join(" "));
