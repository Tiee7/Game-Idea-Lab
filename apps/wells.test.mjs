import { test } from "node:test";
import assert from "node:assert/strict";
import {
  create,
  charts,
  tides,
  tick,
  frontier,
  legal,
  cost,
  build,
  choose,
  direct,
} from "./wells/game.js";

// Witness routes use the same flight, arrival, payment and expansion as play.
// Relics are explored separately because different tides offer different hands.
const routes = [
  ["1,0", "1,1", "1,-1", "1,-2", "-1,0", "-2,1"],
  ["0,-1", "1,-2", "1,-3", "1,0", "1,1", "2,1", "-1,1", "-2,2", "-3,2"],
  ["1,0", "2,-1", "3,-1", "2,-2", "2,-3", "1,1", "1,2", "-1,1", "-2,1", "-3,1"],
];
function fly(s, id) {
  assert.ok(direct(s, id));
  for (let j = 0; j < 150 && s.target; j++) tick(s);
  assert.equal(s.focus, id);
  assert.equal(s.target, null);
  assert.equal(s.cells[id].seen, true);
}
function solve(s, i = 0) {
  if (s.status === "won") return true;
  if (s.status === "lost") return false;
  if (s.status === "draft") {
    assert.equal(new Set(s.offers).size, 3);
    assert.equal(build(s), false);
    return s.offers.some((k) => {
      const t = structuredClone(s);
      assert.ok(choose(t, k));
      assert.equal(choose(t, k), false);
      return solve(t, i);
    });
  }
  if (i >= routes[s.chart].length) return false;
  fly(s, routes[s.chart][i]);
  return build(s) && solve(s, i + 1);
}
test("Wells • each chart and tide admits a victory before and after relic unlock", () => {
  for (let c = 0; c < charts.length; c++)
    for (const seed of tides)
      for (const unlocked of [false, true])
        assert.ok(solve(create(c, seed, unlocked)), JSON.stringify({ c, seed, unlocked }));
});
test("Wells • scouting is free, building expands the boundary and changes shift", () => {
  const s = create();
  assert.equal(s.cells["1,0"].seen, false);
  assert.equal(frontier(s, "1,1"), false);
  fly(s, "1,1");
  assert.equal(build(s), false);
  fly(s, "1,0");
  assert.deepEqual([s.energy, s.steps, s.turn], [5, 7, 0]);
  assert.equal(cost(s, "1,-1"), 2);
  assert.ok(build(s));
  assert.deepEqual([s.energy, s.steps, s.turn], [4, 6, 1]);
  assert.equal(cost(s, "1,-1"), 1);
  assert.ok(frontier(s, "1,1"));
  assert.equal(build(s), false);
  fly(s, "1,1");
  build(s);
  assert.equal(s.status, "draft");
  assert.equal(s.energy, 5);
  assert.equal(choose(s, "lens"), false);
  assert.equal(s.status, "draft");
});
test("Wells • no affordable frontier loses even with steps remaining", () => {
  const s = create();
  fly(s, "1,0");
  s.energy = 1;
  // The well on this edge is free and permits a recovery even at zero.
  assert.ok(build(s));
  assert.equal(s.status, "play");
  assert.ok(legal(s, "1,1"));
  const t = create(1);
  fly(t, "0,-1");
  t.energy = cost(t, t.focus);
  assert.ok(build(t));
  assert.equal(t.status, "lost");
  assert.equal(direct(t, "0,0"), false);
  assert.equal(build(t), false);
  assert.ok(t.steps > 0);
});
test("Wells • last bridge wins before step exhaustion, movement is bounded", () => {
  const s = create();
  for (let i = 0; i < 800; i++) tick(s, 1, -1);
  assert.ok(Math.abs(s.ship.z) < 4);
  for (const id of routes[0]) {
    fly(s, id);
    if (id === routes[0].at(-1)) s.steps = 1;
    assert.ok(build(s));
    if (s.status === "draft") choose(s, s.offers[0]);
  }
  assert.equal(s.status, "won");
  assert.equal(s.steps, 0);
});
