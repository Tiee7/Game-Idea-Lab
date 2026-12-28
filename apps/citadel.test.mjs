import { test } from "node:test";
import assert from "node:assert/strict";
import {
  maps,
  create,
  activate,
  complete,
  undo,
  launch,
  dodge,
  tick,
  period,
  pause,
  save,
  restore,
} from "./citadel/game.js";
test("citadel: each expanding grid admits a winning sequence with real attack timings", () => {
  const paths = [[4], [1, 10], [1, 6, 12], [3, 6, 14, 17], [0, 7, 11, 14, 22]];
  maps.forEach((m, i) => {
    const s = create(i);
    assert(!launch(s));
    for (const tile of paths[i]) assert(activate(s, tile));
    assert(complete(s));
    assert(launch(s));
    for (let j = 0; j < m.waves; j++) {
      tick(s, period(s) - 0.31);
      assert(dodge(s));
      assert(!dodge(s));
      tick(s, 0.31);
    }
    assert.equal(s.status, "won");
    assert.equal(s.hp, 3);
  });
});
test("citadel: cross toggles do not wrap, planning is inert and undo restores spent board", () => {
  const s = create();
  activate(s, 2);
  assert(s.cells[3] === false);
  const copy = structuredClone(s);
  tick(s, 19);
  assert.deepEqual(s, copy);
  activate(s, 7);
  assert.equal(s.status, "spent");
  assert(!activate(s, 1));
  assert(undo(s));
  assert.deepEqual(s.cells, copy.cells);
});
test("citadel: missed waves, early dodge and resumable checkpoints", () => {
  const s = create();
  activate(s, 4);
  launch(s);
  assert(!dodge(s));
  tick(s, 0.9);
  pause(s);
  const saved = save(s),
    r = restore(saved, 0);
  assert.equal(r.status, "paused");
  assert.equal(r.left, s.left);
  pause(r);
  tick(r, 16);
  assert.equal(r.status, "lost");
  assert.equal(r.hp, 0);
  assert(!restore({ ...saved, level: 4 }, 0));
  assert(!restore({ ...saved, left: 0 }, 0));
});
