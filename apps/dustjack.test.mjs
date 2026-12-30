import assert from "node:assert/strict";
import { test } from "node:test";
import { hold, prove, steer } from "./chase-kit/prove.mjs";
import * as game from "./dustjack/game.js";

prove(game, (s) => {
  const x = 500 + (s.target.x - 500) / 0.67;
  const close = s.mines.find((m) => m.t > 0.5 && Math.abs(m.x - s.x) < 155);
  return " e" + steer(s, close ? close.x + (close.x > 500 ? -258 : 258) : x);
});
test("比较同一次射击，喷氮增加伤害也加速飞雷", () => {
  const { create, step } = game;
  const s = create(),
    normal = create();
  hold(step, s, " e", 1);
  hold(step, normal, " ", 1);
  assert.equal(105 - s.target.hp, (105 - normal.target.hp) * 2);
  hold(step, s, "", 98);
  hold(step, normal, "", 98);
  assert.ok(s.mines[0].t > normal.mines[0].t);
});
