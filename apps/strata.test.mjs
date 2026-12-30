import { test } from "node:test";
import assert from "node:assert/strict";
import {
  sectors,
  begin,
  launch,
  stop,
  guide,
  active,
  step,
  gate,
  aligned,
  parry,
  covered,
  restore,
  checkpoint,
} from "./strata/game.js";
test("strata: every chapter is winnable with both reserves spent and the final pulse available", () => {
  for (let i = 0; i < sectors.length; i++) {
    const s = begin(i);
    launch(s);
    step(s, {}, sectors[i].period * 2);
    assert.equal(s.status, "flight");
    for (let j = 0; j < sectors[i].points.length; j++) {
      guide(s, ...active(s));
      step(s, {}, s.remaining - 0.17);
      assert(aligned(s));
      assert(gate(s));
      assert(parry(s));
    }
    assert.equal(s.status, "won");
    assert.equal(s.reserve, 0);
    assert.equal(s.perfect, sectors[i].points.length);
  }
});
test("strata: early input cools down, lateral misses can be corrected, late targets return", () => {
  const s = begin();
  launch(s);
  assert(!parry(s));
  assert.equal(s.feedback, "early");
  guide(s, 2, 1);
  step(s, {}, s.remaining - 0.94);
  assert(!parry(s));
  assert.equal(s.feedback, "outside");
  step(s, {}, s.remaining);
  assert.equal(s.feedback, "late");
  for (let i = 1; i <= 2; i++) {
    guide(s, ...active(s));
    step(s, {}, s.remaining - 0.51);
    assert(parry(s));
  }
  assert.equal(s.node, 0);
  assert.equal(covered(s), 2);
});
test("strata: the third miss makes full coverage impossible, independent of render rate", () => {
  for (const delta of [1 / 60, 0.041, 12]) {
    const s = begin(1);
    launch(s);
    while (s.status === "flight") step(s, {}, delta);
    assert.equal(s.status, "lost");
    assert.equal(s.reserve, 3);
  }
});
test("strata: paused snapshots are inert, invalid saves cannot unlock a chapter", () => {
  const s = begin(2);
  launch(s);
  step(s, { dx: 1, dy: 1, dash: true }, 1.2);
  stop(s);
  const saved = checkpoint(s);
  step(s, {}, 12);
  assert.deepEqual(saved, s);
  assert.deepEqual(restore(saved, 2), s);
  assert.equal(restore(saved, 1), null);
  assert.equal(restore({ ...saved, node: 8 }, 2), null);
  assert.equal(restore({ ...saved, remaining: 0 }, 2), null);
});
