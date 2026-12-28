import { test } from "node:test";
import assert from "node:assert/strict";
import {
  begin,
  rotate,
  color,
  cast,
  shoot,
  pause,
  advance,
  range,
  wrap,
  tint,
  matched,
  patterns,
  windowSize,
  turns,
} from "./helios/game.js";

function resolve(s, shooting = true) {
  cast(s);
  advance(s, s.left - windowSize(s) * 0.9);
  if (shooting) assert(shoot(s));
  advance(s, 3);
  advance(s, 1);
}
test("helios: start, aim freely, wrap at seam, and only charge ink on commit", () => {
  const s = begin();
  advance(s, 240);
  assert.deepEqual(s, begin());
  assert(rotate(s, -1));
  assert.equal(s.sector, 11);
  assert(!rotate(s, -1));
  assert(color(s));
  assert.equal(s.ink, 2);
  assert(matched(s));
  assert(color(s));
  assert(color(s));
  cast(s);
  assert.equal(s.ink, 1);
  assert(!rotate(s, -1));
  assert(!color(s));
});
test("helios: early and late pulses, paused state and opposite color collision", () => {
  const s = begin();
  cast(s);
  assert(!shoot(s));
  assert.equal(s.feedback, "early");
  pause(s);
  const copy = { ...s };
  advance(s, 10);
  assert.deepEqual(s, copy);
  pause(s);
  advance(s, 12);
  advance(s, 1);
  assert.equal(s.health, 6);
  assert.equal(s.feedback, "miss");
  assert.equal(tint(s), 1);
  resolve(s);
  assert.equal(s.status, "lost");
  assert.equal(s.feedback, "broken");
});
test("helios: both colors always reachable, two returns expand the circle, full win and timeout paths", () => {
  for (const row of patterns)
    for (let i = 0; i < 12; i++) {
      assert.equal(new Set([-1, 0, 1].map((j) => row[wrap(i + j)])).size, 2);
    }
  for (const success of [true, false]) {
    const s = begin();
    for (let j = 0; j < turns && s.status === "plan"; j++) {
      if (j === 0) rotate(s, 1);
      if (!matched(s)) {
        rotate(s, 1);
        if (!matched(s)) {
          rotate(s, -1);
          rotate(s, -1);
        }
      }
      assert(matched(s));
      resolve(s, success);
      if (j === 0 && success) assert.equal(s.health, 4);
      if (j === 1 && success) assert.equal(range(s), 2);
    }
    assert.equal(s.status, success ? "won" : "lost");
  }
});
