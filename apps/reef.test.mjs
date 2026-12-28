import { test } from "node:test";
import assert from "node:assert/strict";
import { WIDTH, HEIGHT, UNIT, bars, create, piece, move, transform, landing, drop, tick, level } from "./reef/game.js";

function emptyBoard() {
  const s = create(() => 0.5);
  for (const row of s.board) row.fill(null);
  return s;
}

test("reef: seven standard pieces each contain four complete 6×6 tiles", () => {
  assert.deepEqual([WIDTH, HEIGHT, UNIT], [60, 108, 6]);
  const patterns = {
    I: ["####"], O: ["##", "##"], T: ["###", ".#."],
    J: ["#..", "###"], L: ["..#", "###"], S: [".##", "##."], Z: ["##.", ".##"],
  };
  for (const [kind, rows] of Object.entries(patterns)) {
    const p = piece(kind);
    assert.equal(p.cells.length, 144);
    assert.equal(new Set(p.cells.map(c => c.tile)).size, 4);
    const cells = new Set(p.cells.map(c => c.y * WIDTH + c.x));
    for (let y = 0; y < rows.length * UNIT; y++)
      for (let x = 0; x < rows[0].length * UNIT; x++)
        assert.equal(cells.has(y * WIDTH + x), rows[Math.floor(y / UNIT)][Math.floor(x / UNIT)] === "#", kind);
  }
});

test("reef: all eight bar sizes can enter the queue with their exact dimensions", () => {
  assert.deepEqual(bars, [[24, 6], [23, 6], [22, 6], [24, 5], [24, 3], [24, 4], [1, 24], [2, 24]]);
  bars.forEach(([w, h], index) => {
    const s = emptyBoard();
    s.bag = ["I"];
    s.rng = () => (index + 0.5) / bars.length;
    drop(s);
    const bar = s.next.at(-1);
    assert.deepEqual([bar.kind, bar.w, bar.h, bar.cells.length], ["I", w, h, w * h]);
  });
});

for (const width of [1, 2]) {
  test(`reef: rotating a vertical ${width}×24 bar clears exactly ${width} ${width === 1 ? "row" : "rows"}`, () => {
    const s = emptyBoard();
    s.next[0] = piece("I", [width, 24]);
    drop(s);
    assert.deepEqual([s.active.w, s.active.h, s.y], [width, 24, 0]);
    assert.equal(transform(s), "rotated");
    assert.deepEqual([s.active.w, s.active.h], [24, width]);
    if (s.x !== 18) assert.equal(move(s, 18 - s.x, 0), true);
    // Leave a 24-cell gap above the opening bar, one row deeper than needed.
    const base = HEIGHT - 6;
    for (let y = base - width - 1; y < base; y++)
      s.board[y].fill({kind: "O"}).fill(null, 18, 42);
    drop(s);
    assert.equal(s.lines, width);
    assert.deepEqual(s.cleared, width === 1 ? [base - 1] : [base - 2, base - 1]);
    assert.equal(s.board[base - 1].filter(Boolean).length, 36);
    assert.equal(s.board[base].filter(Boolean).length, 24);
  });
}

test("reef: 1% mutation threshold is exclusive, ordinary rotations restore the original cells", () => {
  const s = emptyBoard();
  s.rng = () => 0.01;
  const before = s.active.cells;
  assert.equal(transform(s), "rotated");
  assert.deepEqual([s.active.w, s.active.h, s.active.rare], [6, 24, false]);
  for (let i = 0; i < 3; i++) assert.equal(transform(s), "rotated");
  assert.deepEqual(s.active.cells, before);
  s.rng = () => 0.009999;
  assert.equal(transform(s), "mutated");
  assert.equal(s.active.rare, true);
});

function assertConnected(p, area) {
  const remaining = new Set(p.cells.map(({x, y}) => `${x},${y}`));
  assert.equal(p.cells.length, area);
  assert.equal(remaining.size, area);
  assert.equal(Math.min(...p.cells.map(c => c.x)), 0, "mutated pieces must fit flush against the left wall");
  const todo = [p.cells[0]];
  while (todo.length) {
    const {x, y} = todo.pop();
    if (!remaining.delete(`${x},${y}`)) continue;
    todo.push({x: x-1, y}, {x: x+1, y}, {x, y: y-1}, {x, y: y+1});
  }
  assert.equal(remaining.size, 0, `${area} cells, disconnected at ${[...remaining][0]}`);
}

