import assert from "node:assert/strict";
import { test } from "node:test";
import { hold, prove, steer } from "./chase-kit/prove.mjs";
import * as game from "./frostfang/game.js";

prove(game, (s) => {
  return (
    " " +
    (s.enemy ? steer(s, s.enemy.x, 0.125, 52) : "") +
    (s.enemy && Math.abs(s.x - s.enemy.x) < 103 ? "e" : "")
  );
});
test("地面射击破冰，腾跃射击打击上方巡逻机", () => {
  const { create, step } = game;
  const s = create(),
    road = create();
  hold(step, s, " e", 28);
  hold(step, road, " ", 36);
  assert.equal(s.kills, 1);
  assert.equal(road.kills, 0);
  assert.equal(s.walls.length, 2);
  assert.equal(road.walls.length, 1);
});
