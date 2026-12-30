import assert from "node:assert/strict";
import { test } from "node:test";
import { testFlight, run } from "./sight-kit/test-flight.mjs";
import * as game from "./skyrail/game.js";

testFlight(game, (s) => {
  return [s.pack.find((p) => p.hook) ?? s.pack[0], s.vel < 30 ? " we" : " w"];
});
test("换轨避开落钩，甩钩消耗速度", () => {
  const s = run(game, game.create(), 54);
  assert.equal(s.pack[0].tx, 500);
  const stopped = run(game, structuredClone(s), 38);
  run(game, s, 38, { x: 1 });
  assert.ok(!s.pack[0].hook && stopped.pack[0].hook);
  const vel = stopped.vel;
  run(game, stopped, 1, { skill: true });
  assert.ok(stopped.vel < vel && !stopped.pack[0].hook);
});
