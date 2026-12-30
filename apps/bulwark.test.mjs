import { test } from "node:test";
import assert from "node:assert/strict";
import { start, push, block, time, target, ready, repair } from "./bulwark/game.js";
const solutions = [
  "01 0b 1b 10 1b 0b 20 2b 0b",
  "01 02 0b 10 10 1b 20 2b 0b 0b 0b 2b",
  "12 12 1b 01 0b 20 21 2b 0b 1b 0b 1b 2b",
  "12 1b 3b 21 2b 03 0b 1b 2b 0b 1b 3b",
  "13 1b 20 23 2b 03 02 02 0b 1b 3b 3b 2b 2b 3b 3b",
  "1b 01 01 0b 1b 3b 10 13 1b 21 21 2b 0b 1b 3b 1b 3b",
  "01 0b 20 20 2b 02 0b 0b 3b 3b 10 1b 10 1b 0b 0b 2b 3b",
  "12 12 13 1b 01 03 0b 20 20 21 2b 0b 2b 0b 3b 3b 3b 0b 1b 1b 3b 3b",
];
test("all eight depots have affordable legal construction paths", () => {
  solutions.forEach((route, i) => {
    const s = start(i);
    for (const [a, b] of route.split(" ")) {
      assert(push(s, +a, b === "b" ? -1 : +b));
      if (s.state === "fire") {
        time(s, target(s) * (2.1 - s.i * 0.095));
        assert(ready(s));
        assert(block(s));
      }
    }
    assert.equal(s.state, "won");
  });
});
test("blocked, invalid construction and missed interception", () => {
  const s = start();
  assert(!push(s, 0, -1));
  assert(!push(s, 1, 3));
  assert(!block(s));
  assert.equal(s.energy, 10);
  push(s, 0, 1);
  push(s, 0, -1);
  push(s, 1, -1);
  assert(!push(s, 1, 0));
  time(s, 3);
  assert.equal(s.energy, 5);
  assert(repair(s));
  assert.equal(s.energy, 6);
  s.energy = 1;
  push(s, 1, 0);
  assert.equal(s.state, "lost");
  assert.equal(start().energy, 10);
});
