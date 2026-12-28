import { test } from "node:test";
import assert from "node:assert/strict";
import { wells, create, cluster, shoot, supply, restore, quota } from "./falling/game.js";
test("falling: all wells can be evacuated without peer aid", () => {
  const paths = ["224", "1475417", "116613333", "037334777", "033034377747"];
  wells.forEach((_, i) => {
    const s = create(i);
    for (const col of paths[i]) assert(shoot(s, Number(col)));
    assert.equal(s.status, "won");
    assert.equal(s.saved, quota(s));
    assert.deepEqual(restore(i, s.history), s);
    assert.equal(s.stock, wells[i].stock + s.bonus - s.history.length);
  });
});
test("falling: orthogonal chains fall, a single spike breaches the base", () => {
  const s = create();
  assert.equal(cluster(s, 2).length, 3);
  shoot(s, 2);
  assert.deepEqual(s.stack[2], ["A", "A", "P"]);
  shoot(s, 2);
  assert.equal(s.saved, 1);
  shoot(s, 6);
  assert.equal(s.status, "mine");
  assert(!shoot(s, 4));
});
test("falling: peer supplies are capped and invalid records rejected", () => {
  const s = create();
  assert(supply(s));
  assert(supply(s));
  assert(!supply(s));
  assert.equal(s.stock, 6);
  assert(!restore(0, ["aid", "aid", "aid"]));
  assert(!restore(0, [12]));
  assert(!restore(5, []));
  assert(!restore(0, [6, 0]));
});
