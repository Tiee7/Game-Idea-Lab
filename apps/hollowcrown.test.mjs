import test from "node:test";
import assert from "node:assert/strict";
import * as game from "./hollowcrown/game.js";
import { replay } from "./roam-kit/check-replay.mjs";

replay(game, "hollowcrown");
test("Cloak breaks locks but an ambush reveals the shooter.", () => {
  const s = game.create();
  for (let j = 0; j < 60; j++) game.step(s, { skill: true }, 1 / 60);
  assert.ok(s.hidden > 0 && s.ring < 13);
  assert.ok(s.mobs.every((m) => m.enemy !== s.p));
  game.step(s, { fire: true }, 1 / 60);
  assert.equal(s.hidden, 0);
  assert.equal(s.shots, 1);
});
