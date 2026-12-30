import assert from "node:assert/strict";
import { test } from "node:test";
import * as game from "./sporefall/game.js";
import { check, run } from "./salvo/armor-check.mjs";
check(game, "sporefall");
test("Intercepting a pod charges the flame", () => {
  const s = game.create();
  run(game, s, 120);
  const t = s.seeds[0];
  run(game, s, 1, { aiming: true, ax: t.x / 1000, ay: t.y / 600, fire: true });
  assert.ok(!s.seeds.includes(t) && s.ready > 0.3);
});
