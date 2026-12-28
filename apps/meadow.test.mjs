import test from "node:test";
import assert from "node:assert/strict";
import { begin, launch, place, face, beam, step, shoot, moves, pursuit, edit } from "./meadow/game.js";
test("Star Stag • three widening fields permit direct, single and double reflection wins", () => {
  const paths = [
    [37, 30, 31],
    [68, 59, 50, 49, 48, 57],
    [103, 92, 93, 94, 83, 84, 73, 84],
  ];
  for (let i = 0; i < 3; i++) {
    const s = begin(i);
    assert.equal(s.n, 7 + 2 * i);
    assert.ok(launch(s));
    for (const target of paths[i]) assert.ok(step(s, target));
    assert.equal(s.charge, 3);
    assert.ok(face(s, i === 2 ? 1 : 0));
    assert.equal(beam(s).cells.filter((k) => k in s.tiles).length, i);
    assert.ok(shoot(s));
    assert.equal(s.phase, "won");
  }
});
test("Star Stag • mirrors redirect at two corners and stone cuts sight", () => {
  const s = begin();
  s.foe = 40;
  s.tiles = { 24: 2, 26: 1 };
  assert.deepEqual(beam(s).cells, [38, 31, 24, 25, 26, 33, 40]);
  assert.equal(beam(s).hit, true);
  s.tiles[33] = 0;
  assert.equal(beam(s).hit, false);
  assert.equal(beam(s).cells.at(-1), 33);
});
test("Star Stag • every tool can occur once per row and stamps cannot be taken out of order", () => {
  const s = begin();
  assert.ok(place(s, 7, 0));
  assert.equal(place(s, 8, 0), false);
  assert.ok(place(s, 8, 2));
  assert.ok(place(s, 7, 3));
  assert.ok(place(s, 9, 0));
  assert.ok(launch(s));
  assert.equal(step(s, 31), false);
  assert.equal(shoot(s), false);
  assert.equal(place(s, 9, 3), false);
  const next = edit(s);
  assert.deepEqual(next.tiles, s.tiles);
  assert.equal(next.phase, "edit");
});
test("Star Stag • immobilization, pursuit and a breached core terminate a defense", () => {
  const trapped = begin();
  trapped.tiles = { 39: 0 };
  launch(trapped);
  assert.deepEqual(moves(trapped), [37]);
  assert.ok(step(trapped, 37));
  assert.equal(pursuit(trapped).at(-1), trapped.core);
  const locked = begin();
  locked.tiles = { 39: 0, 37: 1 };
  launch(locked);
  assert.equal(locked.phase, "lost");
  const danger = begin();
  danger.foe = 44;
  danger.steps = 1;
  danger.unit = 15;
  danger.tiles = {};
  launch(danger);
  step(danger, 16);
  assert.equal(danger.foe, danger.core);
  assert.equal(danger.phase, "lost");
});
