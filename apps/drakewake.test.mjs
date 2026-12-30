import assert from "node:assert/strict";
import { test } from "node:test";
import * as game from "./drakewake/game.js";
import { check, run } from "./salvo/armor-check.mjs";
check(game, "drakewake");
test("Interrupt a breath with aimed hits", () => {
  const s = game.create();
  run(game, s, 91);
  const [x, y] = s.head;
  run(game, s, 68, { aiming: true, ax: x / 1000, ay: y / 600, fire: true });
  assert.equal(s.combo, 4);
  run(game, s, 40);
  assert.equal(s.hp, s.maxHp);
});
