import test from "node:test";
import assert from "node:assert/strict";
import { begin, inspect, preview, levels, canMove, step, restore } from "./forge/game.js";
test("All eight waves are solvable with every reward skipped or with an expanding deck", () => {
  for (const skip of [true, false]) {
    let actions = [],
      s = restore(actions);
    for (const [i, level] of levels.entries()) {
      assert.equal(s.chapter, i);
      assert.equal(s.deck.length, 5 + (skip ? 0 : i));
      for (const cmd of level.moves) {
        actions.push(["fire", ...cmd]);
        s = restore(actions);
      }
      assert.equal(s.steps, i === 0 ? 1 : 0);
      assert.equal(s.phase, i === 7 ? "won" : "draft");
      if (i !== 7) {
        actions.push(["draft", skip ? -1 : s.draft[i % 3]]);
        s = restore(actions);
      }
    }
  }
  assert.throws(() => restore([["draft", 0]]));
});
test("Separate closed cycles do not meet the single ring condition", () => {
  const loops = [6, 12, 6, 12, 3, 9, 3, 9, 6, 12, 6, 12, 3, 9, 3, 9];
  assert.deepEqual(inspect(loops), { groups: 4, holes: 0, lit: false });
  assert.equal(inspect(loops.map(() => 15)).lit, false);
});
test("Trial reads are recorded without spending moves or cards", () => {
  const s = begin();
  const before = structuredClone(s);
  const target = preview(s, 0, 4, 0);
  assert.deepEqual(target.tiles, [4, 5, 6, 7]);
  for (let i = 0; i < 2; i++) assert.ok(step(s, "test", [0, 4, 0]));
  assert.equal(step(s, "test", [0, 4, 0]), false);
  assert.deepEqual(s.board, before.board);
  assert.deepEqual(s.hand, before.hand);
  assert.equal(s.log.at(-1).holes, inspect(target.board).holes);
  assert.ok(step(s, "fire", [0, 4, 0]));
  assert.equal(s.hand.length, 3);
  assert.equal(s.pool.length, 1);
  assert.equal(s.steps, 2);
});
test("A free rune still works at zero steps, then a failed ring is stuck", () => {
  const s = begin();
  s.steps = 0;
  const slot = s.hand.indexOf(1);
  assert.ok(slot >= 0 && canMove(s));
  assert.equal(step(s, "fire", [0, 0]), false);
  assert.ok(step(s, "fire", [0, 0, slot]));
  assert.equal(s.phase, "lost");
});
