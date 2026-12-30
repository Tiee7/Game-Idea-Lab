import { test } from "node:test";
import assert from "node:assert/strict";
import {
  WIDTH, HEIGHT, UNIT, bars, create, piece, move, transform, landing, drop, tick,
  level, gravityDelay, buyBomb, useBomb, bombCost, forecast,
} from "./reef/game.js";

function emptyBoard() {
  const s = create(() => 0.5);
  for (const row of s.board) row.fill(null);
  return s;
}

function assertConnected(p) {
  const remaining = new Set(p.cells.map(c => `${c.x},${c.y}`));
  const todo = [p.cells[0]];
  while (todo.length) {
    const {x, y} = todo.pop();
    const key = `${x},${y}`;
    if (!remaining.delete(key)) continue;
    todo.push({x: x - 1, y}, {x: x + 1, y}, {x, y: y - 1}, {x, y: y + 1});
  }
  assert.equal(remaining.size, 0);
  assert.equal(Math.min(...p.cells.map(c => c.x)), 0);
  assert.equal(Math.min(...p.cells.map(c => c.y)), 0);
}

test("reef: standard shapes are four complete 6×6 tiles on a 60×108 board", () => {
  assert.deepEqual([WIDTH, HEIGHT, UNIT], [60, 108, 6]);
  const patterns = {
    I: ["####"], O: ["##", "##"], T: ["###", ".#."],
    J: ["#..", "###"], L: ["..#", "###"], S: [".##", "##."], Z: ["##.", ".##"],
  };
  for (const [kind, rows] of Object.entries(patterns)) {
    const p = piece(kind);
    assert.equal(p.cells.length, 144);
    assert.equal(new Set(p.cells.map(c => c.tile)).size, 4);
    for (let y = 0; y < rows.length * UNIT; y++) for (let x = 0; x < rows[0].length * UNIT; x++) {
      assert.equal(p.cells.some(c => c.x === x && c.y === y), rows[Math.floor(y / UNIT)][Math.floor(x / UNIT)] === "#", kind);
    }
  }
});

test("reef: the five approved bar sizes enter the queue with exact height × width", () => {
  assert.deepEqual(bars, [[24, 6], [24, 5], [24, 1], [25, 6], [23, 6]]);
  assert.deepEqual(bars.map(([w, h]) => [h, w]), [[6, 24], [5, 24], [1, 24], [6, 25], [6, 23]]);
  bars.forEach(([w, h], index) => {
    const s = emptyBoard();
    s.bag = ["I"];
    s.rng = () => (index + 0.5) / bars.length;
    drop(s);
    const bar = s.next.at(-1);
    assert.deepEqual([bar.kind, bar.w, bar.h, bar.cells.length], ["I", w, h, w * h]);
  });
});

test("reef: a 1% edge variation adds or removes exactly one small cell and stays connected", () => {
  const originals = [...["I"].flatMap(kind => bars.filter(([w, h]) => w * h >= 2 * WIDTH).map(size => piece(kind, size))),
    ...[..."OTJLSZ"].map(kind => piece(kind))];
  for (const original of originals) for (const pick of [0, 0.999999]) {
    const s = emptyBoard();
    s.active = original;
    const before = s.active.cells.length;
    s.rng = (() => { let n = 0; return () => n++ === 0 ? 0 : pick; })();
    assert.equal(transform(s), "edge");
    assert.equal(Math.abs(s.active.cells.length - before), 1, original.kind);
    assert.equal(s.active.modified, true);
    assertConnected(s.active);
    if (s.active.cells.length > before) assert.equal(s.active.cells.filter(c => c.edge).length, 1);
  }
});

test("reef: the edge variation remains a one-cell change after turning; 1×24 stays ordinary", () => {
  const s = emptyBoard();
  s.active = piece("I", [24, 6]);
  s.rng = (() => { let n = 0; return () => n++ === 0 ? 0 : 0; })();
  assert.equal(transform(s), "edge");
  const area = s.active.cells.length;
  s.rng = () => 0.01;
  assert.equal(transform(s), "rotated");
  assert.equal(Math.abs(s.active.cells.length - 144), 1);
  assert.equal(s.active.cells.length, area);

  const small = emptyBoard();
  small.active = piece("I", [24, 1]);
  small.rng = () => 0;
  assert.equal(transform(small), "rotated");
  assert.equal(small.active.modified, false);
  assert.deepEqual([small.active.w, small.active.h], [1, 24]);
});

test("reef: variation starts below exactly 1% and a blocked variant falls back to rotation", () => {
  const normal = emptyBoard();
  normal.active = piece("I", [24, 6]);
  normal.rng = () => 0.01;
  assert.equal(transform(normal), "rotated");
  assert.equal(normal.active.modified, false);

  const blocked = emptyBoard();
  blocked.active = piece("I", [24, 6]);
  // Fill the candidate's centered destination while leaving room for the vertical rotation.
  blocked.board[0].fill({kind: "O"}, 18, 22);
  blocked.rng = () => 0;
  assert.equal(transform(blocked), "rotated");
  assert.equal(blocked.active.modified, false);
});

