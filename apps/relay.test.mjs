import { test } from "node:test";
import assert from "node:assert/strict";
import { create, run, steer, step, pause, rows, goal, gateAt } from "./relay/game.js";

function aim(s, lane) {
  while (s.target !== lane) assert(steer(s, lane - s.target));
}
function untilGate(s, boost = true) {
  const i = s.index;
  while (s.status === "drive" && s.index === i && s.time < 120) step(s, { boost }, 1 / 60);
}
test("relay: both players can finish using the last available steering command", () => {
  // Enumerate complete paths to find legal routes that exhaust the entire budget.
  const options = [];
  function plan(i, lane, spent, path) {
    if (i === rows.length) return options.push({ spent, path });
    for (const color of ["A", "B"]) {
      const a = rows[i].indexOf(color),
        b = rows[i + 1].indexOf(color);
      plan(i + 2, b, spent + Math.abs(lane - a) + Math.abs(a - b), [...path, a, b]);
    }
  }
  plan(0, 1, 0, []);
  const choices = options.filter((o) => o.spent === 12);
  assert(choices.length > 0);
  for (const team of [false, true]) {
    const s = create(team);
    run(s);
    for (const lane of choices[0].path) {
      aim(s, lane);
      untilGate(s);
      if (team && s.index < rows.length) {
        assert.equal(s.status, "handoff");
        assert(!steer(s, 1));
        run(s);
      }
    }
    assert.equal(s.status, "won");
    assert.equal(s.remaining, 0);
    assert.equal(s.distance, goal);
  }
});
test("relay: pause freezes, invalid commands are free, and correct pairs extend", () => {
  const s = create();
  assert(!steer(s, 1));
  run(s);
  untilGate(s);
  assert.equal(s.paired, "A");
  assert(steer(s, -1));
  assert(!steer(s, -1));
  assert.equal(s.remaining, 11);
  pause(s);
  const copy = { ...s };
  step(s, {}, 20);
  assert.deepEqual(s, copy);
  run(s);
  untilGate(s);
  assert.equal(s.index, 2);
  assert.equal(s.event, "extend");
  assert.equal(s.paired, null);
});
test("relay: a mismatched terminal, hazard and late turn each end the run", () => {
  for (const scenario of ["hazard", "wrong", "late"]) {
    const s = create();
    run(s);
    if (scenario === "wrong") untilGate(s);
    if (scenario === "late") while (s.distance < gateAt(0) - 2.9) step(s, {}, 1 / 120);
    steer(s, 1);
    step(s, {}, 35);
    assert.equal(s.status, "lost");
    assert.match(s.message, scenario === "late" ? /门柱/ : scenario === "wrong" ? /配对/ : /路障/);
  }
});
test("relay: boost consumes power and brake takes precedence", () => {
  const s = create();
  run(s);
  step(s, { boost: true }, 1);
  const before = s.charge;
  assert(before < 60);
  step(s, { boost: true, brake: true }, 0.25);
  assert.equal(s.charge, before);
  assert(s.speed < 18);
});
