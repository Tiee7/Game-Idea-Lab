import { test } from "node:test";
import assert from "node:assert/strict";
import { generate, signature } from "./engine.js";
test("seed, locks and bounded unique batch", () => {
  const args = {
    values: { a: "a", b: "c" },
    locks: ["b"],
    pools: { a: ["a", "b"], b: ["c", "d"] },
    seed: "one",
    count: 20,
  };
  const result = generate(args);
  assert.deepEqual(result, generate(args));
  assert.equal(result.length, 2);
  assert.ok(result.every((x) => x.b === "c"));
  assert.equal(signature(result[0]), signature({ b: "c", a: result[0].a }));
  assert.deepEqual(generate({ ...args, accept: () => false }), []);
});
import { readFileSync } from "node:fs";
import { inspect, explore, review, average } from "./engine.js";
const read = (p) =>
  JSON.parse(readFileSync(new URL("../" + p + ".json", import.meta.url)));
const genes = read("genes/catalog"),
  index = Object.fromEntries(
    [...genes, ...read("cases/catalog")].map((x) => [x.id, x]),
  );
const pools = Object.fromEntries(
  read("taxonomy/dimensions").map((d) => [
    d.id,
    genes.filter((g) => g.dimension === d.id).map((g) => g.id),
  ]),
);
const values = Object.fromEntries(
  Object.entries(pools).map(([k, v]) => [k, v[0]]),
);
const args = { index, pools, values, locks: [], seed: "sample" };
test("filter and explain relations", () => {
  const v = { duration: "gene.short", growth: "gene.campaign" };
  assert.equal(inspect(v, index)[0].type, "conflicts");
  assert.deepEqual(
    explore({ ...args, values: v, locks: Object.keys(v), strict: true }),
    [],
  );
  assert.equal(
    inspect({ goal: "gene.link", mechanism: "gene.rotate" }, index)[0].type,
    "fits",
  );
});
test("direct, limit, mix, reverse, mutate, hybrid", () => {
  const run = (mode, opt = {}) => explore({ ...args, mode, ...opt })[0];
  assert.equal(run("direct", { locks: ["role"] }).role, values.role);
  assert.equal(run("limit").constraint, "gene.budget");
  const mix = run("mix");
  assert.ok(
    !read("cases/catalog").some(
      (c) => c.gene_refs.includes(mix.genre) && c.gene_refs.includes(mix.role),
    ),
  );
  assert.match(run("reverse").goal, /阻止/);
  const mutant = run("mutate");
  assert.equal(
    Object.keys(values).filter((k) => mutant[k] !== values[k]).length,
    1,
  );
  const partner = { ...values, goal: "gene.cover", role: "gene.driver" };
  const hybrid = run("hybrid", { partner });
  assert.notDeepEqual(hybrid, values);
  assert.notDeepEqual(hybrid, partner);
  assert.throws(() => run("hybrid", { partner: values }));
});
test("review evidence and weighting", () => {
  const ev = read("ideas/catalog")[0].evaluation;
  assert.equal(average(ev.scores, ev.weights), ev.total);
  assert.throws(() => average(ev.scores, [0, 0, 0, 0, 0, 0]));
  assert.throws(() =>
    review({ ...ev, evidence: ["case.gone"] }, ev.weights, index, values),
  );
});
test("budget and coverage surface the prototype reachability check", () => {
  const rules = inspect(
    { goal: "gene.cover", constraint: "gene.budget" },
    index,
  );
  assert.ok(rules.some((r) => r.evidence.includes("case.tide")));
});
test("genre navigation and locked crossovers retain the chosen genre", () => {
  const ids = pools.genre;
  assert.ok(ids.length >= 50);
  for (const id of ids) {
    const g = index[id];
    assert.equal(g.tags[0], "类型");
    assert.ok(g.tags[1] && g.tags.slice(2).some((x) => /[a-z]/i.test(x)), id);
  }
  for (const id of [
    "gene.fps",
    "gene.moba",
    "gene.tps",
    "gene.rpg",
    "gene.rts",
  ]) {
    const input = {
      ...args,
      values: { ...values, genre: id },
      locks: ["genre"],
      count: 5,
    };
    for (const mode of ["mix", "random", "direct"]) {
      const results = explore({ ...input, mode });
      assert.equal(results.length, 5);
      assert.ok(results.every((x) => x.genre === id));
    }
  }
});
