import { test } from "node:test";
import assert from "node:assert/strict";
import { start, tick, enter, count, can, parry, sonar, names } from "./echo/game.js";
test("all decks can be purged by timed counter and two locks", () => {
  names.forEach((_, i) => {
    const s = start(i);
    for (let j = 1; j < 12; j++) {
      if (s.traps.includes(j) && j < 5) s.marked = true;
      assert(enter(s, j));
      if (s.state === "attack") {
        tick(s, (2.05 - i * 0.095) * 0.77);
        assert(parry(s));
      }
    }
    assert.equal(s.state, "won");
  });
});
test("limited visibility, remote sonar, pressure loss and fresh oxygen", () => {
  const s = start();
  assert.equal(count(s, 0), 1);
  assert(!can(s, 10));
  assert(!enter(s, 11));
  assert(sonar(s));
  assert.deepEqual(s.signal, [1]);
  enter(s, 1);
  tick(s, 4);
  assert.equal(s.hp, 2);
  tick(s, 100);
  assert.equal(s.state, "lost");
  assert.equal(start().delay, 65);
});
test("three wrong locks destroy the hull", () => {
  let s = start();
  for (let k of [4, 5, 9]) {
    s.marked = true;
    assert(enter(s, k));
  }
  assert.equal(s.state, "lost");
});
