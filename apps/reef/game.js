// All positions, collisions and rows use individual cells. A tile is only a drawing aid.
export const WIDTH = 60, HEIGHT = 108, UNIT = 6;
export const bars = [[24, 6], [23, 6], [22, 6], [24, 5], [24, 3], [24, 4], [1, 24], [2, 24]];
const forms = {
  I: ["IIII"], O: ["OO", "OO"], T: ["TTT", ".T."],
  J: ["J..", "JJJ"], L: ["..L", "LLL"], S: [".SS", "SS."], Z: ["ZZ.", ".ZZ"],
};
const pick = (items, rng) => items[Math.floor(rng() * items.length)];
const emptyRow = () => Array(WIDTH).fill(null);

function shape(kind, cells, rare = false) {
  const w = 1 + Math.max(...cells.map(c => c.x));
  const h = 1 + Math.max(...cells.map(c => c.y));
  // Use all exposed bottoms as an irregular piece can wrap around a ledge.
  const occupied = new Set(cells.map(c => c.y * WIDTH + c.x));
  const bottoms = cells.filter(c => !occupied.has((c.y + 1) * WIDTH + c.x));
  return { kind, cells, w, h, rare, bottoms };
}

export function piece(kind, size = bars[0]) {
  const cells = [];
  const pattern = forms[kind];
  const [w, h] = kind === "I" ? size : [pattern[0].length * UNIT, pattern.length * UNIT];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = Math.floor(x / UNIT), b = Math.floor(y / UNIT);
      if (kind === "I" || pattern[b][a] !== ".") cells.push({ x, y, tile: b * 4 + a });
    }
  }
  return shape(kind, cells);
}

function rotate(p) {
  return shape(p.kind, p.cells.map(({x, y, tile}) => ({x: p.h - 1 - y, y: x, tile})), p.rare);
}

// Grow a jellyfish or a zigzag ribbon from the exact area of the incoming piece.
// Each new cell touches the previous row or an immediate neighbour.
function mutate(p, rng) {
  const cells = [];
  const area = p.cells.length;
  const add = (x, y) => cells.push({ x, y, tile: 0 });
  if (rng() < 0.5) {
    // Reserve space for the arms even on the 24- and 48-cell bars.
    const bell = area === 24 ? [4, 6, 6]
      : area === 48 ? [4, 8, 10, 10]
      : [6, 10, 14, 14, 14];
    if (area >= 100) bell.push(14, 14);
    const span = bell[bell.length - 1];
    bell.forEach((width, y) => {
      for (let i = 0; i < width; i++) add((span - width) / 2 + i, y);
    });
    const arms = [];
    for (let x = 0; x < span; x += 4) arms.push(x, x + 1);
    for (let i = 0; cells.length < area; i++) {
      add(arms[i % arms.length], bell.length + Math.floor(i / arms.length));
    }
  } else {
    const width = pick([7, 8, 9], rng);
    for (let i = 0; i < area; i++) {
      const y = Math.floor(i / width);
      const offset = Math.abs(4 - y % 8);
      const tail = i === area - 1 && i % width === 0;
      add(tail ? Math.max(offset, Math.abs(4 - (y - 1) % 8)) : offset + i % width, y);
    }
    // Short ribbons may end before the first bend reaches x = 0.
    const left = Math.min(...cells.map(c => c.x));
    for (const c of cells) c.x -= left;
  }
  return shape(p.kind, cells, true);
}

function drawPiece(s) {
  if (s.dive) return piece(s.dive.queue[s.cursor++ % s.dive.queue.length]);
  if (!s.bag.length) s.bag = Object.keys(forms);
  const kind = pick(s.bag, s.rng);
  s.bag.splice(s.bag.indexOf(kind), 1);
  return piece(kind, kind === "I" ? pick(bars, s.rng) : undefined);
}

function spawn(s) {
  s.active = s.next.shift();
  s.next.push(drawPiece(s));
  s.x = Math.floor((WIDTH - s.active.w) / 2);
  s.y = s.turn = s.fall = s.rest = s.resets = s.frozen = 0;
  s.used = "";
  if (!fits(s, s.active, s.x, s.y)) s.over = true;
}

