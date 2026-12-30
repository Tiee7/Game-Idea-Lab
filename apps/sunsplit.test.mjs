import assert from "node:assert/strict";
import { test } from "node:test";
import * as game from "./sunsplit/game.js";
import { check, run } from "./salvo/armor-check.mjs";
check(game, "sunsplit");
test("A taut rope trips a walking cannon", () => {
  const s = game.create();
  run(game, s, 54, { x: -1, skill: true });
  assert.ok(s.down > 0);
  assert.equal(s.mark, 0);
});
