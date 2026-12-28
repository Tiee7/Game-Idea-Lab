import test from "node:test";
import assert from "node:assert/strict";
import { start, command, plan, remaining, flock, levels, threat } from "./orchard/game.js";

test("A legal harvest before frost on every map", () => {
  const paths = [
    [1, 0, 2, 4, 12, 20],
    [2, 1, 0, 6, 12, 3, 4],
    [3, 5, 14, 0, 10, 12, 4],
    [10, 14, 9, 17, 2, 23, 16, 11, 0],
    [22, 14, [2, 2, 0], 3, 5, 24, 4, 20, 13, 0],
  ];
  for (const [i, path] of paths.entries()) {
    const s = start(i);
    for (const step of path) assert.ok(command(s, ...(Array.isArray(step) ? step : [0, step])));
    assert.equal(s.phase, "won");
    assert.equal(remaining(s), 0);
    assert.equal(s.day, levels[i].days);
    assert.equal(command(s, 1, 0), false);
  }
});
test("Fog, diagonal isolation and one replant", () => {
  const s = start(1);
  assert.equal(plan(s, 0, 0), null);
  assert.ok(command(s, 1, 6));
  assert.ok(s.tiles[0].seen);
  assert.deepEqual(
    flock(s, 6).sort((a, b) => a - b),
    [6, 10, 11, 15],
  );
  assert.ok(command(s, 2, 6, 0));
  assert.equal(command(s, 2, 7, 2), false);
  assert.deepEqual(s.stolen, []);
  const t = start();
  t.tiles[1].crop = 1;
  t.tiles[5].crop = 1;
  t.tiles[0].seen = true;
  assert.deepEqual(flock(t, 0), [0]);
});
test("The raven can win and time can run out", () => {
  const s = start(4);
  while (s.phase === "play") {
    const i = s.tiles.findIndex((_, i) => plan(s, 0, i)?.loss === threat(s) && threat(s) >= 0);
    assert.ok(command(s, 0, i));
  }
  assert.equal(s.phase, "raided");
  const t = start();
  for (const i of [0, 4, 20, 24]) assert.ok(command(t, 1, i));
  assert.ok(command(t, 0, 0) && command(t, 0, 4));
  assert.equal(t.phase, "expired");
});
