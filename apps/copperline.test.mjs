import assert from "node:assert/strict";
import { test } from "node:test";
import { hold, prove, steer } from "./chase-kit/prove.mjs";
import * as game from "./copperline/game.js";

prove(game, (s) => {
  const b = s.cars[0];
  if (!b) return "";
  const x = 500 + 322 * (b.lane - 1);
  return (
    " " +
    steer(s, x, 0, 128) +
    (s.lane === b.lane && s.cars.filter((k) => k.lane === b.lane).length >= 2 ? "e" : "")
  );
});
test("贯轨在同一股轨道穿透多辆，其他轨道不受影响", () => {
  const { create, step } = game;
  const s = create();
  hold(step, s, "", 86);
  const count = s.cars.length;
  assert.equal(s.cars.filter((b) => b.lane === 1).length, 2);
  hold(step, s, "e");
  assert.equal(s.kills, 2);
  assert.equal(s.cars.length, count - 2);
  assert.equal(s.ready, 0);
  hold(step, s, "", 1, [0.18, 0.56]);
  assert.equal(s.lane, 0);
});
