import assert from "node:assert/strict";
import { test } from "node:test";
import { hold, prove, steer } from "./chase-kit/prove.mjs";
import * as game from "./cirruswing/game.js";

prove(game, (s) => {
  const b = s.jets[0];
  const x = b.x,
    y = b.y + 180 - s.y;
  return " e" + steer(s, x, 0.085, 26) + (Math.abs(y) < 23 ? "" : y > 0 ? "s" : "w");
});
test("锁定前不能发射导弹，持续跟踪后导弹发射清空锁定条", () => {
  const { create, step } = game;
  const s = create();
  hold(step, s, "e");
  assert.equal(s.jets[0].hp, 25);
  assert.ok(s.ready > 0 && s.ready < 1);
  hold(step, s, "e", 45);
  assert.equal(s.jets[0].hp, 13);
  assert.ok(s.ready < 0.25);
});
