import assert from "node:assert/strict";
import { test } from "node:test";
import { testFlight, run } from "./sight-kit/test-flight.mjs";
import * as game from "./glassfin/game.js";

testFlight(game, (s) => {
  return [
    { x: 500 + 346 * Math.sin((s.time + 0.54) * 0.39), y: 211 + 72 * Math.sin((s.time + 0.54) * 0.98) },
    s.mines.some((m) => m.t > 0.82) ? " e" : " ",
  ];
});
test("鱼雷延时击中，命中要害额外穿透，第四发后自动装填", () => {
  const s = game.create(),
    shot = { ax: 0.56, ay: 0.38, fire: true };
  run(game, s, 22, shot);
  assert.equal(s.ship.hp, 54);
  run(game, s, 9, shot);
  assert.equal(s.ship.hp, 51);
  run(game, s, 36, shot);
  assert.equal(s.clip, 0);
  run(game, s, 37);
  assert.equal(s.clip, 0);
  run(game, s, 41);
  assert.equal(s.clip, 4);
});
