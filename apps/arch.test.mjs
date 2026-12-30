import { test } from "node:test";
import assert from "node:assert/strict";
import { start, option, act } from "./arch/game.js";
test("all archipelagos can be cleared with armor intact", () => {
  const routes = [
    [2, 12, 10, 20],
    [14, 12, 2, 0, 10],
    [10, 12, 2, 4, 14, 12],
    [22, 12, 2, 0, 10, 15, 17],
    [10, 20, 22, 12, 14, 9, 7, 5],
    [4, 14, 24, 22, 20, 10, 11, 13, 3],
    [12, 14, 4, 2, 0, 10, 20, 21, 23, 13],
    [2, 0, 10, 20, 22, 24, 14, 4, 3, 13, 11],
  ];
  routes.forEach((r, i) => {
    const s = start(i);
    for (const k of r) {
      if (!option(s, k)) s.mode = "tow";
      assert(act(s, k));
    }
    assert.equal(s.state, "won");
    assert.equal(s.hp, 2);
  });
});
test("scanning is bounded; invalid commands, towing to exhaustion and retry", () => {
  let s = start();
  assert(!act(s, 1));
  s.mode = "scan";
  assert(act(s, 1));
  assert(s.seen.includes(6));
  assert(!option(s, 1, "scan"));
  while (s.rounds) {
    s.mode = "tow";
    assert(act(s, s.pos === 0 ? 5 : 0));
  }
  assert.equal(s.state, "lost");
  assert.equal(start().seen.length, 0);
});
