import assert from "node:assert/strict";
import { test } from "node:test";
import { hold, prove, steer } from "./chase-kit/prove.mjs";
import * as game from "./driftbyte/game.js";

prove(game, (s) => {
  const r = s.pack.filter((k) => k.d > s.d).sort((a, b) => a.d - b.d)[0];
  return "e" + (r ? steer(s, r.x, 0.116, 42) : "") + (s.boost || s.ready > 0.85 ? " " : "");
});
test("打滑后不再贡献尾流，紧跟但不开火充能更多", () => {
  const { create, step } = game;
  const s = create(),
    pacifist = create();
  hold(step, s, "a ", 4);
  hold(step, pacifist, "a", 4);
  hold(step, s, " ", 60);
  hold(step, pacifist, "", 60);
  assert.equal(s.stuns, 1);
  assert.equal(pacifist.stuns, 0);
  assert.ok(s.ready < pacifist.ready);
});
