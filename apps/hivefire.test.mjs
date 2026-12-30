import assert from "node:assert/strict";
import { test } from "node:test";
import { testFlight, run } from "./sight-kit/test-flight.mjs";
import * as game from "./hivefire/game.js";

testFlight(game, (s) => {
  return [s.nests[0], s.fuel < 0.27 ? " e" : " "];
});
test("松手后的燃烧仍造成伤害；气浪补满燃料并吹开追兵", () => {
  const s = game.create();
  run(game, s, 16, { fire: true, ax: 0.16, ay: 0.39 });
  const hp = s.nests[0].hp;
  run(game, s, 8);
  assert.ok(s.nests[0].hp < hp && s.fuel < 1);
  const y = s.bugs[1].y;
  run(game, s, 1, { skill: true });
  assert.ok(s.bugs[1].y < y);
  assert.equal(s.fuel, 1);
});
