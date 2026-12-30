import test from "node:test";
import assert from "node:assert/strict";
import {
  begin,
  transmission,
  routes,
  order,
  window as beat,
  tuned,
  onBeat,
  send,
  tick,
  ending,
} from "./chord/game.js";

function pass(s, id) {
  assert.ok(order(s, id));
  const d = s.route.turns;
  tick(s, d === 2 ? 180 / 112 : 90 / 112, d === 3 ? -1 : 1);
  assert.ok(tuned(s));
  tick(s, beat(s).from + 0.1 - s.elapsed, 0);
  assert.ok(onBeat(s));
  assert.ok(send(s));
}
test("Last Transmission • choices change the same medical scene and unlock the next pair", () => {
  const a = begin(),
    b = begin();
  assert.ok(!order(a, 5));
  pass(a, 1);
  pass(b, 2);
  assert.notEqual(transmission(a)[1], transmission(b)[1]);
  assert.deepEqual(
    routes(a).map((q) => q.id),
    [3, 4],
  );
  assert.ok(beat(b).to > beat(a).to);
  assert.equal(routes(a)[0].cost, 3);
});
test("Last Transmission • four distinct reachable endings, with trust and route consequences", () => {
  const titles = new Set();
  for (const path of [
    [1, 4, 5],
    [2, 4, 5],
    [1, 3, 6],
    [2, 3, 6],
  ]) {
    const s = begin();
    for (const id of path) pass(s, id);
    assert.equal(s.phase, "ending");
    assert.ok(s.stock >= 0);
    titles.add(ending(s)[0]);
  }
  assert.equal(titles.size, 4);
});
test("Last Transmission • early, off-frequency and late all consume a repair", () => {
  const s = begin();
  order(s, 1);
  send(s);
  assert.match(s.log, /偏早/);
  order(s, 2);
  tick(s, beat(s).from + 0.1, 0);
  send(s);
  assert.match(s.log, /未对准/);
  order(s, 2);
  tick(s, beat(s).to + 0.1, 0);
  assert.match(s.log, /偏晚/);
  assert.deepEqual(s.path, [0]);
  assert.equal(s.stock, 4);
});
test("Last Transmission • insufficient materials end a mission at the blocked frontier", () => {
  const s = begin();
  order(s, 2);
  send(s);
  pass(s, 1);
  pass(s, 3);
  assert.equal(s.stock, 1);
  assert.equal(s.phase, "lost");
  assert.equal(
    routes(s).some((t) => t.available),
    false,
  );
  assert.match(ending(s)[1], /钢材不足/);
});
