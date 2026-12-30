import test from "node:test";
import assert from "node:assert/strict";
import * as game from "./cryptvolt/game.js";
import { replay } from "./roam-kit/check-replay.mjs";

replay(game, "cryptvolt");
test("Lightning chains once per wraith. Each kill recharges the lure.", () => {
  const s = game.create();
  game.step(s, { skill: true, fire: true }, 1 / 60);
  assert.equal(s.lines.length, 2);
  assert.equal(s.specials.length, 1);
  assert.deepEqual(
    s.mobs.map((m) => m.hp),
    [4, 2, 2, 4, 4],
  );
  for (let j = 0; j < 99; j++) game.step(s, { fire: true }, 1 / 60);
  assert.equal(s.kills, 5);
  assert.ok(s.ready > 0.45);
});
