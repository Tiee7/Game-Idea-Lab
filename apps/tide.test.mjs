import { test } from "node:test";
import assert from "node:assert/strict";
import { start, options, move } from "./tide/game.js";
test("enumerate every tide path, including win on last trip", () => {
  let won = 0,
    lost = 0;
  function walk(s) {
    if (s.status === "playing") {
      assert.ok(options(s).length);
      for (const k of options(s)) walk(move(s, k));
    } else {
      assert.equal(s.left, 0);
      assert.deepEqual(options(s), []);
      assert.equal(move(s, 1), s);
      s.status === "won" ? won++ : lost++;
    }
  }
  assert.equal(move(start, 0), start);
  assert.equal(move(start, 8), start);
  walk(start);
  assert.deepEqual({ won, lost }, { won: 4, lost: 12 });
});
