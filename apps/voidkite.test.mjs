import assert from "node:assert/strict";
import { test } from "node:test";
import { hold, prove, steer } from "./chase-kit/prove.mjs";
import * as game from "./voidkite/game.js";

prove(game, (s) => {
  const objs = s.pool.filter((o) => o.type !== "gem");
  const b = objs.find((o) => o.y < 311) || objs[0];
  return (
    " " + (b ? steer(s, b.x, 0.133, 42) : "") + (s.pool.filter((o) => o.type === "gem").length >= 2 ? "e" : "")
  );
});
test("破岩产生两块青晶，引力牵动青晶也会加速爆雷", () => {
  const { create, step } = game;
  const s = create();
  hold(step, s, " ", 18, [0.5, 0.43]);
  assert.equal(s.pool.filter((o) => o.type === "gem").length, 2);
  const normal = structuredClone(s);
  hold(step, s, "e", 14);
  hold(step, normal, "", 14);
  const mine = (q) => q.pool.find((o) => o.type === "mine").z;
  assert.ok(mine(s) > mine(normal));
  assert.ok(s.collected > normal.collected);
});
