import test from "node:test";
import assert from "node:assert/strict";
import * as game from "./brinevault/game.js";
import { replay } from "./roam-kit/check-replay.mjs";

replay(game, "brinevault");
test("Cargo pickup through attraction slows the return walk.", () => {
  const s = game.create();
  for (let j = 0; j < 45; j++) game.step(s, { fire: true }, 1 / 60);
  assert.equal(s.specials[1].kind, "box");
  for (let j = 0; j < 40; j++) game.step(s, { skill: true }, 1 / 60);
  assert.equal(s.cargo, 1);
  const before = s.p.z;
  game.step(s, { y: -1 }, 1 / 60);
  assert.ok(s.p.z - before < 5 / 60);
});
