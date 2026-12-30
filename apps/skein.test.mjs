import { test } from "node:test";
import assert from "node:assert/strict";
import { start, select, rotate, color, names, begin, battle, lineup } from "./skein/game.js";
test("base deck can cover all eight routes without precision bonus", () => {
  names.forEach((_, i) => {
    const s = start(i);
    begin(s);
    for (const m of s.orders) {
      const n = s.last === 0 ? 1 : 0;
      select(s, n);
      while (color(s, n) !== m.color) rotate(s);
      assert(battle(s));
    }
    assert.equal(s.state, "won");
  });
});
test("ownership, rest, depleted grid", () => {
  const s = start(0, [6, 7]);
  assert(!lineup(s, 5));
  assert(lineup(s, 6));
  assert(lineup(s, 7));
  begin(s);
  select(s, 0);
  s.energy = 3;
  assert(battle(s));
  assert.equal(s.state, "lost");
});
test("mismatched colors lose the cargo", () => {
  const s = start();
  begin(s);
  for (let j = 0; j < 3; j++) {
    if (color(s, s.pick) === s.orders[s.index].color) rotate(s);
    battle(s);
  }
  assert.equal(s.hp, 0);
  assert.equal(s.state, "lost");
});
