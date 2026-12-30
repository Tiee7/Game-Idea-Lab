import test from "node:test";
import assert from "node:assert/strict";
import {
  begin,
  drive,
  fire,
  select,
  tick,
  coverage,
  legal,
  traps,
  suggest,
  restore,
  snapshot,
  path,
} from "./flux/game.js";

test("Flux Driver • every generated orientation has a fully covering route", () => {
  for (let zone = 0; zone < 3; zone++)
    for (let seed = 0; seed < 8; seed++) {
      const s = begin(zone, seed);
      s.budget = s.n * s.n - s.terminals.length;
      for (const line of path(zone, seed)) {
        for (const i of line.slice(1)) {
          assert.equal(suggest(s), i);
          assert.ok(drive(s, i));
          fire(s);
        }
        if (s.phase === "draft") {
          assert.equal(new Set(s.queue).size, 3);
          assert.ok(
            select(
              s,
              s.queue.find((j) => j !== 2),
            ),
          );
        }
      }
      assert.equal(coverage(s), s.n * s.n);
      assert.equal(s.phase, "clear");
      assert.equal(s.budget, 0);
    }
});
test("Flux Driver • alarms, attacks and two-step collision cost", () => {
  const s = begin();
  assert.deepEqual(legal(s), [8]);
  assert.deepEqual(traps(s), [8]);
  assert.equal(drive(s, 13), false);
  assert.ok(drive(s, 8));
  assert.equal(s.phase, "attack");
  assert.equal(drive(s, 9), false);
  tick(s, 3);
  assert.equal(s.budget, 14);
  assert.ok(drive(s, 9));
  assert.ok(fire(s));
  assert.equal(s.kills, 1);
  assert.equal(drive(s, 8), false);
});
test("Flux Driver • blockade and exhaustion preserve final board", () => {
  const s = begin();
  s.budget = 1;
  drive(s, 8);
  fire(s);
  assert.equal(s.phase, "lost");
  assert.deepEqual(s.wires, [[12, 8]]);
  const a = begin();
  for (const i of [8, 9, 10, 11, 15, 14]) {
    drive(a, i);
    fire(a);
  }
  assert.equal(a.phase, "lost");
  assert.equal(a.budget, 11);
});
test("Flux Driver • interrupted encounters and terminal selections resume safely", () => {
  const s = begin();
  drive(s, 8);
  tick(s, 0.71);
  const save = restore(snapshot(s));
  assert.equal(save.timer, 0);
  assert.equal(save.phase, "attack");
  fire(save);
  for (const i of [9, 10, 6, 5]) {
    drive(save, i);
    fire(save);
  }
  const built = restore(save);
  assert.equal(built.phase, "draft");
  assert.ok(select(built, 4));
  assert.equal(built.gear[4], 2);
  assert.equal(restore({ ...save, wires: [[0, 1]] }), null);
});
