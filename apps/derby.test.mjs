import { test } from "node:test";
import assert from "node:assert/strict";
import { start, send, feint, possible } from "./derby/game.js";
test("eight cups through both halves without losing possession", () => {
  ["012102", "1021032", "0132021", "012021", "021012", "1032012", "0211032", "0132102"].forEach((r, i) => {
    const s = start(i);
    for (const n of r) assert(n === "3" ? feint(s) : send(s, +n));
    assert.equal(s.state, "won");
    assert.equal(s.lives, 3);
  });
});
test("a lane cannot be used twice in a group; an interception spends a chance", () => {
  const s = start();
  send(s, 0);
  assert(!possible(s, 0));
  assert(feint(s));
  assert(!feint(s));
  send(s, 1);
  assert.equal(s.lives, 2);
  send(s, 2);
  send(s, 2);
  assert.equal(s.state, "lost");
  assert(!send(s, 1));
});