test("reef: movement respects walls and board contact; a 60-cell line clears", () => {
  const s = emptyBoard();
  assert.equal(move(s, 1, 0), true);
  assert.equal(move(s, 0, 1), true);
  assert.deepEqual([s.x, s.y], [19, 1]);
  for (let i = 0; i < 19; i++) assert.equal(move(s, -1, 0), true);
  assert.equal(move(s, -1, 0), false);
  const line = emptyBoard();
  line.board.at(-1).fill({kind: "O"}).fill(null, 18, 42);
  drop(line);
  assert.equal(line.lines, 1);
  assert.equal(line.board.at(-1).filter(Boolean).length, 24);
});

test("reef: the centered opening clears six rows and returns energy", () => {
  const s = create(() => 0.5);
  assert.equal(landing(s), HEIGHT - 18);
  drop(s);
  assert.deepEqual([s.lines, s.count, s.active.kind, s.energy], [6, 1, "T", 9]);
});

test("reef: every 15 cleared rows adds a level and 5% gravity speed", () => {
  const s = emptyBoard();
  assert.equal(level(s), 1);
  s.lines = 14;
  assert.equal(level(s), 1);
  s.lines = 15;
  assert.equal(level(s), 2);
  assert.equal(gravityDelay(s), 116 / 1.05);
  s.lines = 30;
  assert.equal(level(s), 3);
  assert.equal(gravityDelay(s), 116 / 1.05 ** 2);
  s.lines = 1000;
  assert.equal(gravityDelay(s), 26);
});

test("reef: gravity uses level delay and a grounded piece locks after 500 ms", () => {
  const s = emptyBoard();
  tick(s, 115);
  assert.equal(s.y, 0);
  tick(s, 1);
  assert.equal(s.y, 1);
  s.lines = 15;
  tick(s, 116 / 1.05);
  assert.equal(s.y, 2);
  s.y = landing(s);
  tick(s, 499);
  assert.equal(s.count, 0);
  tick(s, 1);
  assert.equal(s.count, 1);
});

test("reef: shop sells one bomb for six energy, and cannot overspend", () => {
  const s = emptyBoard();
  assert.equal(bombCost, 6);
  assert.deepEqual([s.energy, s.bombs], [6, 0]);
  assert.equal(buyBomb(s), true);
  assert.deepEqual([s.energy, s.bombs], [0, 1]);
  assert.equal(buyBomb(s), false);
  assert.deepEqual([s.energy, s.bombs], [0, 1]);
});

test("reef: a bomb clears the bottom 18 rows, drops upper rows, scores and advances line levels", () => {
  const s = emptyBoard();
  const upper = {kind: "J"}, cutoff = {kind: "Z"};
  s.board[0][0] = upper;
  s.board[89][59] = upper;
  s.board[90][0] = cutoff;
  s.board[107][59] = cutoff;
  s.lines = 14;
  s.bombs = 1;
  const energy = s.energy;
  assert.equal(useBomb(s), true);
  assert.equal(s.board.length, HEIGHT);
  assert.ok(s.board.slice(0, 18).every(row => row.every(cell => cell === null)));
  assert.equal(s.board[18][0], upper);
  assert.equal(s.board[107][59], upper);
  assert.equal(s.board.slice(90).flat().includes(cutoff), false);
  assert.deepEqual([s.lines, level(s), s.energy, s.bombs], [32, 3, energy, 0]);
  assert.deepEqual(s.cleared, Array.from({length: 18}, (_, i) => HEIGHT - 18 + i));
  assert.equal(s.score, 3430);
});

test("reef: buying and using a bomb after top-out can free the next spawn", () => {
  const s = emptyBoard();
  s.active = piece("I", [24, 6]);
  s.x = 18;
  s.y = 0;
  s.board[0].fill({kind: "Z"}, 18, 42);
  s.over = true;
  assert.equal(buyBomb(s), true);
  assert.equal(useBomb(s), true);
  assert.equal(s.over, false);
  assert.equal(s.bombs, 0);
  assert.equal(s.y, 0);
  assert.ok(s.board[18].slice(18, 42).every(Boolean));
});

test("reef: no bomb fails cleanly; forecast does not change the board or queue", () => {
  const s = create(() => 0.5);
  const before = structuredClone({...s, rng: null});
  assert.equal(useBomb(s), false);
  const plan = forecast(s);
  assert.deepEqual({...s, rng: null}, before);
  assert.ok(Array.isArray(plan.rows));
  assert.equal(plan.gap >= 0, true);
});
