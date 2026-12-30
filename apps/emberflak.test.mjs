import assert from "node:assert/strict";
import { test } from "node:test";
import { testFlight, run } from "./sight-kit/test-flight.mjs";
import * as game from "./emberflak/game.js";

testFlight(game, (s) => {
  const b = s.bombs[0],
    p = s.planes.find((p) => p.x > 115 && p.x < 885);
  return [b || (p && { x: p.x + p.v * 0.23, y: p.y }), s.bombs.length > 2 ? " e" : " "];
});
test("破片网必须等到落点才开始拦截，每片网对同一架飞机只结算一次", () => {
  const s = game.create();
  const a = { fire: true, ax: 0.5, ay: 0.15 };
  run(game, s, 1, a);
  assert.equal(s.planes[0].hp, 2);
  run(game, s, 28);
  assert.equal(s.planes[0].hp, 1);
  run(game, s, 56);
  assert.ok(s.bombs.length);
  run(game, s, 1, { skill: true });
  assert.equal(s.bombs.length, 0);
  assert.equal(s.ready, 0);
});
