import { test } from "node:test";
import assert from "node:assert/strict";
import { start, options, move } from "./tide/game.js";
test("enumerate every tide path, including win on last trip", () => {
  let won = 0,
    lost = 0;
  function walk(s) {
    if (s.status === "playing") {
      assert.ok(options(s).length);
      for (const k of options(s)) walk(move(s, k));
    } else {
      assert.equal(s.left, 0);
      assert.deepEqual(options(s), []);
      assert.equal(move(s, 1), s);
      s.status === "won" ? won++ : lost++;
    }
  }
  assert.equal(move(start, 0), start);
  assert.equal(move(start, 8), start);
  walk(start);
  assert.deepEqual({ won, lost }, { won: 4, lost: 12 });
});
import { readFileSync } from "node:fs";
import { record, compare } from "./feedback.js";
test("feedback consent, revision targets, exact predictions and calibration", () => {
  const [idea] = JSON.parse(
    readFileSync(new URL("../ideas/catalog.json", import.meta.url)),
  );
  const [design] = JSON.parse(
    readFileSync(new URL("../ideas/designs.json", import.meta.url)),
  );
  const fixture = {
    id: "feedback.test",
    idea,
    design,
    scores: idea.evaluation.scores,
    consent: true,
    outcome: "won",
    path: [1, 7, 3],
    proposal: { kind: "rule", target: "gene.budget", text: "fixture" },
  };
  assert.throws(() => record({ ...fixture, consent: false }));
  assert.throws(() =>
    record({
      ...fixture,
      proposal: { kind: "case", target: "case.gone", text: "fixture" },
    }),
  );
  const same = record(fixture);
  assert.equal(compare([]), null);
  assert.deepEqual(compare([same]).weights, idea.evaluation.weights);
  const changed = record({
    ...fixture,
    scores: [0, ...fixture.scores.slice(1)],
  });
  const summary = compare([same, changed]);
  assert.equal(summary.errors[0], 37);
  assert.ok(summary.weights[0] < 25);
  assert.throws(() =>
    compare([same, { ...changed, design_version: same.design_version + 1 }]),
  );
});
import { replay } from "./tide/game.js";
test("feedback route replay rejects invalid moves", () => {
  assert.equal(replay([1, 7, 3]), "won");
  assert.equal(replay([1, 3, 5]), "lost");
  assert.throws(() => replay([1, 1, 1]));
  assert.throws(() => replay([1, 7, 3, 0]));
});
