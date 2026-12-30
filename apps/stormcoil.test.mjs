import assert from "node:assert/strict";
import { test } from "node:test";
import { testFlight, run } from "./sight-kit/test-flight.mjs";
import * as game from "./stormcoil/game.js";

testFlight(game, (s) => {
  return [s.boats[0], s.heat > 0.76 ? (s.ready >= 1 ? "e" : "") : s.boats.length ? " " : ""];
});
test("电弧沿邻艇传播，主动泄雷能避免过热反噬", () => {
  const s = run(game, game.create(), 1);
  const p = s.boats[1];
  run(game, s, 1, { fire: true, ax: p.x / 1000, ay: p.y / 650 });
  assert.ok(s.boats[0].hp < 3.7);
  const miss = { fire: true, ax: 0, ay: 0 };
  run(game, s, 114, miss);
  const hot = run(game, structuredClone(s), 15, miss);
  run(game, s, 15, { ...miss, skill: true });
  assert.ok(hot.hp < s.hp && hot.cd > s.cd);
});
