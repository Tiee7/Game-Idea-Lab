import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const read = (file) => readFileSync(new URL(file, import.meta.url));
const json = (file) => JSON.parse(read(file));
const designs = json("../ideas/designs.json").filter((d) => d.prototype);

test("drawn and custom ideas match their playable designs and test files", () => {
  const ideas = new Map(json("../ideas/catalog.json").map((i) => [i.id, i]));
  const { draws } = json("../ideas/draws.json");
  const pending = new Map(draws.map((draw) => [draw.n, draw.genes]));
  assert.equal(pending.size, draws.length);
  for (const design of designs) {
    const slug = design.prototype.split("/")[0];
    const path = slug + "/spec.json";
    if (!existsSync(new URL(path, import.meta.url))) continue;
    const { draw, description, parent_ids, genes: customGenes, ...spec } = json(path);
    const idea = ideas.get(design.idea_id);
    assert.equal(idea.gene_refs.length, 16, slug);
    if (draw !== undefined) {
      assert.ok(pending.has(draw), slug + " has an unknown or reused draw");
      assert.deepEqual(idea.gene_refs, pending.get(draw), slug);
      pending.delete(draw);
    } else {
      assert.deepEqual(customGenes, idea.gene_refs, slug + " custom genes");
    }
    assert.equal(idea.description, description, slug);
    for (const [key, value] of Object.entries(spec)) assert.deepEqual(design[key], value, slug + "." + key);
    for (const suffix of [".test.mjs", "/smoke.py"]) assert.ok(existsSync(new URL(slug + suffix, import.meta.url)), slug + suffix);
  }
  assert.deepEqual([...pending.keys()], []);
});

test("the arcade has WebP covers and distinct screenshots for every game", () => {
  for (const design of designs) {
    const slug = design.prototype.split("/")[0];
    const cover = read("covers/" + slug + ".webp");
    assert.equal(cover.toString("ascii", 8, 12), "WEBP", slug);
    const shots = design.arcade.screens.map((shot) => read(shot.file));
    assert.ok(shots.length >= 2, slug);
    for (let i = 1; i < shots.length; i++) assert.ok(!shots[i].equals(shots[0]), slug);
  }
});
