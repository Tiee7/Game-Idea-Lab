import test from "node:test";
import assert from "node:assert/strict";
import {
  start,
  launch,
  steer,
  restore,
  advance,
  nextLane,
  complete,
  pairs,
  pulse,
  next,
  buy,
  capacity,
  moves,
} from "./hunt/game.js";

function drive(s) {
  launch(s);
  let last = -1;
  while (s.phase === "live") {
    if (last !== s.station) {
      steer(s, nextLane(s));
      last = s.station;
    }
    advance(s, 0.08);
  }
}
test("Protect the reactor and connect each installation through a five-heat campaign", () => {
  let s = start();
  for (let i = 0; i < 5; i++) {
    drive(s);
    assert.ok(complete(s));
    assert.equal(s.station, 6);
    assert.equal(s.phase, i === 4 ? "won" : "dock");
    assert.equal(pairs(s), 6);
    assert.ok(s.hp > 0);
    assert.ok(s.kills > 0);
    const t = structuredClone(s);
    t.coreAt[0] = t.coreAt[1];
    assert.equal(complete(t), false);
    for (const id of [1, 0, 2]) buy(s, id);
    s = restore(s);
    if (i !== 4) assert.ok(next(s));
  }
  assert.equal(capacity(s), 4);
  assert.throws(() => restore({ ...s, heat: 0 }));
});
test("The last station on the second lap can still win", () => {
  const s = start();
  s.hp = 100;
  launch(s);
  while (s.phase === "live") {
    steer(s, s.station === 5 ? 1 - nextLane(s) : nextLane(s));
    advance(s, 0.05);
  }
  assert.equal(s.station, 12);
  assert.equal(s.phase, "dock");
  assert.ok(complete(s));
});
test("No cores left in reach, the reactor intact", () => {
  const s = start();
  s.hp = 100;
  launch(s);
  while (s.phase === "live") {
    steer(s, 1 - nextLane(s));
    advance(s, 0.05);
  }
  assert.equal(s.phase, "lost");
  assert.equal(s.station, 12);
  assert.equal(s.hp > 0, true);
  assert.deepEqual(moves(s), []);
});
test("Unlocks require ore and pulses incur cooldown", () => {
  const s = start();
  launch(s);
  assert.ok(pulse(s));
  assert.equal(pulse(s), false);
  advance(s, 4.4);
  assert.ok(pulse(s));
  assert.equal(buy(s, 0), false);
  s.phase = "dock";
  s.ore = 4;
  assert.equal(buy(s, 0), false);
});
