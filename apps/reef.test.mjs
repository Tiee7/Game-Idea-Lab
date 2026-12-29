import { test } from "node:test";
import assert from "node:assert/strict";
import { WIDTH, HEIGHT, UNIT, bars, create, piece, move, transform, landing, drop, tick, level, useItem, forecast } from "./reef/game.js";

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

for (const width of [1]) {
  test(`reef: rotating the vertical ${width}×24 bar clears exactly ${width} row`, () => {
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
    assert.equal(s.energy, 8, "two locks, fewer than three rows cleared");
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

test("reef: rare silhouettes keep their area, stay connected, and clear a full landing row", () => {
  const shapes = [...bars.filter(([w, h]) => w * h >= 2 * WIDTH).map(size => piece("I", size)),
    ...[..."OTJLSZ"].map(kind => piece(kind))];
  for (const p of shapes) {
    for (const roll of [0, 0.99]) {
      const s = emptyBoard();
      s.active = p;
      let calls = 0;
      s.rng = () => calls++ === 0 ? 0 : roll;
      assert.equal(transform(s), "mutated");
      assertConnected(s.active, p.cells.length);
      assert.deepEqual([s.active.w, s.active.h], [WIDTH, 3]);
      for (let y = 0; y < s.active.h; y++) {
        const xs = s.active.cells.filter(c => c.y === y).map(c => c.x).sort((a, b) => a - b);
        assert.equal(xs.at(-1) - xs[0] + 1, xs.length, `row ${y} has no enclosed gaps`);
      }
      assert.equal(s.active.cells.filter(c => c.y === s.active.h - 1).length, WIDTH,
        "the bottom edge spans every board column");
      s.rng = () => 0.5;
      drop(s);
      assert.equal(s.lines, 1);
      assert.equal(s.over, false);
    }
  }
});

test("reef: the 1×24 bar stays ordinary and a blocked rare shape falls back to rotation", () => {
  const small = emptyBoard();
  small.active = piece("I", [24, 1]);
  small.rng = () => 0;
  assert.equal(transform(small), "rotated");
  assert.deepEqual([small.active.w, small.active.h, small.active.rare], [1, 24, false]);

  const blocked = emptyBoard();
  for (let y = 2; y <= 4; y++) blocked.board[y][0] = {kind: "O"};
  blocked.rng = () => 0;
  assert.equal(transform(blocked), "rotated");
  assert.deepEqual([blocked.active.w, blocked.active.h, blocked.active.rare], [6, 24, false]);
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
  s.pearls = [{x: 0, y: HEIGHT - 3}, {x: 1, y: HEIGHT - 2}, {x: 2, y: HEIGHT - 1}];
  drop(s);
  assert.deepEqual(s.cleared, [HEIGHT - 2]);
  assert.deepEqual(s.pearls.map(({x, y}) => [x, y]).sort(), [[0, HEIGHT - 2], [2, HEIGHT - 1]]);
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

test("reef: unknown, unaffordable and post-game items cost nothing and leave the slot free", () => {
  const s = emptyBoard();
  assert.deepEqual([s.energy, s.used], [6, ""]);
  for (const id of ["", "unknown", "toString"]) assert.equal(useItem(s, id), false);
  assert.deepEqual([s.energy, s.used], [6, ""]);
  for (const [id, cost] of Object.entries({swap: 2, freeze: 3, patch: 5, tide: 8})) {
    s.energy = cost - 1;
    assert.equal(useItem(s, id), false);
    assert.deepEqual([s.energy, s.used], [cost - 1, ""]);
  }
  s.over = true;
  s.energy = 12;
  for (const id of ["swap", "freeze", "patch", "tide"]) assert.equal(useItem(s, id), false);
  assert.deepEqual([s.energy, s.used], [12, ""]);
});

test("reef: swap rejects a blocked T, then exchanges just the first preview once per piece", () => {
  const s = emptyBoard();
  const original = s.active;
  const [first, ...rest] = s.next;
  s.board[6].fill({kind: "O"});
  assert.equal(useItem(s, "swap"), false);
  assert.deepEqual([s.active, ...s.next], [original, first, ...rest]);
  assert.deepEqual([s.energy, s.used], [6, ""]);
  s.board[6].fill(null);
  assert.equal(useItem(s, "swap"), true);
  assert.deepEqual([s.active, ...s.next], [first, original, ...rest]);
  assert.equal(useItem(s, "swap"), false);
  assert.equal(useItem(s, "freeze"), false);
  assert.deepEqual([s.energy, s.used], [4, "swap"]);
  drop(s);
  assert.deepEqual([s.active, s.energy, s.used], [original, 5, ""]);
  assert.equal(useItem(s, "freeze"), true);
});

test("reef: freeze suspends gravity for eight seconds but does not renew the item slot", () => {
  const s = emptyBoard();
  assert.equal(useItem(s, "freeze"), true);
  assert.deepEqual([s.energy, s.used, s.frozen], [3, "freeze", 8000]);
  tick(s, 7999);
  assert.deepEqual([s.y, s.frozen], [0, 1]);
  tick(s, 1);
  assert.deepEqual([s.y, s.frozen], [0, 0]);
  tick(s, 116);
  assert.equal(s.y, 1);
  assert.equal(useItem(s, "freeze"), false);
});

test("reef: frozen pieces can move, turn and drop, but never lock automatically", () => {
  const s = emptyBoard();
  assert.equal(useItem(s, "freeze"), true);
  assert.equal(move(s, -1, 0), true);
  assert.equal(move(s, 0, 1), true);
  assert.equal(transform(s), "rotated");
  s.y = landing(s);
  tick(s, 1500);
  assert.equal(s.count, 0);
  drop(s);
  assert.deepEqual([s.count, s.frozen, s.used], [1, 0, ""]);
  tick(s, 116);
  assert.equal(s.y, 1);
});

test("reef: patch selects the lowest six eligible rows and skips a seven-cell gap", () => {
  const s = emptyBoard();
  [7, 1, 2, 3, 4, 5, 6, 1].forEach((gap, i) => s.board.at(-1 - i).fill({kind: "O"}, gap));
  assert.equal(useItem(s, "patch"), true);
  assert.deepEqual([s.energy, s.used, s.lines], [1, "patch", 0]);
  drop(s);
  assert.deepEqual(s.cleared, [101, 102, 103, 104, 105, 106]);
  assert.equal(s.board.at(-1).filter(Boolean).length, 53);
  assert.equal(s.board.at(-2).filter(Boolean).length, 59);
  assert.deepEqual([s.energy, s.used], [4, ""]);
});

test("reef: patch counts gaps after placement, including scattered holes", () => {
  const s = emptyBoard();
  const row = s.board.at(-1);
  row.fill({kind: "J"}).fill(null, 18, 42);
  for (const x of [0, 2, 7, 42, 54, 59]) row[x] = null;
  assert.equal(useItem(s, "patch"), true);
  assert.equal(row.filter(Boolean).length, 30);
  drop(s);
  assert.deepEqual(s.cleared, [HEIGHT - 1]);
  assert.equal(s.board.at(-1).filter(Boolean).length, 24);
});

test("reef: tide settles each column including the new piece and carries pearls through the clear", () => {
  const s = emptyBoard();
  s.energy = 8;
  s.board[70].fill({kind: "J"}).fill(null, 18, 42);
  s.board[50][0] = {kind: "T"};
  s.board[40][1] = {kind: "S"};
  s.board[60][1] = {kind: "Z"};
  s.board[90][25] = {kind: "O"};
  s.pearls = [{x: 0, y: 50}, {x: 1, y: 40}, {x: 2, y: 70}];
  assert.equal(useItem(s, "tide"), true);
  assert.deepEqual([s.energy, s.used], [0, "tide"]);
  assert.equal(landing(s), 84);
  drop(s);
  assert.deepEqual(s.cleared, [HEIGHT - 1]);
  assert.deepEqual(s.pearls.map(({x, y}) => [x, y]).sort(), [[0, HEIGHT - 1], [1, HEIGHT - 2]]);
  assert.equal(s.board.at(-1)[0].kind, "T");
  assert.equal(s.board.at(-1)[1].kind, "Z");
  assert.equal(s.board.at(-2)[1].kind, "S");
  assert.equal(s.board.at(-6)[25].kind, "I");
  assert.equal(s.board.at(-6)[24], null);
  assert.equal(s.board.at(-5)[24].kind, "I");
  assert.deepEqual([s.energy, s.used], [1, ""]);
});

test("reef: consecutive clears multiply the row bonus, energy caps at 12 and a miss breaks the combo", () => {
  const s = emptyBoard();
  for (const row of s.board.slice(-18)) row.fill({kind: "O"}).fill(null, 18, 42);
  s.next = [piece("I"), piece("I"), piece("I")];
  assert.equal(s.combo, 0);
  for (const [combo, gain, energy] of [[1, 430, 9], [2, 730, 12], [3, 1030, 12]]) {
    const before = s.score;
    drop(s);
    assert.deepEqual([s.combo, s.score - before, s.energy], [combo, gain, energy]);
  }
  const before = s.score;
  drop(s);
  assert.deepEqual([s.combo, s.score - before, s.energy], [0, 10, 12]);
});

test("reef: forecast highlights the actual rows and pearls without spending a piece", () => {
  for (const item of ["", "patch", "tide"]) {
    const s = create(() => 0.5);
    s.energy = 12;
    s.pearls = [{x: 0, y: 92}];
    move(s, 1, 0);
    const before = structuredClone({...s, rng: null});
    const plan = forecast(s, item);
    assert.deepEqual({...s, rng: null}, before);
    if (item) useItem(s, item);
    drop(s);
    assert.deepEqual(plan.rows, s.cleared);
    assert.equal(plan.pearls, 1 - s.pearls.length);
    if (!item) assert.equal(plan.gap, 60 - Math.max(...s.board.map(row => row.filter(Boolean).length)));
  }
});
