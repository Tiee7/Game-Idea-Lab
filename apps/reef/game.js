// All positions, collisions and rows use individual cells. A tile is only a drawing aid.
export const WIDTH = 60, HEIGHT = 108, UNIT = 6;
// Stored as [width, height]. UI dimensions are described as height × width.
export const bars = [[24, 6], [24, 5], [24, 1], [25, 6], [23, 6]];
const forms = {
  I: ["IIII"], O: ["OO", "OO"], T: ["TTT", ".T."],
  J: ["J..", "JJJ"], L: ["..L", "LLL"], S: [".SS", "SS."], Z: ["ZZ.", ".ZZ"],
};
const pick = (items, rng) => items[Math.floor(rng() * items.length)];
const emptyRow = () => Array(WIDTH).fill(null);

function shape(kind, cells, modified = false) {
  const w = 1 + Math.max(...cells.map(c => c.x));
  const h = 1 + Math.max(...cells.map(c => c.y));
  // Use all exposed bottoms as an irregular piece can wrap around a ledge.
  const occupied = new Set(cells.map(c => c.y * WIDTH + c.x));
  const bottoms = cells.filter(c => !occupied.has((c.y + 1) * WIDTH + c.x));
  return { kind, cells, w, h, modified, bottoms };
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
  return shape(p.kind, p.cells.map(c => ({...c, x: p.h - 1 - c.y, y: c.x})), p.modified);
}

function connected(cells) {
  const all = new Set(cells.map(c => `${c.x},${c.y}`));
  const seen = new Set();
  const todo = [cells[0]];
  while (todo.length) {
    const {x, y} = todo.pop();
    const key = `${x},${y}`;
    if (!all.has(key) || seen.has(key)) continue;
    seen.add(key);
    todo.push({x: x - 1, y}, {x: x + 1, y}, {x, y: y - 1}, {x, y: y + 1});
  }
  return seen.size === all.size;
}

// A rare variation changes exactly one small cell at an outer edge.
// Removals are offered only when the remaining silhouette stays connected.
function mutate(p, rng) {
  const occupied = new Set(p.cells.map(c => `${c.x},${c.y}`));
  const add = [];
  for (const c of p.cells) {
    for (const [dx, dy] of [[-1,0], [1,0], [0,-1], [0,1]]) {
      const x = c.x + dx, y = c.y + dy;
      if (occupied.has(`${x},${y}`)) continue;
      if (x !== -1 && x !== p.w && y !== -1 && y !== p.h) continue;
      add.push({x, y, tile: c.tile, edge: true});
    }
  }
  const remove = p.cells.filter(c => c.x === 0 || c.x === p.w - 1 || c.y === 0 || c.y === p.h - 1)
    .filter(c => connected(p.cells.filter(other => other !== c)))
    .map(c => ({type: "remove", cell: c}));
  const options = [...add.map(cell => ({type: "add", cell})), ...remove];
  if (!options.length) return null;
  const choice = options[Math.floor(rng() * options.length)];
  let cells;
  if (choice.type === "add") {
    const minX = Math.min(0, choice.cell.x), minY = Math.min(0, choice.cell.y);
    cells = [...p.cells, choice.cell].map(c => ({...c, x: c.x - minX, y: c.y - minY}));
  } else {
    const remaining = p.cells.filter(c => c !== choice.cell);
    const minX = Math.min(...remaining.map(c => c.x));
    const minY = Math.min(...remaining.map(c => c.y));
    cells = remaining.map(c => ({...c, x: c.x - minX, y: c.y - minY}));
  }
  return shape(p.kind, cells, true);
}

function drawPiece(s) {
  if (!s.bag.length) s.bag = Object.keys(forms);
  const kind = pick(s.bag, s.rng);
  s.bag.splice(s.bag.indexOf(kind), 1);
  return piece(kind, kind === "I" ? pick(bars, s.rng) : undefined);
}

function spawn(s) {
  s.active = s.next.shift();
  s.next.push(drawPiece(s));
  s.x = Math.floor((WIDTH - s.active.w) / 2);
  s.y = s.turn = s.fall = s.rest = s.resets = 0;
  if (!fits(s, s.active, s.x, s.y)) s.over = true;
}

