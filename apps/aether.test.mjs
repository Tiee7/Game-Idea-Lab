import { test } from "node:test";
import assert from "node:assert/strict";
import { begin, order, tick, summon, reinforce, upgrade } from "./aether/game.js";
test("forecast counters win all three campaigns", () => {
  for (let i = 0; i < 3; i++) {
    let s = begin(i);
    for (let k = 0; k < s.rounds; k++) {
      const o = order(s);
      upgrade(s);
      summon(s, (o.type + 1) % 3, o.lane);
      tick(s, s.tempo + 0.001);
    }
    tick(s, 16);
    assert.equal(s.phase, "won");
    assert(s.score >= 12);
  }
});
test("ignoring incoming army causes defeat; no invalid order", () => {
  const s = begin();
  assert(!summon(s, 3, -1));
  assert(summon(s, 1, 0));
  assert(!summon(s, 0, 1));
  tick(s, 80);
  assert.equal(s.phase, "lost");
  assert(!reinforce(s));
  assert.equal(begin().guards, 4);
});
test("supply is bounded and can expand the workshop", () => {
  const s = begin();
  for (let j = 0; j < 6; j++) assert(reinforce(s));
  assert(!reinforce(s));
  assert.equal(s.energy, 11);
  summon(s, 0, 0);
  s.stock = 2;
  assert(upgrade(s));
  assert.equal(s.level, 2);
  assert.equal(s.stock, 0);
});
