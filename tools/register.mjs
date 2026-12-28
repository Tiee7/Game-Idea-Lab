// Produce the canonical idea/design pair from an authored spec and the recorded draw.
// Staging is explicit. Only add reviewed games to the catalog.
import { readFileSync as read, writeFileSync, existsSync } from "node:fs";
import { toIdea, inspect } from "../apps/engine.js";
import assert from "node:assert/strict";
const file = (path) => new URL("../" + path, import.meta.url);
const json = (path) => JSON.parse(read(file(path + ".json")));
const genes = Object.fromEntries(json("genes/catalog").map((g) => [g.id, g]));
const { draws } = json("ideas/draws");
const ideas = json("ideas/catalog"),
  games = json("ideas/designs");
const names = process.argv.slice(2);
assert(names.length, "Use node tools/register.mjs <slug> ...");
for (const slug of names) {
  assert(/^[a-z][a-z0-9-]+$/.test(slug));
  const dir = "apps/" + slug + "/";
  assert(existsSync(file(dir + "index.html")) && existsSync(file("apps/" + slug + ".test.mjs")), slug);
  const { draw, description, ...spec } = json(dir + "spec");
  const drawn = draws.find((d) => d.n === draw);
  assert(drawn, "No draw " + draw);
  const refs = drawn.genes;
  const values = Object.fromEntries(refs.map((id) => [genes[id].dimension, id]));
  assert.equal(Object.keys(values).length, 16);
  assert.equal(inspect(values, genes).filter((x) => x.type === "conflicts").length, 0);
  const idea = toIdea(values, spec.title, "idea." + slug);
  idea.description = description;
  assert(
    !ideas.some((i) => i.id === idea.id || i.title === idea.title || i.gene_refs.join() === refs.join()),
    "Already registered " + slug,
  );
  assert(spec.arcade.screens.length >= 2);
  for (const shot of spec.arcade.screens) assert(shot.file.startsWith("shots/" + slug + "-"));
  games.push({
    id: "gdd." + slug,
    schema_version: 1,
    version: 1,
    idea_id: idea.id,
    idea_version: 1,
    ...spec,
    prototype: slug + "/index.html",
  });
  ideas.push(idea);
  console.log("#" + draw, slug, idea.title);
}
for (const [name, rows] of [
  ["catalog", ideas],
  ["designs", games],
])
  writeFileSync(file("ideas/" + name + ".json"), JSON.stringify(rows, null, 2) + "\n");
