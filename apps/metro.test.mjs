import test from "node:test";
import assert from "node:assert/strict";
import { begin, place, open, undo, start, deflect, tick, windowSize, ready, waves } from "./metro/game.js";

function prepared() {
  const s = begin();
  assert.ok(place(s, 3, 0));
  assert.ok(place(s, 3, 1));
  assert.ok(start(s));
  return s;
}
test("Skyline Watch • mixed development unlocks adjacent islands and undo restores the boundary", () => {
  const s = begin();
  assert.ok(!open(s, 2));
  assert.ok(!place(s, 2, 1));
  assert.ok(place(s, 3, 0));
  assert.ok(!place(s, 3, 0));
  assert.ok(!start(s));
  assert.ok(place(s, 3, 2));
  assert.ok(open(s, 2));
  assert.equal(windowSize(s), 0.275);
  assert.ok(undo(s));
  assert.ok(!open(s, 2));
  tick(s, 100);
  assert.equal(s.wave, 0);
});
test("Skyline Watch • early, perfect and late each resolve one light core", () => {
  const s = prepared();
  tick(s, 0.71);
  assert.ok(deflect(s, 0));
  assert.equal(s.hull, 2);
  tick(s, 3.14 - s.elapsed);
  assert.ok(ready(s, 1));
  assert.ok(deflect(s, 1));
  assert.equal(s.perfect, 1);
  assert.equal(s.streak, 1);
  tick(s, 2.3);
  assert.equal(s.hull, 1);
  assert.equal(s.streak, 0);
  tick(s, 0.5);
  assert.equal(s.phase, "build");
  assert.equal(s.population, 90);
});
test("Skyline Watch • exact parries settle all six waves and reach every district", () => {
  const s = begin();
  for (const i of [3, 2, 1, 0, 5, 4]) {
    assert.ok(place(s, i, 0));
    assert.ok(place(s, i, 1));
    assert.ok(start(s));
    for (const e of s.events) {
      tick(s, e.time - s.elapsed);
      assert.ok(ready(s, e.lane));
      assert.ok(deflect(s, e.lane));
    }
    tick(s, 0.51);
  }
  assert.equal(s.phase, "won");
  assert.equal(s.population, 90 * 21);
  assert.equal(s.perfect, waves.flat().length);
  assert.ok(s.score > 10000);
});
test("Skyline Watch • three misses end a run without erasing the settlement", () => {
  const s = prepared();
  tick(s, 10);
  assert.equal(s.phase, "lost");
  assert.equal(s.hull, 0);
  assert.deepEqual(s.city[3], [0, 1]);
});