test("reef: jellyfish and all three ribbon widths preserve area and edge connectivity", () => {
  const shapes = [...bars.map(size => piece("I", size)), ...[..."OTJLSZ"].map(kind => piece(kind))];
  for (const p of shapes) {
    for (const rolls of [[0, 0], [0, 0.9, 0], [0, 0.9, 0.5], [0, 0.9, 0.99]]) {
      const s = emptyBoard();
      s.active = p;
      s.rng = () => rolls.shift();
      assert.equal(transform(s), "mutated");
      assertConnected(s.active, p.cells.length);
    }
  }
});

test("reef: one-cell moves respect both walls and a single occupied cell below", () => {
  const s = emptyBoard();
  assert.equal(move(s, 1, 0), true);
  assert.equal(move(s, 0, 1), true);
  assert.deepEqual([s.x, s.y], [19, 1]);
  for (let i = 0; i < 19; i++) assert.equal(move(s, -1, 0), true);
  assert.equal(move(s, -1, 0), false);
  for (let i = 0; i < 36; i++) assert.equal(move(s, 1, 0), true);
  assert.equal(move(s, 1, 0), false);
  s.board[7][59] = {kind: "J"};
  assert.equal(landing(s), 1);
  assert.equal(move(s, 0, 1), false);
  assert.equal(move(s, -1, 0), true);
  assert.equal(landing(s), HEIGHT - 6);
});

test("reef: 59 cells survive, a full 60 clears, and only rows above compact down", () => {
  const s = emptyBoard();
  const marker = {kind: "J"};
  for (const y of [HEIGHT - 2, HEIGHT - 1]) {
    s.board[y].fill(marker, 0, 18);
    s.board[y].fill(marker, 42, y === HEIGHT - 1 ? 59 : 60);
  }
  s.board[HEIGHT - 3][0] = marker;
  drop(s);
  assert.deepEqual(s.cleared, [HEIGHT - 2]);
  assert.equal(s.board.length, HEIGHT);
  assert.equal(s.board.at(-1).filter(Boolean).length, 59);
  assert.equal(s.board.at(-1)[59], null);
  assert.equal(s.board.at(-2)[0], marker);
  assert.equal(s.board.at(-3)[0], null);
});

test("reef: centered opening clears six rows for more than six single clears", () => {
  const s = create(() => 0.5);
  assert.equal(landing(s), HEIGHT - 18);
  drop(s);
  assert.deepEqual([s.lines, s.count, s.active.kind], [6, 1, "T"]);
  const single = emptyBoard();
  single.board.at(-1).fill({kind: "O"}).fill(null, 18, 42);
  drop(single);
  assert.equal(single.lines, 1);
  assert.ok(single.score > 0 && s.score > single.score * 6);
});

test("reef: gravity speeds up with level and a grounded piece locks after 500 ms", () => {
  const s = emptyBoard();
  tick(s, 115);
  assert.equal(s.y, 0);
  tick(s, 1);
  assert.equal(s.y, 1);
  s.lines = 36;
  assert.equal(level(s), 2);
  tick(s, 108);
  assert.equal(s.y, 2);
  s.y = landing(s);
  tick(s, 499);
  assert.equal(s.count, 0);
  tick(s, 1);
  assert.equal(s.count, 1);
  assert.equal(s.board.at(-1)[18].kind, "I");
});

test("reef: blocked next spawn ends the run and freezes input and scoring", () => {
  const s = emptyBoard();
  s.y = landing(s);
  s.board[0][30] = {kind: "Z"};
  drop(s);
  assert.equal(s.over, true);
  const score = s.score;
  assert.equal(move(s, 1, 0), false);
  assert.equal(transform(s), false);
  drop(s);
  tick(s, 2000);
  assert.deepEqual([s.score, s.count, s.y], [score, 1, 0]);
});
