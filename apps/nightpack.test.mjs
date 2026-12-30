import assert from "node:assert/strict";
import { test } from "node:test";
import * as game from "./nightpack/game.js";
import { check, run } from "./salvo/armor-check.mjs";
check(game, "nightpack");
test("Two charges spent require reloading, decoy stays behind", () => {
  const s = game.create();
  run(game, s, 23, { fire: true });
  assert.ok(s.ammo === 0 && s.reload > 0);
  const old = s.x;
  run(game, s, 1, { skill: true });
  run(game, s, 86, { x: 1 });
  assert.equal(s.ammo, 2);
  assert.ok(s.lure > 0 && s.lx === old && s.x !== old);
});
