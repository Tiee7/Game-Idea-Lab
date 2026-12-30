import test from "node:test";
import assert from "node:assert/strict";
import * as game from "./sawgarden/game.js";
import { replay } from "./roam-kit/check-replay.mjs";

replay(game, "sawgarden");
test("A returning blade deals twice the outward cut. Recall charges once.", () => {
  const s = game.create();
  game.step(s, { fire: true }, 1 / 60);
  for (let j = 0; j < 34; j++) game.step(s, {}, 1 / 60);
  assert.equal(s.mobs[0].hp, 9);
  for (let j = 0; j < 34; j++) game.step(s, { skill: true }, 1 / 60);
  assert.equal(s.mobs[0].hp, 5);
  assert.equal(s.blades.length, 0);
  assert.ok(s.ready > 0 && s.ready < 1);
});
