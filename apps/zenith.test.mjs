import { test } from "node:test";
import assert from "node:assert/strict";
import { start, choose, launch, divert, step } from "./zenith/game.js";
test("four commercial networks, unique linked pairs, active energy and full collection", () => {
  for (let i = 0; i < 4; i++) {
    const s = start(i);
    for (let round = 0; round < 4; round++) {
      if (round > 0) assert(launch(s));
      for (let n of s.team.slice()) assert(choose(s, n));
      assert(choose(s, round % 2));
      assert(choose(s, 1 - (round % 2)));
      assert(launch(s));
      const mode = round === 3 ? (i > 1 ? 2 : 1) : round === 2 && i === 3 ? 2 : 1;
      for (let n = 0; n < 7 && s.state === "duel"; n++) {
        if (n === 1 || n === 2) {
          assert(divert(s, mode));
          assert(!divert(s, mode));
        }
        step(s, 1.05);
      }
      assert.equal(s.state, round === 3 ? "won" : "cleared", "region " + i + " section " + round);
    }
    assert.equal(s.owned.length, 8);
  }
});
test("cannot deploy uncollected beast; a weak combination fails without power", () => {
  const s = start(3);
  assert(!choose(s, 7));
  choose(s, 0);
  assert(!launch(s));
  choose(s, 3);
  launch(s);
  step(s, 9);
  assert.equal(s.state, "lost");
  assert.equal(start().round, 0);
});
