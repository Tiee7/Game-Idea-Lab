import assert from "node:assert/strict";
import { test } from "node:test";
import { testFlight, run } from "./sight-kit/test-flight.mjs";
import * as game from "./moonsling/game.js";

testFlight(game, (s) => {
  let p = s.rocks.find((p) => p.t > 0.73 || p.chip);
  return [p, p ? " " : ""];
});
test("远距离轰碎产生两枚碎片，等到红环不再分裂", () => {
  const s = game.create(),
    early = game.create();
  const fire = (p) => ({ fire: true, ax: p.x / 1000, ay: p.y / 650 });
  run(game, early, 1, fire(early.rocks[0]));
  assert.equal(early.rocks.filter((p) => p.chip).length, 2);
  run(game, s, 133);
  assert.ok(s.rocks[0].t > 0.72);
  run(game, s, 1, fire(s.rocks[0]));
  assert.ok(!s.rocks.some((p) => p.chip));
});
