import { test } from "node:test";
import assert from "node:assert/strict";
import { create, drop, move, tick, transform, undo, useItem } from "./reef/game.js";
import { dives } from "./reef/dives.js";

// Each pair is [clockwise turns, left edge in small cells].
const routes = [
  [[1, 12], [0, 36], [0, 12], [0, 30]],
  [[0, 6], [1, 42], [0, 6], [1, 36], [0, 12], [1, 42], [0, 0], [0, 18], [1, 36], [3, 48]],
  [[1, 42], [0, 12], [1, 24], [0, 12], [0, 36], [1, 30], [0, 0], [0, 48], [3, 12], [1, 36], [0, 0]],
];

function play(s, [turns, x]) {
  assert.equal(s.over, false);
  for (let i = 0; i < turns; i++) assert.equal(transform(s), "rotated");
  const dx = x - s.x;
  for (let i = 0; i < Math.abs(dx); i++) assert.ok(move(s, Math.sign(dx), 0));
  assert.equal(s.x, x);
  drop(s);
}

for (const [i, dive] of dives.entries()) {
  test(`dives: ${dive.name} can rescue all three pearls without items`, () => {
    const s = create(() => 0, dive);
    assert.equal(new Set(s.pearls.map(p => p.y)).size, 3);
    for (const step of routes[i]) {
      assert.equal(s.active.kind, dive.queue[s.count]);
      for (const {x, y} of s.pearls) assert.ok(s.board[y][x]);
      play(s, step);
    }
    assert.ok(s.count <= dive.limit);
    assert.deepEqual([s.over, s.won, s.pearls.length], [true, true, 0]);
  });
}

test("dives: spawning and rotating never require a random draw", () => {
  const s = create(() => assert.fail("unexpected RNG draw"), dives[0]);
  for (const step of routes[0]) play(s, step);
  assert.ok(s.won);
});

test("dives: time alone cannot move or lock a piece", () => {
  const s = create(() => 0, dives[0]);
  tick(s, 60000);
  assert.deepEqual([s.y, s.count], [0, 0]);
  play(s, routes[0][0]);
  tick(s, 60000);
  assert.deepEqual([s.y, s.count, s.pearls.length], [0, 1, 2]);
});

test("dives: the placement limit ends a failed run, undo to the start allows a retry", () => {
  const dive = dives[0];
  const s = create(() => 0, dive);
  assert.equal(undo(s), false);
  for (let i = 0; i < dive.limit; i++) play(s, [0, i % 2 ? 36 : 0]);
  assert.deepEqual([s.over, s.won, s.count], [true, false, dive.limit]);
  drop(s);
  assert.equal(s.count, dive.limit);
  for (let i = dive.limit - 1; i >= 0; i--) {
    assert.ok(undo(s));
    assert.deepEqual([s.over, s.count, s.active.kind], [false, i, dive.queue[i]]);
  }
  assert.equal(undo(s), false);
  for (const step of routes[0]) play(s, step);
  assert.ok(s.won);
});

test("dives: undo restores rescued pearls, board, queue and energy spent on a swap", () => {
  const start = () => create(() => 0, dives[0]);
  const s = start();
  play(s, routes[0][0]);
  assert.equal(s.pearls.length, 2);
  assert.ok(useItem(s, "swap"));
  play(s, [0, 0]);
  assert.ok(undo(s));
  const expected = start();
  play(expected, routes[0][0]);
  for (const key of ["board", "pearls", "energy", "score", "next", "active", "used"]) {
    assert.deepEqual(s[key], expected[key], key);
  }
  assert.ok(undo(s));
  assert.deepEqual(s.pearls, start().pearls);
  assert.deepEqual([s.lines, s.score, s.count], [0, 0, 0]);
});

test("dives: rescuing the last pearl on the last placement still wins", () => {
  const s = create(() => 0, {...dives[0], limit: routes[0].length});
  for (const step of routes[0]) play(s, step);
  assert.deepEqual([s.count, s.over, s.won], [s.dive.limit, true, true]);
});

test("dives: dragging down a wrong channel on turn one can be undone", () => {
  const s = create(Math.random, dives[0]);
  assert.ok(move(s, 0, 1));
  assert.ok(undo(s));
  assert.deepEqual([s.x, s.y, s.count], [18, 0, 0]);
  assert.equal(useItem(s, 'freeze'), false);
});
