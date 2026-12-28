import { test } from "node:test";
import assert from "node:assert/strict";
import { start, act } from "./skyrun/game.js";
test("synchronized flight plans clear all eight rings, final step counted", () => {
  [
    "01020212",
    "00020201112",
    "00020201112",
    "020111001",
    "10121221212",
    "000212112120",
    "001000111021",
    "001102011121",
  ].forEach((r, i) => {
    const s = start(i);
    for (const key of r) assert(act(s, +key));
    assert.equal(s.track, 10);
    assert.equal(s.done, s.sites);
    assert.equal(s.state, "won");
    if (i === 7) assert.equal(s.left, 0);
  });
});
test("offline jump is refused; cycling the joint alone fails", () => {
  const s = start();
  assert(act(s, 1));
  assert(!act(s, 1));
  assert.equal(s.turn, 1);
  const t = start();
  while (t.left && t.state === "plan") act(t, 2);
  assert.equal(t.state, "lost");
  assert(!act(t, 0));
});