export function create(rng = Math.random, dive = null) {
  const s = {
    board: Array.from({length: HEIGHT}, emptyRow),
    score: 0, lines: 0, count: 0, over: false, cleared: [],
    energy: 6, items: 0, combo: 0, misses: 0, dive, cursor: 0, pearls: [], won: false, history: [],
    next: [piece("I"), piece("T"), piece("L")], bag: ["Z", "J", "S", "O"], rng,
  };
  const reef = dive ? dive.reef : [".........J", "SS......JJ", "LSS....OOJ", "LTTT..ZOOO", "LLT...ZZII"];
  reef.forEach((row, j) => {
    [...row].forEach((kind, i) => {
      if (kind === ".") return;
      const tile = {kind};
      for (let y = 0; y < UNIT; y++) {
        s.board[HEIGHT - (reef.length - j) * UNIT + y].fill(tile, i * UNIT, (i + 1) * UNIT);
      }
    });
  });
  if (dive) {
    s.next = Array.from({length: 3}, () => drawPiece(s));
    s.pearls = dive.pearls.map(([col, row]) => ({
      x: col * UNIT + 3, y: HEIGHT - (reef.length - row) * UNIT + 3,
    }));
  }
  spawn(s);
  if (dive) remember(s);
  return s;
}

function fits(s, p, x, y) {
  return x >= 0 && y >= 0 && x + p.w <= WIDTH && y + p.h <= HEIGHT &&
    p.cells.every(c => !s.board[y + c.y][x + c.x]);
}

function canDescend(s, y) {
  return y + s.active.h < HEIGHT && s.active.bottoms.every(c => !s.board[y + c.y + 1][s.x + c.x]);
}

export function landing(s) {
  let y = s.y;
  while (canDescend(s, y)) y++;
  return y;
}

function adjust(s, p, x, y) {
  if (s.rest > 0 && s.resets < 8) {
    s.resets++;
    s.rest = 0;
  }
  s.active = p;
  s.x = x;
  s.y = y;
}

export function move(s, dx, dy) {
  if (s.over || !fits(s, s.active, s.x + dx, s.y + dy)) return false;
  adjust(s, s.active, s.x + dx, s.y + dy);
  return true;
}

export function transform(s) {
  if (s.over) return false;
  const rare = !s.dive && s.rng() < 0.01;
  const p = rare ? mutate(s.active, s.rng) : rotate(s.active);
  const center = (v, oldSize, newSize, limit) =>
    Math.max(0, Math.min(limit - newSize, v + Math.floor(oldSize / 2) - Math.floor(newSize / 2)));
  const x = center(s.x, s.active.w, p.w, WIDTH);
  const y = center(s.y, s.active.h, p.h, HEIGHT);
  // Allow small corrections along a wall or just before contact with the reef.
  for (const [dx, dy] of [[0,0], [-1,0], [1,0], [0,-1], [-2,0], [2,0], [0,-2]]) {
    if (fits(s, p, x + dx, y + dy)) {
      adjust(s, p, x + dx, y + dy);
      s.turn++;
      return rare ? "mutated" : "rotated";
    }
  }
  return false;
}

export const level = s => 1 + Math.floor(s.lines / 36);

export const costs = {swap: 2, freeze: 3, patch: 5, tide: 8};

export function useItem(s, id) {
  const cost = costs[id];
  if (s.over || s.used || !Number.isInteger(cost) || s.energy < cost) return false;
  if (id === "swap") {
    const next = s.next[0];
    const x = Math.max(0, Math.min(WIDTH - next.w, s.x + Math.floor((s.active.w - next.w) / 2)));
    if (!fits(s, next, x, s.y)) return false;
    s.next[0] = s.active;
    s.active = next;
    s.x = x;
    s.turn = s.rest = 0;
  }
  if (id === "freeze") {
    if (s.dive) return false;
    s.frozen = 8000;
  }
  s.items++;
  s.energy -= cost;
  s.used = id;
  return true;
}

// Snapshots are taken at the start of a dive turn, before spending energy.
// Share immutable pieces and tiles but never mutable row, queue or pearl arrays.
function remember(s) {
  s.history.push({...s, history: null, board: s.board.map(r => r.slice()),
    next: s.next.slice(), pearls: s.pearls.map(p => ({...p}))});
}