export function create(rng = Math.random) {
  const s = {
    board: Array.from({length: HEIGHT}, emptyRow),
    score: 0, lines: 0, count: 0, over: false, cleared: [],
    energy: 6, bombs: 0, combo: 0,
    next: [piece("I"), piece("T"), piece("L")], bag: ["Z", "J", "S", "O"], rng,
  };
  const reef = [".........J", "SS......JJ", "LSS....OOJ", "LTTT..ZOOO", "LLT...ZZII"];
  reef.forEach((row, j) => {
    [...row].forEach((kind, i) => {
      if (kind === ".") return;
      const tile = {kind};
      for (let y = 0; y < UNIT; y++) {
        s.board[HEIGHT - (reef.length - j) * UNIT + y].fill(tile, i * UNIT, (i + 1) * UNIT);
      }
    });
  });
  spawn(s);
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
  const rare = !s.active.modified && s.active.cells.length >= 2 * WIDTH && s.rng() < 0.01;
  const variation = rare ? mutate(s.active, s.rng) : null;
  const choices = variation ? [variation, rotate(s.active)] : [rotate(s.active)];
  const center = (v, oldSize, newSize, limit) =>
    Math.max(0, Math.min(limit - newSize, v + Math.floor(oldSize / 2) - Math.floor(newSize / 2)));
  for (let i = 0; i < choices.length; i++) {
    const p = choices[i];
    const x = center(s.x, s.active.w, p.w, WIDTH);
    const y = center(s.y, s.active.h, p.h, HEIGHT);
    // Allow small corrections along a wall or just before contact with the reef.
    for (const [dx, dy] of [[0,0], [-1,0], [1,0], [0,-1], [-2,0], [2,0], [0,-2]]) {
      if (fits(s, p, x + dx, y + dy)) {
        adjust(s, p, x + dx, y + dy);
        s.turn++;
        return variation && i === 0 ? "edge" : "rotated";
      }
    }
  }
  return false;
}

export const level = s => 1 + Math.floor(s.lines / 15);
export const gravityDelay = s => Math.max(26, 116 / 1.05 ** (level(s) - 1));

export const bombCost = 6;

export function buyBomb(s) {
  if (s.energy < bombCost) return false;
  s.energy -= bombCost;
  s.bombs++;
  return true;
}

function clearRows(s, rows) {
  s.cleared = rows;
  const gone = new Set(rows);
  s.board = s.board.filter((_, y) => !gone.has(y));
  while (s.board.length < HEIGHT) s.board.unshift(emptyRow());
}

function place(s) {
  const tiles = [];
  for (const {x, y, tile} of s.active.cells) {
    if (!tiles[tile]) tiles[tile] = {kind: s.active.kind};
    s.board[s.y + y][s.x + x] = tiles[tile];
  }
  const rows = [];
  let gap = WIDTH;
  for (let y = HEIGHT - 1; y >= 0; y--) {
    const row = s.board[y];
    const holes = row.reduce((n, c) => c ? n : n + 1, 0);
    gap = Math.min(gap, holes);
    if (!holes) rows.push(y);
  }
  clearRows(s, rows.reverse());
  return gap;
}

// Preview the exact effect at the ghost position, without advancing the queue.
export function forecast(s) {
  const trial = {...s, board: s.board.map(r => r.slice()), y: landing(s)};
  const gap = place(trial);
  return {rows: trial.cleared, gap};
}

function lock(s) {
  place(s);
  const n = s.cleared.length;
  s.combo = n ? s.combo + 1 : 0;
  s.energy = Math.min(12, s.energy + 1 + Math.floor(n / 3));
  s.score += 10 + 10 * n * (n + 1) * level(s) + 50 * n * (s.combo - 1);
  s.lines += n;
  s.count++;
  spawn(s);
}

export function drop(s) {
  if (s.over) return;
  s.y = landing(s);
  lock(s);
}

function rehome(s, x, y) {
  const maxX = WIDTH - s.active.w, maxY = HEIGHT - s.active.h;
  const originX = Math.max(0, Math.min(maxX, x));
  const originY = Math.max(0, Math.min(maxY, y));
  const maxDistance = maxX + maxY;
  for (let distance = 0; distance <= maxDistance; distance++) {
    for (let dy = -distance; dy <= distance; dy++) {
      const dx = distance - Math.abs(dy);
      for (const offsetX of dx ? [-dx, dx] : [0]) {
        const nextX = originX + offsetX, nextY = originY + dy;
        if (fits(s, s.active, nextX, nextY)) {
          s.x = nextX;
          s.y = nextY;
          return true;
        }
      }
    }
  }
  return false;
}

// A bomb cuts out the lowest 18 rows and compacts everything above them down.
// It can clear a top-out spawn, so buying and using one remains possible after game over.
export function useBomb(s) {
  if (s.bombs < 1) return false;
  s.bombs--;
  s.board = [...Array.from({length: 18}, emptyRow), ...s.board.slice(0, HEIGHT - 18)];
  s.cleared = Array.from({length: 18}, (_, i) => HEIGHT - 18 + i);
  s.score += 10 + 10 * 18 * 19 * level(s);
  s.lines += 18;
  s.combo = 0;
  s.fall = s.rest = 0;
  s.over = !rehome(s, s.x, s.y);
  return true;
}

// Milliseconds. One gravity step is one cell even at high levels.
export function tick(s, ms) {
  if (s.over) return;
  const delay = gravityDelay(s);
  s.fall += ms;
  while (s.fall >= delay) {
    s.fall -= delay;
    if (canDescend(s, s.y)) s.y++;
  }
  if (canDescend(s, s.y)) s.rest = 0;
  else if ((s.rest += ms) >= 500) lock(s);
}
