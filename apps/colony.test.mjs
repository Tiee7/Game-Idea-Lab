import test from "node:test";
import assert from "node:assert/strict";
import {
  begin,
  order,
  signal,
  load,
  engage,
  upgrade,
  chooseCrew,
  trace,
  restore,
  snapshot,
  shortage,
} from "./colony/game.js";

function hit(s, row, direction, distance = 1) {
  assert.ok(order(s, row, direction, distance));
  return engage(s, signal(s)[0] + 0.02);
}

test("Tidal Works • supply, steel, upgrading and shortage", () => {
  const s = begin();
  hit(s, 0, -1);
  hit(s, 0, 1);
  hit(s, 1, 1);
  assert.equal(load(s), 4);
  assert.equal(s.metal, 5);
  assert.equal(s.food, 5);
  assert.ok(shortage(s));
  assert.equal(chooseCrew(s, true), false);
  assert.ok(upgrade(s, 0));
  assert.equal(upgrade(s, 0), false);
  hit(s, 0, 1);
  assert.equal(s.food, 4);
  hit(s, 0, 1);
  assert.equal(s.food, 5);
});
test("Tidal Works • all three ports can be cleared with public controls", () => {
  const routes = [
    "L0 R0 R1 t2R0d L1d L1d t1R2d t0R2d",
    "L0 L2 t2L0d L0d t1R1d t0R1d R2d R2d",
    "L0 R1 t2R1d R1d t1SL2d L2d t0L2d L0d L0d L0d",
  ];
  routes.forEach((path, i) => {
    const s = begin(i);
    for (const cmd of path.split(" ")) {
      const [, tech, shield, d, r, stride] = cmd.match(/^(?:t(\d))?(S)?([LR])(\d)(d)?$/);
      if (tech) assert.ok(upgrade(s, +tech));
      if (shield) assert.ok(chooseCrew(s, true));
      hit(s, +r, d === "L" ? -1 : 1, stride ? 2 : 1);
      assert.ok(s.food <= 8 && s.metal <= 12);
    }
    assert.equal(load(s), 0);
    assert.equal(s.phase, "clear");
  });
});
test("Tidal Works • fault on an intermediate berth instantly interrupts travel", () => {
  const s = begin(2);
  s.tech = [2];
  const path = trace(s, 0, 1, 2);
  assert.equal(path.fault, true);
  assert.equal(path.stops.length, 2);
  hit(s, 0, 1, 2);
  assert.equal(s.phase, "lost");
  const rescued = begin(2);
  assert.ok(chooseCrew(rescued, true));
  hit(rescued, 0, 1);
  assert.equal(rescued.phase, "idle");
  assert.equal(rescued.metal, 0);
  assert.equal(rescued.food, 4);
});
test("Tidal Works • missed beats do not move freight or advance the crew calendar", () => {
  const s = begin(),
    before = structuredClone(s.slots);
  assert.ok(order(s, 0, -1));
  assert.equal(engage(s, 0).label, "偏早");
  assert.ok(order(s, 0, -1));
  assert.equal(engage(s, 1).label, "偏晚");
  assert.equal(s.food, 3);
  assert.equal(s.day, 1);
  assert.deepEqual(s.slots, before);
  order(s, 1, 1);
  const save = restore(snapshot(s));
  assert.equal(save.phase, "idle");
  assert.equal(s.phase, "signal");
  assert.equal(restore({ ...save, slots: [[0, 0], [], []] }), null);
});
