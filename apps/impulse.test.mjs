import { test } from "node:test";
import assert from "node:assert/strict";
import { stages, start, play, step, strike, push, shield, sum } from "./impulse/game.js";
test("every workshop can restart all generators without changing lanes", () => {
  for (const i of stages.keys()) {
    const s = start(i);
    for (let j = 0; j < s.max && s.phase === "plan"; j++) {
      assert.equal(new Set(s.notes.map((n) => n.lane)).size, 4);
      play(s);
      for (const n of s.notes) {
        step(s, n.at - s.time);
        strike(s, n.lane);
      }
      step(s, 2 * s.period);
    }
    assert.equal(s.phase, "won");
    assert.equal(sum(s), 16);
  }
});
test("invalid and preemptive strikes, miss, overload, reset", () => {
  const s = start();
  play(s);
  strike(s, 0);
  assert.equal(s.index, 0);
  step(s, s.notes[0].at);
  strike(s, 4);
  assert.equal(s.index, 0);
  strike(s, 1);
  assert.equal(s.hp, 3);
  step(s, 7 * s.period);
  assert.equal(s.phase, "lost");
  assert.equal(start().hp, 4);
});
test("push during break, shield blocks an entire heavy strike", () => {
  const s = start();
  s.stacks = [1, 1, 0, 2];
  push(s, -1);
  assert.deepEqual(s.stacks, [1, 0, 2, 1]);
  s.cool = 2;
  shield(s);
  play(s);
  assert.equal(s.cool, 0);
  push(s, 1);
  assert.deepEqual(s.stacks, [1, 0, 2, 1]);
  for (const n of s.notes) {
    step(s, n.at - s.time);
    strike(s, n.strong ? 0 : n.lane);
  }
  assert.equal(s.hp, 4);
  assert.equal(s.shield, false);
});
