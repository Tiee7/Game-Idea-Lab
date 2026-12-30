import test from "node:test";
import assert from "node:assert/strict";
import * as game from "./bastion-red/game.js";
import { replay } from "./roam-kit/check-replay.mjs";

replay(game, "bastion-red");
test("Core is protected while side guns stand. Venting unjams rotary fire.", () => {
  const s = game.create();
  for (let j = 0; j < 123; j++) game.step(s, { fire: true }, 1 / 60);
  assert.equal(s.mobs[0].hp, 44);
  assert.ok(s.jam > 0);
  game.step(s, { skill: true }, 1 / 60);
  assert.equal(s.heat + s.ready + s.jam, 0);
});
