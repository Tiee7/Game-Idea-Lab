import assert from "node:assert/strict";
import { test } from "node:test";
import { hold, prove, steer } from "./chase-kit/prove.mjs";
import * as game from "./marshbell/game.js";

prove(game, (s) => {
  return " " + steer(s, s.zone, 0.073, 48) + (s.missiles.some((m) => m.p > 0.7) ? "e" : "");
});
test("移动打断吊索回退进度，投放诱饵清除飞行中的追踪弹", () => {
  const { create, step } = game;
  const s = create();
  hold(step, s, "", 60);
  assert.ok(s.missiles.length);
  const start = s.lift;
  hold(step, s, "ed", 39);
  assert.equal(s.missiles.length, 0);
  assert.ok(s.lift < start);
});
