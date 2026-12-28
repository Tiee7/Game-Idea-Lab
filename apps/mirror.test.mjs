import test from "node:test";
import assert from "node:assert/strict";
import {
  approach,
  affected,
  path,
  watch,
  aim,
  focus,
  advance,
  signal,
  range,
  span,
  fire,
  restore,
  options,
} from "./mirror/game.js";
const routes = [
  [[0, 12]],
  [
    [0, 18],
    [1, 6],
  ],
  [
    [1, 18],
    [0, 6],
  ],
  [
    [0, 2],
    [0, 18],
    [1, 11],
  ],
  [
    [1, 24],
    [0, 7],
    [1, 23],
  ],
  [
    [1, 9],
    [1, 18],
    [0, 16],
  ],
  [
    [1, 9],
    [0, 0],
    [1, 4],
    [1, 8],
  ],
  [
    [1, 1],
    [0, 8],
    [0, 9],
    [0, 2],
  ],
];
test("Eight paths can be opened with exactly one missed shot per chapter", () => {
  const log = [];
  for (const [index, route] of routes.entries()) {
    const s = restore(log);
    assert.equal(path(s.mask).links.length, 0);
    assert.equal(s.index, index);
    log.push([...route[0], "early"]);
    for (const move of route) {
      log.push([...move, "hit"]);
      const t = restore(log);
      assert.equal(t.grade, "hit");
      assert.equal(options(t).includes(move[1]), false);
    }
    const done = restore(log);
    assert.equal(done.phase, index === 7 ? "won" : "clear");
    assert.equal(done.shots, 0);
    assert.ok(path(done.mask).links.length >= 5);
    if (index < 7) log.push("next");
  }
});
test("Focus is deliberate, early or expired shots cost a round", () => {
  const s = approach(0);
  assert.ok(aim(s, 12));
  advance(s, 10);
  assert.equal(s.time, 0);
  focus(s);
  assert.equal(signal(s), "early");
  fire(s);
  aim(s, 12);
  focus(s);
  advance(s, span(s) + 1);
  assert.equal(s.grade, "late");
  assert.equal(s.phase, "lost");
});
test("Observers have different knowledge and neither can hit a seal", () => {
  const s = approach(2);
  assert.equal(aim(s, 18), false);
  watch(s, 1);
  assert.ok(aim(s, 18));
  for (const i of options(s)) {
    const p = affected(i, s.owner[i]);
    assert.equal(p.length, new Set(p).size);
    assert.ok(!s.seals.some((j) => p.includes(j)));
  }
  focus(s);
  advance(s, span(s) * (range(s)[0] + 0.03));
  assert.equal(signal(s), "hit");
  assert.equal(watch(s, 0), false);
  assert.throws(() => restore(["next"]));
});