export function undo(s) {
  if (!s.dive || s.won) return false;
  const initial = s.history[0];
  if (!s.count && !s.used && !s.turn && s.y === initial.y && s.x === initial.x) return false;
  const index = Math.max(0, s.count - 1);
  const snapshot = s.history[index];
  s.history.length = index;
  Object.assign(s, snapshot, {history: s.history});
  remember(s);
  return true;
}

function settle(s) {
  for (let x = 0; x < WIDTH; x++) {
    let end = HEIGHT;
    for (let y = HEIGHT - 1; y >= 0; y--) {
      const tile = s.board[y][x];
      if (!tile) continue;
      s.board[--end][x] = tile;
      const pearl = s.pearls.find(p => p.x === x && p.y === y);
      if (pearl) pearl.y = end;
    }
    while (end) s.board[--end][x] = null;
  }
}

function clearRows(s, rows) {
  s.cleared = rows;
  const gone = new Set(rows);
  s.board = s.board.filter((_, y) => !gone.has(y));
  while (s.board.length < HEIGHT) s.board.unshift(emptyRow());
  s.pearls = s.pearls.filter(p => !gone.has(p.y));
  for (const p of s.pearls) p.y += rows.filter(y => y > p.y).length;
}

function place(s) {
  const tiles = [];
  for (const {x, y, tile} of s.active.cells) {
    if (!tiles[tile]) tiles[tile] = {kind: s.active.kind};
    s.board[s.y + y][s.x + x] = tiles[tile];
  }
  if (s.used === "tide") settle(s);
  const rows = [];
  let patches = s.used === "patch" ? 6 : 0;
  let gap = WIDTH;
  for (let y = HEIGHT - 1; y >= 0; y--) {
    const row = s.board[y];
    const holes = row.reduce((n, c) => c ? n : n + 1, 0);
    gap = Math.min(gap, holes);
    if (!holes) rows.push(y);
    else if (patches && holes <= UNIT) {
      rows.push(y);
      patches--;
    }
  }
  clearRows(s, rows.reverse());
  return gap;
}

// Preview the exact effect at the ghost position, without advancing the queue.
export function forecast(s, item = s.used) {
  const trial = {...s, board: s.board.map(r => r.slice()), pearls: s.pearls.map(p => ({...p})),
    used: item, y: landing(s)};
  const gap = place(trial);
  return {rows: trial.cleared, gap, pearls: s.pearls.length - trial.pearls.length};
}

function lock(s) {
  place(s);
  const n = s.cleared.length;
  s.combo = n ? s.combo + 1 : 0;
  s.misses = n ? 0 : s.misses + 1;
  s.energy = Math.min(12, s.energy + 1 + Math.floor(n / 3));
  s.score += 10 + 10 * n * (n + 1) * level(s) + 50 * n * (s.combo - 1);
  s.lines += n;
  s.count++;
  if (s.dive) {
    s.won = s.pearls.length === 0;
    if (s.won || s.count >= s.dive.limit) {
      s.over = true;
      return;
    }
  }
  spawn(s);
  if (s.dive && !s.over) remember(s);
}

// A rescue earns neither score nor energy. Even a blocked spawn can try again.
// Carry the active piece down with the rows below it, or retry from the surface.
export function rescue(s, rows) {
  if (s.dive || !rows.length) return false;
  clearRows(s, rows);
  s.combo = s.misses = s.rest = s.fall = 0;
  const y = s.y + rows.filter(r => r >= s.y + s.active.h).length;
  if (!s.over && fits(s, s.active, s.x, y)) s.y = y;
  else if (s.over || !fits(s, s.active, s.x, s.y)) s.y = 0;
  s.over = !fits(s, s.active, s.x, s.y);
  return true;
}

export function drop(s) {
  if (s.over) return;
  s.y = landing(s);
  lock(s);
}

// Milliseconds. One gravity step is one cell even at high levels.
export function tick(s, ms) {
  if (s.over || s.dive) return;
  if (s.frozen) {
    const frozen = Math.min(ms, s.frozen);
    s.frozen -= frozen;
    ms -= frozen;
    if (!ms) return;
  }
  const delay = Math.max(26, 116 - (level(s) - 1) * 8);
  s.fall += ms;
  while (s.fall >= delay) {
    s.fall -= delay;
    if (canDescend(s, s.y)) s.y++;
  }
  if (canDescend(s, s.y)) s.rest = 0;
  else if ((s.rest += ms) >= 500) lock(s);
}
