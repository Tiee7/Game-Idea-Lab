import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inspect, toIdea } from "./engine.js";
import { fromValues, options, pitch, select, spin } from "./reel-engine.js";

const read = (path) => JSON.parse(readFileSync(new URL("../" + path + ".json", import.meta.url)));
const reels = read("taxonomy/reels");
const keys = reels.map((r) => r.id);
const first = Object.fromEntries(reels.map((r) => [r.id, r.items[0].id]));
const legacy = read("taxonomy/dimensions").map((d) => d.id);
const genes = Object.fromEntries(read("genes/catalog").map((x) => [x.id, x]));
const [genres, actions, goals, twists, worlds, feels] = reels.map((r) => r.items);

test("each reel has distinct named entries with reachable, resolved references", () => {
  assert.deepEqual(keys, ["genre", "action", "goal", "twist", "world", "feel"]);
  for (const { items } of reels) {
    for (const field of ["id", "title"])
      assert.equal(new Set(items.map((item) => item[field])).size, items.length);
  }
  for (const [items, field, targets] of [
    [genres, "actions", actions], [actions, "goals", goals], [actions, "twists", twists],
  ]) {
    assert.deepEqual(new Set(items.flatMap((item) => item[field])), new Set(targets.map((t) => t.id)));
    for (const item of items) assert.ok(new Set(item[field]).size >= 2, item.id);
  }
});

test("every compatible combination gives an actionable pitch and a lossless archive entry", () => {
  const variants = new Set();
  for (const genre of genres)
    for (const action of actions.filter((a) => genre.actions.includes(a.id)))
      for (const goal of action.goals)
        for (const twist of action.twists)
          for (const world of worlds)
            for (const feel of feels) {
              const state = { genre: genre.id, action: action.id, goal, twist, world: world.id, feel: feel.id };
              const { title, summary, choice, recovery, values } = pitch(reels, state);
              assert.ok(title && summary.length <= 80 && summary.includes(action.description));
              assert.ok(choice && choice.length <= 52 && recovery && recovery.length <= 52);
              assert.ok((values.failure + "。").includes(recovery));
              assert.deepEqual(Object.keys(values), legacy);
              for (const [key, id] of Object.entries(values)) {
                if (id.startsWith("+")) assert.ok(id.length > 1 && id.length <= 81, id);
                else assert.equal(genes[id]?.dimension, key, id);
              }
              assert.equal(inspect(values, genes).some((r) => r.type === "conflicts"), false);
              assert.deepEqual(fromValues(reels, values), state);
              variants.add(genre.id);
            }
  assert.equal(variants.size, genres.length);
});

test("seeded spins change viable free reels, including after non-genre locks", () => {
  const seen = new Set();
  for (let i = 0; i < 500; i++) seen.add(spin(reels, {}, [], String(i)).genre);
  assert.equal(seen.size, genres.length);
  for (let mask = 0; mask < 2 ** keys.length; mask++) {
    const locks = keys.filter((_, i) => mask & (1 << i));
    const before = spin(reels, {}, [], "test-" + mask);
    const frozen = Object.freeze({ ...before });
    const next = spin(reels, frozen, locks, "same");
    assert.deepEqual(next, spin(reels, before, locks, "same"));
    pitch(reels, next);
    for (const key of locks) assert.equal(next[key], before[key]);
    const canChange = keys.some((k) => !locks.includes(k) && options(reels, before, locks, k).length > 1);
    if (canChange) assert.notDeepEqual(next, before);
    else assert.deepEqual(next, before);
  }
});

test("picker narrows in both directions and keeps compatible neighbors", () => {
  assert.deepEqual(options(reels, first, ["action", "genre"], "genre").map((x) => x.id),
    genres.filter((g) => g.actions.includes(first.action)).map((g) => g.id));
  assert.deepEqual(select(reels, first, ["action", "genre"], "genre", "adventure"),
    { ...first, genre: "adventure" });
  assert.deepEqual(select(reels, first, keys, "world", "reef"), { ...first, world: "reef" });
  for (const key of keys) {
    const locks = ["goal", "feel"];
    for (const item of options(reels, first, locks, key)) {
      const result = select(reels, first, locks, key, item.id);
      assert.equal(result[key], item.id);
      for (const other of locks) if (key !== other) assert.equal(result[other], first[other]);
      pitch(reels, result);
    }
  }
});

test("impossible locks, unknown item IDs and incompatible assignments are rejected", () => {
  const incompatible = { ...first, action: "stack" };
  const locks = ["genre", "action"];
  assert.deepEqual(options(reels, incompatible, locks, "goal"), []);
  assert.throws(() => spin(reels, incompatible, locks, "repeat"), /解锁/);
  assert.throws(() => select(reels, first, ["genre"], "action", "stack"), /不兼容/);
  assert.throws(() => select(reels, first, [], "world", "invalid"), /不兼容/);
  assert.throws(() => pitch(reels, incompatible), /不兼容/);
  assert.throws(() => pitch(reels, { ...first, goal: "orders" }), /不兼容/);
  assert.throws(() => pitch(reels, { ...first, twist: "hand" }), /不兼容/);
});

test("archive restores generated snapshots but never overwrites edited or legacy values", () => {
  const restore = (idea) => Object.fromEntries([
    ...idea.gene_refs.map((id) => [genes[id].dimension, id]),
    ...Object.entries(idea.custom).map(([key, value]) => [key, "+" + value]),
  ]);
  const { values, title } = pitch(reels, first);
  assert.deepEqual(fromValues(reels, restore(toIdea(values, title, "idea.local-1"))), first);
  for (const key of legacy) assert.equal(fromValues(reels, { ...values, [key]: "+自定义" }), null);
  const existing = read("ideas/catalog").find((i) => i.id === "idea.reef");
  assert.equal(fromValues(reels, restore(existing)), null);
});
