import assert from "node:assert/strict";
import { test } from "node:test";
import { hold, prove, steer } from "./chase-kit/prove.mjs";
import * as game from "./reefskiff/game.js";

prove(game, (s) => {
  const b = s.boats[0];
  return (
    " " +
    steer(s, b.x, 0.14, 22) +
    (s.torp.some((m) => !m.reverse && m.p > 0.54 && Math.abs(s.x - m.x) < 127) ? "e" : "")
  );
});
test("脉冲反送近雷，远雷暂时不受影响。手动瞄准能攻击边舰", () => {
  const { create, step } = game;
  const s = create();
  hold(step, s, " ", 1, [0.21, 0.37]);
  assert.equal(s.boats[0].hp, 53);
  hold(step, s, "", 98);
  hold(step, s, "e", 7);
  assert.equal(s.returns, 1);
  assert.ok(s.torp.some((m) => m.reverse));
  assert.ok(s.torp.some((m) => !m.reverse));
});
