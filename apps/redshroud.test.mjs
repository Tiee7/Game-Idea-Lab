import assert from "node:assert/strict";
import { test } from "node:test";
import * as game from "./redshroud/game.js";
import { check, run } from "./salvo/armor-check.mjs";
check(game, "redshroud");
test("A parried slash cannot hit again when stun ends", () => {
  const s = game.create();
  run(game, s, 115);
  run(game, s, 1, { skill: true });
  run(game, s, 25);
  assert.ok(s.stun > 0);
  run(game, s, 130);
  assert.equal(s.hp, s.maxHp);
});
