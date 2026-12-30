import test from "node:test";
import assert from "node:assert/strict";
import { newLog, apply, estimate, eligible, restore } from "./archivist/game.js";

// Each row records a route, the three placements and the chosen blueprint.
const voyages = {
  witness: ["00210", "01231", "11300", "03200", "11232", "01030"],
  dark: ["02131", "01230", "11021", "01202", "03201", "01231"],
  refuge: ["02311", "10120", "11021", "03200", "11202", "12011"],
  voices: ["02312", "10321", "13101", "02012", "03010", "10132"],
  empty: ["12011", "02131", "11301", "13012", "11020", "10132"],
};

test("archivist: five different outcomes are reachable and each voyage can resume after every decision", () => {
  for (const [outcome, route] of Object.entries(voyages)) {
    const history = [];
    const s = newLog();
    for (const [i, row] of route.entries()) {
      const [path, a, b, c, card] = row.split("").map(Number);
      const steps = [["navigate", path], ["place", a], ["place", b], ["place", c], ["run"]];
      if (i < 5) steps.push(["install", card]);
      for (const cmd of steps) {
        assert.ok(apply(s, cmd));
        history.push(cmd);
        assert.deepEqual(restore(history), s);
      }
    }
    assert.equal(s.ending, outcome);
    assert.equal(s.phase, "end");
    assert.equal(s.history.length, 6);
    assert.equal(s.deck.length, 5);
    assert.ok(!apply(s, ["install", 1]));
    assert.ok(!apply(s, ["navigate", 1]));
  }
});

test("archivist: positions are unique, ordered and reversible. Invalid saves cannot bypass them", () => {
  const s = newLog();
  assert.ok(apply(s, ["navigate", 0]));
  for (const i of [1, 2, 3]) {
    assert.ok(apply(s, ["place", i]));
    assert.ok(!apply(s, ["place", i]));
  }
  assert.ok(!eligible(s));
  assert.ok(!apply(s, ["run"]));
  assert.ok(apply(s, ["clear"]));
  assert.deepEqual(s.slots, []);
  assert.throws(() => restore([["run"]]));
  assert.throws(() =>
    restore([
      ["navigate", 0],
      ["place", 9],
    ]),
  );
});

test("archivist: power upgrades affect following shifts, own cards activate only in the right order", () => {
  const s = restore([
    ["navigate", 0],
    ["place", 0],
    ["place", 2],
    ["place", 1],
  ]);
  assert.deepEqual(estimate(s), { delta: [2, 4, 0, 1], active: [] });
  assert.ok(apply(s, ["run"]));
  assert.deepEqual(s.stats, [2, 4, 0, 3]);
  apply(s, ["install", 0]);
  apply(s, ["navigate", 1]);
  for (const i of [0, 2, 1]) apply(s, ["place", i]);
  assert.deepEqual(estimate(s), { delta: [5, 4, 0, 1], active: [0] });
  apply(s, ["clear"]);
  for (const i of [1, 0, 2]) apply(s, ["place", i]);
  assert.deepEqual(estimate(s), { delta: [3, 4, 0, 1], active: [] });
});
