import { test } from "node:test";
import assert from "node:assert/strict";
import { puzzle, shift, aligned } from "./reef/repair.js";
import { create, drop, move, rescue, transform } from "./reef/game.js";
import { dives } from "./reef/dives.js";

const empty = () => Array(60).fill(null);
const board = height => Array.from({length: height}, empty);

test("repair: an empty board has no puzzle, even with zero rows", () => {
  assert.equal(puzzle([]), null);
  assert.equal(puzzle(board(108)), null);
});

test("repair: pick the densest six-row band and prefer the deeper tie", () => {
  const b = board(120);
  for (const start of [0, 54, 114]) {
    for (let y = start; y < start + 6; y++) b[y].fill({kind: "L"}, 0, 40);
  }
  assert.deepEqual(puzzle(b).rows, [114, 115, 116, 117, 118, 119]);
  b[54][59] = {kind: "T"};
  assert.deepEqual(puzzle(b).rows, [54, 55, 56, 57, 58, 59]);
});

test("repair: group matching gaps regardless of color, excluding empty rows", () => {
  const b = board(5);
  b[0].fill({kind: "O"}, 1);
  b[2].fill({kind: "S"}, 0, 59);
  b[4].fill({kind: "T"}, 1);
  const original = structuredClone(b);
  const result = puzzle(b);
  assert.deepEqual(result, puzzle(b));
  assert.deepEqual(result.rows, [0, 2, 4]);
  assert.deepEqual(result.tracks.map(t => t.rows), [[0, 4], [2]]);
  for (const track of result.tracks) {
    assert.deepEqual(track.mask, b[track.rows[0]].map(cell => !cell));
    assert.equal(track.mask.filter(Boolean).length, 1);
    assert.equal(aligned(track), false);
    const distance = Math.min(track.offset, 60 - track.offset);
    assert.ok(distance >= 5 && distance <= 15);
    const dx = track.offset > 30 ? 1 : -1;
    for (let i = 0; i < distance; i++) shift(track, dx);
    assert.equal(aligned(track), true);
  }
  assert.deepEqual(b, original);
});

test("repair: repeated gaps start misaligned and accept every equivalent solution", () => {
  for (const period of [2, 3, 4, 5, 6, 10, 12, 15, 20, 30, 60]) {
    const row = empty().map((_, x) => x % period ? {kind: "I"} : null);
    const [track] = puzzle([row]).tracks;
    assert.equal(aligned(track), false, period);
    for (let offset = -61; offset <= 61; offset++) {
      assert.equal(aligned({...track, offset}), offset % period === 0);
    }
    shift(track, -track.offset - 121);
    assert.equal(track.offset, 59);
    shift(track, 121);
    assert.equal(track.offset, 0);
    assert.equal(aligned(track), true);
  }
});

test("repair: a completely filled row has no gaps to align", () => {
  const [track] = puzzle([empty().fill({kind: "J"})]).tracks;
  assert.equal(track.mask.some(Boolean), false);
  assert.equal(aligned(track), true);
});

function solve(board) {
  const task = puzzle(board);
  assert.ok(task && task.tracks.length && task.rows.length);
  assert.ok(task.rows.every(y => board[y].some(Boolean)));
  for (const track of task.tracks) {
    assert.equal(aligned(track), false);
    for (let i = 0; i < 60 && !aligned(track); i++) shift(track, 1);
    assert.ok(aligned(track));
  }
  return task.rows;
}

function repair(s) {
  const rows = solve(s.board);
  const before = [s.score, s.energy, s.lines, s.count];
  const remaining = s.board.filter((_, y) => !rows.includes(y));
  assert.equal(rescue(s, rows), true);
  assert.deepEqual([s.score, s.energy, s.lines, s.count], before);
  assert.deepEqual(s.board, [...board(rows.length), ...remaining]);
  const blocked = s.active.cells.some(({x, y}) => s.board[s.y + y][s.x + x]);
  assert.equal(s.over, blocked);
  return rows;
}

test("repair: a T seals the opening, yet both hidden gap bands can still be repaired", () => {
  const s = create(() => 0.5);
  drop(s); // The opening I clears six rows.
  drop(s); // The T covers the remaining central well.
  assert.ok(s.board[95].slice(24, 36).every(Boolean));
  assert.equal(s.board[96][24], null);
  assert.equal(s.board[107][24], null);
  assert.deepEqual(repair(s), [96, 97, 98, 99, 100, 101]);
  assert.deepEqual(repair(s), [102, 103, 104, 105, 106, 107]);
  assert.equal(s.board[107][24].kind, "T");
  drop(s);
  assert.equal(s.count, 3);
  assert.equal(s.over, false);
});

test("repair: seeded high stacks recover from blocked spawns and accept another placement", () => {
  let repeated = 0;
  for (let seed = 0; seed < 32; seed++) {
    let state = seed;
    const rng = () => ((state = (1664525 * state + 1013904223) >>> 0) / 2 ** 32);
    const s = create(rng);
    while (!s.over && s.count < 100) {
      const dx = Math.floor(rng() * 21) - 10;
      if (rng() < 0.25) transform(s);
      for (let i = 0; i < Math.abs(dx); i++) move(s, Math.sign(dx), 0);
      drop(s);
    }
    assert.ok(s.over, `seed ${seed} did not reach a blocked spawn`);
    const count = s.count, active = s.active;
    repair(s);
    if (s.over) repeated++;
    // Make room for both this placement and the following piece at the center.
    const space = active.h + s.next[0].h;
    for (let i = 1; s.board.slice(0, space).some(row => row.some(Boolean)); i++) {
      assert.ok(i < s.board.length, `repair stalled at seed ${seed}`);
      repair(s);
    }
    assert.equal(s.over, false);
    assert.equal(s.active, active);
    const cells = s.board.flat().filter(Boolean).length;
    drop(s);
    assert.equal(s.count, count + 1);
    assert.equal(s.board.flat().filter(Boolean).length, cells + active.cells.length - 60 * s.cleared.length);
    assert.equal(s.over, false);
  }
  assert.ok(repeated > 0, "exercise additional repairs while the spawn is still blocked");
});

test("repair: dive boards reject rescue even after solving all tracks", () => {
  for (const dive of dives) {
    const s = create(() => 0.5, dive);
    const rows = solve(s.board);
    const before = structuredClone(s.board);
    assert.equal(rescue(s, rows), false);
    assert.deepEqual(s.board, before);
    assert.deepEqual([s.count, s.score, s.energy, s.lines], [0, 0, 6, 0]);
  }
});
