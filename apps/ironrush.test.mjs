import test from "node:test";
import assert from "node:assert/strict";
import * as game from "./ironrush/game.js";
import { replay } from "./roam-kit/check-replay.mjs";

replay(game, "ironrush");
test("Dash damages each guard once and stops at an uncleared defense line.", () => {
  const s = game.create();
  for (let j = 0; j < 20; j++) game.step(s, { y: -1 }, 1 / 60);
  for (let j = 0; j < 30; j++) game.step(s, { skill: true, y: -1 }, 1 / 60);
  assert.equal(s.mobs[0].hp, 7);
  assert.ok(s.p.z <= -12.7);
  assert.ok(s.ready < 1);
});
