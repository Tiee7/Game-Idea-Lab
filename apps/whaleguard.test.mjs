import assert from "node:assert/strict";
import { test } from "node:test";
import * as game from "./whaleguard/game.js";
import { check, run } from "./salvo/armor-check.mjs";
check(game, "whaleguard");
test("Cutting a boarding line frees speed", () => {
  const s = game.create();
  run(game, s, 180, { x: -1 });
  const count = s.boats.length;
  run(game, s, 1, { skill: true });
  assert.ok(s.boats.length < count);
  assert.equal(s.ready, 0);
});
