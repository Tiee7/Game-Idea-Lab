import test from "node:test";
import assert from "node:assert/strict";
import * as game from "./starfrost/game.js";
import { replay } from "./roam-kit/check-replay.mjs";

replay(game, "starfrost");
test("Shatter spends no charge until frost has been applied.", () => {
  const s = game.create();
  game.step(s, { skill: true }, 1 / 60);
  assert.equal(s.ready, 1);
  game.step(s, { fire: true, skill: true }, 1 / 60);
  assert.equal(s.ready, 0);
  assert.equal(s.kills, 1);
  assert.equal(s.reactor, 5);
});
