import { test } from "node:test";
import assert from "node:assert/strict";
import { start, deploy, tick } from "./sector/game.js";
test("eight supply runs require different dispatches", () => {
  const routes = [
    "011022022101",
    "202101022110",
    "200211022110",
    "111200221200101022",
    "112020002112012021",
    "211020201102221001",
    "201012112002200121",
    "101021202021211002",
  ];
  routes.forEach((route, i) => {
    const s = start(i);
    for (const d of route) {
      assert(deploy(s, +d));
      tick(s, 0.4);
    }
    assert.equal(s.state, "won");
    assert.equal(s.hand.length, 0);
  });
  const hard = start(7);
  for (const d of routes[0]) deploy(hard, +d);
  assert(hard.spent < 12);
});
test("no duplicate squads, initial planning is untimed; unattended fronts fall", () => {
  const s = start();
  tick(s, 100);
  assert.equal(s.state, "plan");
  deploy(s, 0);
  s.pick = 0;
  s.hand[0] = { ...s.lanes[0].teams[0] };
  assert(!deploy(s, 0));
  tick(s, 40);
  assert.equal(s.state, "lost");
  assert(!deploy(s, 2));
});
