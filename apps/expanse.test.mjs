import test from "node:test";
import assert from "node:assert/strict";
import {
  begin,
  home,
  enemy,
  missions,
  intent,
  economy,
  affected,
  pending,
  act,
  restore,
} from "./expanse/game.js";

test("Expanse • all three missions extract with the public economy and rival active", () => {
  const routes = [
    [14, 10, 5, 4, 8, 13, 17],
    [13, 8, 3, 4, 5, 6, 10, 14, 17],
    ["build", 13, 12, 7, 3, 0, 4, 9, 10, 11, 15, 14, 17],
  ];
  routes.forEach((route, id) => {
    const s = begin(id);
    for (const i of route) {
      assert.ok(act(s, i === "build" ? "build" : "move", i));
      assert.ok(s.power <= 14 && s.power >= 0);
    }
    assert.equal(s.phase, "won");
    assert.equal(s.unit, home);
    assert.equal(pending(s).length, 0);
  });
});
test("Expanse • one pulse first gathers the known outposts, then flips both sides once", () => {
  const s = begin();
  act(s, "move", 14);
  act(s, "move", 10);
  const before = s.owner.slice(),
    ids = affected(s, 5);
  assert.ok(ids.includes(10) && ids.includes(5));
  assert.ok(!ids.includes(enemy));
  assert.ok(act(s, "pulse", 5));
  for (const i of ids) assert.equal(s.owner[i], -before[i]);
  assert.equal(s.owner[enemy], -1);
  assert.equal(s.owner[home], 1);
});
test("Expanse • hostile forecast, exploration, taxation and power caps", () => {
  const s = begin();
  assert.equal(intent(s), 8);
  assert.ok(!s.visible.includes(10));
  act(s, "move", 14);
  assert.ok(s.visible.includes(10));
  assert.equal(s.owner[8], -1);
  assert.equal(economy(s).mines, 1);
  act(s, "move", 10);
  act(s, "move", 5);
  assert.equal(economy(s).tax, 1);
  assert.deepEqual(restore(s), s);
  assert.equal(restore({ ...s, owner: [] }), null);
});
test("Expanse • extraction wins on the last turn, failed rescue stops at zero", () => {
  const s = begin();
  s.unit = 13;
  s.rescued = missions[0].shelters.slice();
  s.left = 1;
  assert.ok(act(s, "move", home));
  assert.equal(s.phase, "won");
  const stuck = begin();
  stuck.left = 1;
  act(stuck, "rest");
  assert.equal(stuck.phase, "lost");
  assert.equal(act(stuck, "rest"), false);
});
