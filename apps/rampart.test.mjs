import test from "node:test";
import assert from "node:assert/strict";
import { start, fire, advance, defend, moves, reach, levels, leapTime, volley } from "./rampart/game.js";

function jump(state, edge) {
  assert.ok(fire(state, edge));
  assert.equal(fire(state, edge), false);
  advance(state, leapTime);
}
function block(state, at = 0.72) {
  advance(state, at * volley(state));
  assert.ok(defend(state));
  assert.equal(defend(state), false);
}

test("rampart: all five charts have a full traversal and the final seal ends the duel", () => {
  assert.equal(levels.length, 5);
  for (const [index, board] of levels.entries()) {
    const s = start(index);
    const unique = new Set();
    for (const [i, e] of board.edges.entries()) {
      assert.ok(moves(s).includes(i));
      assert.ok(!unique.has(String(e.ore)), "one mine per crossing");
      unique.add(String(e.ore));
      jump(s, i);
      assert.equal(s.taken.length, i + 1);
      assert.ok(!moves(s).includes(i));
      assert.equal(s.node, e.b);
      if (i < board.edges.length - 1) block(s);
    }
    assert.equal(s.phase, "won");
    assert.equal(s.blocked, board.edges.length - 1);
    assert.equal(s.armor, board.armor);
    assert.equal(defend(s), false);
    assert.equal(fire(s, 0), false);
  }
});

test("rampart: collected mines extend the next shot's range, but removed links cannot be crossed again", () => {
  const s = start(0);
  const before = structuredClone(s);
  assert.equal(fire(s, 3), false);
  assert.deepEqual(s, before);
  jump(s, 0);
  block(s);
  assert.equal(fire(s, 0), false);
  jump(s, 1);
  block(s);
  jump(s, 2);
  block(s);
  assert.ok(reach(s) > reach(before));
  assert.deepEqual(moves(s), [3]);
  advance(s, 3600);
  assert.equal(s.phase, "aim");
});

test("rampart: an early bridge crossing strands the scout even with full armor", () => {
  const s = start(1);
  for (const edge of [3, 4, 5]) {
    jump(s, edge);
    block(s);
  }
  jump(s, 6);
  assert.equal(s.phase, "lost");
  assert.deepEqual(moves(s), []);
  assert.ok(s.taken.length < levels[1].edges.length && s.armor === levels[1].armor);
  assert.ok(!fire(s, 0));
});

test("rampart: each volley costs at most one armor; early and late defenses are distinct", () => {
  const s = start(2);
  jump(s, 0);
  block(s, 0.32);
  assert.equal(s.result, "early");
  assert.equal(s.armor, 2);
  jump(s, 1);
  block(s, 0.94);
  assert.equal(s.result, "late");
  assert.equal(s.armor, 1);
  jump(s, 2);
  advance(s, 5);
  assert.equal(s.armor, 0);
  assert.deepEqual(moves(s), []);
  assert.equal(s.phase, "lost");
  const final = structuredClone(s);
  advance(s, 1000);
  assert.deepEqual(s, final);
  assert.equal(start(2).armor, 3);
});
