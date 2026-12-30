import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const read = (file) => readFileSync(new URL(file, import.meta.url));
const json = (file) => JSON.parse(read(file));
const designs = json("../ideas/designs.json").filter((d) => d.prototype);

test("playable specs trace to a recorded draw or a complete hand-picked combination", () => {
  const ideas = new Map(json("../ideas/catalog.json").map((i) => [i.id, i]));
  const dimensions = json("../taxonomy/dimensions.json").map((d) => d.id);
  const genes = new Map(json("../genes/catalog.json").map((g) => [g.id, g.dimension]));
  const { draws } = json("../ideas/draws.json");
  const production = json("../ideas/production-300.json");
  const pending = new Map(draws.map((draw) => [draw.n, draw.genes]));
  assert.equal(pending.size, draws.length);
  for (const design of designs) {
    const slug = design.prototype.split("/")[0];
    const path = slug + "/spec.json";
    if (!existsSync(new URL(path, import.meta.url))) {
      // Older arcade experiments are outside the 300-game acceptance ledger.
      continue;
    }
    const {
      draw,
      gene_refs: selectedRefs,
      genes: legacyRefs,
      description,
      parent_ids,
      idea_id,
      production_slot,
      ...spec
    } = json(path);
    assert.notEqual(draw === undefined, selectedRefs === undefined && legacyRefs === undefined, slug + " needs exactly one source");
    const idea = ideas.get(design.idea_id);
    assert.ok(idea, slug + " has a registered idea");
    assert.equal(idea.gene_refs.length, dimensions.length, slug);
    if (draw !== undefined) {
      assert.ok(pending.has(draw), slug + " has an unknown or reused draw");
      assert.deepEqual(idea.gene_refs, pending.get(draw), slug);
      pending.delete(draw);
    } else {
      const refs = selectedRefs ?? legacyRefs;
      assert.deepEqual(refs, idea.gene_refs, slug + " hand-picked genes");
    }
    assert.deepEqual(idea.gene_refs.map((id) => genes.get(id)), dimensions, slug + " dimension order");
    assert.equal(idea.title, spec.title, slug);
    assert.equal(idea.description, description, slug);
    if (production_slot !== undefined)
      assert.ok(production.reserved_slots.some((reservation) => reservation.slot === production_slot && reservation.game_id === design.id), slug + ".production_slot");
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
