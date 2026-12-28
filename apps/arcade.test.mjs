import { test } from "node:test";
import assert from "node:assert/strict";
import { maps, begin, options, move } from "./tide/game.js";
import { boards, beams, turn } from "./prism/game.js";
import { flight, swap, pulse, tick, gap } from "./orbit/game.js";
test("all island maps are solvable, with losing branches and no accidental shortcut", () => {
  const counts = maps.map((m, i) => {
    let won = 0,
      lost = 0;
    function walk(s) {
      if (s.status === "won") {
        won++;
        assert.equal(s.left, 0);
        return;
      }
      if (s.status !== "playing") {
        lost++;
        return;
      }
      const candidates = options(s);
      assert.ok(candidates.length);
      for (const k of candidates) walk(move(s, k));
    }
    walk(begin(i));
    assert.ok(lost > won);
    return won;
  });
  assert.deepEqual(counts, [4, 4, 2, 4, 1, 2]);
});
test("express expiry and signed delivery are enforced", () => {
  const s = move(move(begin(2), 4), 1);
  assert.equal(s.status, "late");
  const signed = move(begin(3), 1);
  assert.ok(!signed.served.includes(5));
});
test("every mirror board has a shortest solve matching its limit", () => {
  for (const b of boards) {
    const visited = new Set([b.start]);
    let queue = [b.start],
      depth = 0;
    while (
      queue.length &&
      !queue.some((n) => beams(b, n).every((x) => x.hit))
    ) {
      depth++;
      const next = [];
      for (const n of queue)
        for (let k = 0; k < b.cells.length; k++) {
          const state = turn(b, n, k);
          if (!visited.has(state)) {
            visited.add(state);
            next.push(state);
          }
        }
      queue = next;
    }
    assert.ok(queue.length);
    assert.equal(depth, b.limit);
    assert.equal(turn(b, b.start, -1), b.start);
  }
});
function pass(s, lane) {
  const before = s.passed;
  if (s.target !== lane) swap(s);
  for (let i = 0; i < 120 && s.passed === before; i++) tick(s, 0.02, () => 0);
  assert.equal(s.passed, before + 1);
}
test("banking charge doubles points, pulse consumes it and covers exactly three gates", () => {
  const s = flight();
  tick(s, 1);
  assert.equal(s.phase, 0);
  s.status = "running";
  for (let k = 0; k < 4; k++) pass(s, s.gates[0].lane);
  assert.equal(s.score, 140);
  assert.equal(s.charge, 3);
  pulse(s);
  assert.equal(s.charge, 0);
  assert.equal(s.gates.filter((g) => g.safe).length, 3);
  for (let k = 0; k < 3; k++) pass(s, 1 - s.gates[0].lane);
  assert.equal(s.health, 3);
  for (let k = 0; k < 3; k++) pass(s, 1 - s.gates[0].lane);
  assert.equal(s.status, "lost");
  assert.equal(s.combo, 0);
  assert.ok(s.phase >= 10 * gap);
});
