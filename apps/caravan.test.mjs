import { test } from "node:test";
import assert from "node:assert/strict";
import { roads, route, create, move, undo, restore, fires, capacity } from "./caravan/game.js";
test("caravan: deliver three distinct supplies on every road", () => {
  const paths = [
    "0010111222",
    "00010122221",
    "010100210212112",
    "0100100102102212221",
    "100210012010120210210210112",
  ];
  roads.forEach((r, i) => {
    const s = create(i);
    assert.equal(capacity(s), i + 1);
    for (const n of paths[i]) assert(move(s, Number(n)));
    assert.equal(s.status, "won");
    assert(s.team.every((n) => n === -1));
    assert.deepEqual(restore(i, s.history), s);
    assert(!move(s, 0));
  });
});
test("caravan: jump removes one raider, fire and undo preserve history", () => {
  const s = create();
  assert(route(s, 0).jump);
  move(s, 0);
  assert.deepEqual(s.raiders, [7, 13]);
  assert.equal(s.team[0], 2);
  undo(s);
  assert.deepEqual(s, create());
  assert.deepEqual(fires(s), [6]);
  move(s, 1);
  assert.equal(s.status, "lost");
  assert(route(s, 1).danger);
  undo(s);
  move(s, 3);
  move(s, 1);
  assert.equal(s.team[1], 6);
});
test("caravan: no ally capture, invalid saves and sandstorm deadline", () => {
  const s = create();
  s.team[1] = 2;
  assert(!move(s, 0));
  assert(!move(s, -1));
  assert(!restore(3, ["1"]));
  assert(!restore(0, [1, 2]));
  for (let i = 0; i < 12; i++) move(s, 3);
  assert.equal(s.status, "lost");
});
