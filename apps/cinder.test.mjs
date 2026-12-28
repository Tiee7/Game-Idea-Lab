import { test } from "node:test";
import assert from "node:assert/strict";
import { begin, act, legal, groups, swap, tick, assist } from "./cinder/game.js";
test("three routes have playable cascades and can escape", () => {
  for (let i = 0; i < 3; i++) {
    let s = begin(i);
    for (let step = 0; step < s.target && s.phase !== "won"; step++) {
      assert.equal(groups(s.a).length, 0);
      const next = legal(s.a)[0];
      assert(act(s, ...next));
      assert(s.level <= 3);
      assert.equal(s.runes.length, new Set(s.runes).size);
    }
    assert.equal(s.phase, "won");
    assert(!assist(s));
  }
});
test("illegal swaps, consumed attempts and pause before first match", () => {
  const s = begin();
  tick(s, 500);
  assert.equal(s.phase, "plan");
  assert(!act(s, 1, 1));
  assert.equal(s.tries, 6);
  while (s.phase === "plan") act(s, 1, 13);
  assert.equal(s.phase, "lost");
  assert(!act(s, 7, 8));
  assert.equal(begin().tries, 6);
});
test("leap burns the intervening coin, assistance cannot finish alone", () => {
  const s = begin(1);
  assert(swap(s.a, 14, 16).hit.includes(15));
  while (assist(s)) {}
  assert.equal(s.fuel, s.target - 1);
  assert.equal(s.phase, "plan");
  const t = begin();
  act(t, 7, 8);
  tick(t, 80);
  assert.equal(t.phase, "lost");
});
