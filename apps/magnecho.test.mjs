import assert from "node:assert/strict";
import { test } from "node:test";
import * as game from "./magnecho/game.js";
import { check, run } from "./salvo/armor-check.mjs";
check(game, "magnecho");
test("Magnetic guard intercepts instead of firing", () => {
  const s = game.create();
  run(game, s, 67);
  run(game, s, 43, { fire: true, skill: true });
  assert.ok(s.ammo > 0 && s.charge < 1);
  assert.equal(s.hp, s.maxHp);
  assert.equal(s.guns[0].hp, 45);
  run(game, s, 1, { aiming: true, ax: 0.19, ay: 0.375, fire: true });
  assert.equal(s.guns[0].hp, 29);
});
