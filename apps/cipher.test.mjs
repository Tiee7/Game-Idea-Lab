import { test } from "node:test";
import assert from "node:assert/strict";
import {
  create,
  cases,
  cell,
  label,
  indices,
  lock,
  moves,
  place,
  jump,
  quota,
  loop,
  accuse,
  hint,
} from "./cipher/game.js";

const routes = [
  "D1 B5 C1 A2 B2 D2 E2 A4 B4 D4 E4 C5",
  "A3 C1 B1 A2 C2 D2 B5 D5 E3 B4 E4 D4 C5",
  "D1 C1 E1 A2 B2 E2 A5 A3 D3 A4 C4 D4 B5",
];
test("Incident Review • all case circuits meet both orders, obtain both exhibits and permit a verdict", () => {
  for (const [index, path] of routes.entries()) {
    const s = create(index);
    assert.equal(accuse(s, 0), false);
    for (const id of path.split(" ")) assert.ok(place(s, cell(id)), id);
    assert.equal(s.status, "deduce");
    assert.equal(loop(s), true);
    assert.deepEqual(quota(s), { rows: cases[index].rows, cols: cases[index].cols });
    assert.deepEqual(s.seals, []);
    const wrong = structuredClone(s);
    assert.ok(accuse(wrong, (cases[index].answer + 1) % 3));
    assert.equal(wrong.status, "wrong");
    assert.ok(accuse(s, cases[index].answer));
    assert.equal(s.status, "won");
    assert.equal(accuse(s, 0), false);
  }
});
test("Incident Review • no wrapping or disconnected cycles", () => {
  for (const i of indices) assert.equal(cell(label(i)), i);
  assert.equal(jump({ pipes: [3], seals: [4] }, 5), null);
  assert.equal(loop({ pipes: [0, 1, 5, 6, 18, 19, 23, 24] }), false);
  assert.equal(loop({ pipes: [0, 1, 5, 6] }), true);
});
test("Incident Review • a legal jump removes its seal, increases capacity and advances the rival", () => {
  const s = create(),
    before = structuredClone(s);
  assert.equal(place(s, cell("B5")), null);
  assert.equal(place(s, cell("C1")), null);
  assert.deepEqual(s, before);
  const forecast = lock(s, 1);
  assert.deepEqual(place(s, cell("D1")).leap, { source: cell("B1"), middle: cell("C1") });
  assert.deepEqual([s.capacity, s.energy, s.seals.length], [2, 8, 1]);
  assert.equal(lock(s), forecast);
  assert.ok(place(s, cell("B5")));
  assert.deepEqual([s.capacity, s.energy], [3, 9]);
});
test("Incident Review • dead ends admit no legal actions, suggestions never mutate evidence", () => {
  const t = create();
  for (const id of ["A1", "E1", "B5", "A2", "C2"]) assert.ok(place(t, cell(id)));
  assert.equal(t.status, "lost");
  assert.deepEqual(moves(t), []);
  for (let k = 0; k < 3; k++) {
    const s = create(k);
    let n = 0;
    while (s.status === "build" && n++ < 24) {
      const before = structuredClone(s),
        i = hint(s);
      assert.deepEqual(s, before);
      assert.notEqual(i, null);
      assert.ok(place(s, i));
    }
    assert.equal(s.status, "deduce");
  }
});
