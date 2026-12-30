import { test } from "node:test";
import assert from "node:assert/strict";
import { start, mine, change, drive } from "./bastion/game.js";
const routes = [
  [
    [0, 0, 0],
    [3, 0, 0],
    [5, 1, 0],
    [7, 0, 0],
    [8, 2, 1],
  ],
  [[0, 2, 0], [1, 3, 0], [7, 2, 1], [8, 1, 0], [6]],
  [[0, 3, 0], [6, 2, 1], [8, 1, 0], [4, 1, 0], [2, 0, 0], [5]],
  [
    [0, 0, 0],
    [6, 1, 0],
    [1, 3, 0],
    [4, 2, 1],
    [9, 3, 0],
    [7, 0, 1],
  ],
  [
    [0, 1, 1],
    [1, 2, 1],
    [4, 3, 0],
    [2, 0, 0],
    [7, 3, 1],
    [8, 1, 1],
  ],
  [
    [0, 1, 0],
    [3, 2, 0],
    [1, 3, 0],
    [9, 2, 0],
    [10, 1, 1],
    [10, 3, 1],
    [5, 3, 0],
  ],
  [
    [0, 2, 0],
    [3, 3, 0],
    [6, 2, 0],
    [9, 3, 1],
    [7, 0, 0],
    [10, 1, 0],
    [8, 2, 1],
    [5, 1, 1],
  ],
  [
    [0, 3, 0],
    [3, 1, 0],
    [1, 3, 0],
    [4, 0, 0],
    [9, 2, 0],
    [10, 1, 1],
    [2, 1, 1],
    [5, 2, 1],
  ],
];
test("fleet defense across eight harbors", () => {
  assert.equal(routes.length, 8);
  routes.forEach((route, i) => {
    const s = start(i);
    for (const [ship, lane, power] of route) {
      assert(mine(s, ship));
      assert(!mine(s, ship));
      assert(change(s));
      if (lane !== undefined) assert(drive(s, lane, !!power));
    }
    assert.equal(s.state, "won");
  });
});
test("ignored first ship breaches port, no fire before handoff", () => {
  const s = start();
  assert(!mine(s, -1));
  assert(!change(s));
  mine(s, 4);
  assert(!drive(s, 1));
  change(s);
  drive(s, 1);
  assert.equal(s.state, "lost");
});
