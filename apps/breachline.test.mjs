import assert from "node:assert/strict";
import { test } from "node:test";
import { testFlight, run } from "./sight-kit/test-flight.mjs";
import * as game from "./breachline/game.js";

testFlight(game, (s) => {
  return [s.pack.find((p) => p.t >= 0), s.rounds ? " w" : " we"];
});
test("抵近散射可一枪击倒，保持距离需两枪；强装填不会在冷却中重复生效", () => {
  const s = game.create(),
    slow = game.create();
  const a = { fire: true, ax: 0.5, ay: 0.49 };
  run(game, s, 37, { y: -1 });
  run(game, slow, 37);
  run(game, s, 1, a);
  run(game, slow, 1, a);
  assert.equal(s.pack.length, 2);
  assert.equal(slow.pack.length, 3);
  run(game, s, 1, { skill: true });
  assert.equal(s.rounds, 5);
  run(game, s, 34, { ...a, skill: true });
  assert.equal(s.rounds, 4);
});
