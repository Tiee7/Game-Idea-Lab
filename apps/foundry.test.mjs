import { test } from "node:test";
import assert from "node:assert/strict";
import { begin, path, drive, step, pause, capacity, windowLeft, yards } from "./foundry/game.js";
const routes = [
  "east north west east",
  "east north west north east west south east",
  "north east south west north west south east north south west",
];
test("foundry: all waves clear with real conveyor transit and no duplicate production", () => {
  for (const [level, route] of routes.entries()) {
    const s = begin(level);
    for (const key of route.split(" ")) {
      if (s.status === "active" && windowLeft(s) < 1)
        step(s, yards[level].period - (s.clock % yards[level].period) + 0.01);
      assert(drive(s, key));
      step(s, 0.99);
      assert.equal(s.course.length, 0);
      assert.notEqual(s.status, "lost");
      assert(s.load <= capacity);
      assert.equal(
        s.load + s.ore.length + s.inbound.length + s.queue + s.done + (s.work > 0 ? 1 : 0),
        s.total,
      );
    }
    step(s, 5);
    assert.equal(s.status, level === 2 ? "won" : "clear");
    assert.equal(s.done, s.total);
  }
});
test("foundry: motion is indivisible and empty directions are free", () => {
  const s = begin();
  assert.equal(drive(s, "south"), false);
  assert.equal(s.turns, 0);
  assert.equal(path(s, "east").length, 4);
  assert(drive(s, "east"));
  step(s, 0.4);
  assert.equal(s.load, 1);
  assert.equal(drive(s, "north"), false);
  pause(s);
  const snapshot = structuredClone(s);
  step(s, 10);
  assert.deepEqual(s, snapshot);
  pause(s);
  step(s, 0.6);
  assert.equal(s.load, 0);
  assert.equal(s.inbound.length, 1);
});
test("foundry: a beam crossing checks intermediate cells and a solid slag pit always destroys", () => {
  const s = begin();
  drive(s, "east");
  step(s, 2.84);
  drive(s, "north");
  step(s, 2);
  assert.equal(s.status, "lost");
  assert.equal(s.feedback, "beam");
  const t = begin(2);
  for (const key of ["east", "north", "east"]) {
    assert(drive(t, key));
    step(t, 0.77);
  }
  assert.equal(t.status, "lost");
  assert.equal(t.feedback, "slag");
});
