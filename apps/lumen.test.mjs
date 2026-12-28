import { test } from "node:test";
import assert from "node:assert/strict";
import {
  groves,
  create,
  drive,
  period,
  changed,
  next,
  pause,
  tick,
  safe,
  supply,
} from "./lumen/game.js";
test("lumen: horizontal entry toggles a column, vertical entry toggles a row", () => {
  const s = create();
  assert.equal(next(s, "L"), -1);
  assert(!drive(s, "D"));
  assert.deepEqual(changed(s, "U"), [3, 4, 5]);
  assert(drive(s, "U"));
  assert.deepEqual(changed(s, "R"), [1, 4, 7]);
  assert.equal(s.gain, 2);
  drive(s, "R");
  assert.equal(s.status, "lost");
});
test("lumen: safe windows allow every board without network supplies", () => {
  const paths = ["UR", "URDL", "UURRDL", "RRULUURR", "UUUURRRDDL"];
  groves.forEach((g, i) => {
    const s = create(i);
    for (const dir of paths[i]) {
      if (g.gates.includes(next(s, dir)) && !safe(s)) tick(s, period(s) - s.time - 0.5);
      assert(drive(s, dir));
    }
    assert.equal(s.status, "won");
    assert.equal(s.litRows.length, g.h);
  });
});
test("lumen: pause, timed gates and limited shields", () => {
  const s = create();
  drive(s, "U");
  pause(s);
  tick(s, 4);
  assert(!safe(s));
  assert(!drive(s, "R"));
  assert(supply(s));
  assert(supply(s));
  assert(!supply(s));
  pause(s);
  drive(s, "R");
  assert.equal(s.event, "protected");
  assert.equal(s.status, "won");
});
