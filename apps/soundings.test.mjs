import { test } from "node:test";
import assert from "node:assert/strict";
import { start, advance, plan, sail, vector, charts } from "./soundings/game.js";
function voyage(s, dx, dy) {
  vector(s, dx, dy);
  const before = structuredClone(s),
    r = plan(s);
  assert.deepEqual(s, before);
  sail(s);
  sail(s);
  while (s.state === "sailing") advance(s);
  assert.deepEqual(s.built, r.built);
  assert.equal(s.fuel, before.fuel - 1);
}
const solutions = [
  [
    [154, -114],
    [155, -105],
    [162, 66],
  ],
  [
    [96, -323],
    [242, -301],
    [167, 82],
  ],
  [
    [13, 313],
    [-110, -266],
    [-355, 150],
    [-233, 165],
    [-202, -220],
    [292, 233],
  ],
  [
    [65, 205],
    [182, -157],
    [-133, -154],
    [215, 54],
    [157, 215],
  ],
  [
    [-120, -191],
    [302, -33],
    [-155, 64],
    [59, 306],
    [-178, -261],
    [20, 218],
  ],
  [
    [-255, 7],
    [121, -350],
    [293, -207],
    [338, 94],
    [201, 159],
  ],
];
test("charted routes win and predictions match in all six seas", () => {
  charts.forEach((_, i) => {
    const s = start(i);
    for (const d of solutions[i]) voyage(s, ...d);
    assert.equal(s.state, "won");
    assert.equal(s.built.length, s.buoys.length);
  });
});
test("fuel and interception, invalid inputs and fresh restart", () => {
  const s = start();
  vector(s, NaN, 0);
  vector(s, 0, 0);
  assert.deepEqual(s, start());
  while (s.state === "plan") voyage(s, -44, 0);
  assert.equal(s.cause, "燃料耗尽");
  assert.equal(plan(s), null);
  const t = start();
  t.hunter = { x: 199, y: 446 };
  voyage(t, 137, 0);
  assert.equal(t.cause, "巡逻艇截停了航船");
  assert.equal(start().fuel, 6);
});
test("last drum powers the final light", () => {
  const s = start();
  s.fuel = 3;
  for (const d of solutions[0]) voyage(s, ...d);
  assert.equal(s.state, "won");
});
