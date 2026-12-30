import assert from "node:assert/strict";
import { test } from "node:test";
import { testFlight, run } from "./sight-kit/test-flight.mjs";
import * as game from "./ridgeline/game.js";

testFlight(game, (s) => {
  return [s.pack[0], s.pack.some((p) => p.dx !== undefined) ? " e" : " "];
});
test("换位避开已锁定的狙击，烟幕打断全队倒计时", () => {
  const s = run(game, game.create(), 100);
  assert.equal(s.pack[0].dx, 0);
  const still = run(game, structuredClone(s), 36);
  run(game, s, 36, { x: 1 });
  assert.ok(still.hp < s.hp);
  run(game, s, 12, { skill: true });
  assert.ok(s.pack.every((p) => p.t === 0));
});
