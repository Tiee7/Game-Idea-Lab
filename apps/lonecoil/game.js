export const levels = [
  {
    size: 5,
    turns: 16,
    path: [[1, 2], [1, 1], [2, 1], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3]],
    hazards: [[0, 0], [4, 0]],
    decoys: [[0, 3], [4, 2]],
    groups: [[0, 1, 2, 3], [4, 5, 6, 7]],
  },
  {
    size: 7,
    turns: 21,
    path: [[1, 3], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [5, 3], [5, 4], [4, 4], [3, 4], [2, 4], [1, 4]],
    hazards: [[0, 0], [6, 0], [0, 6]],
    decoys: [[0, 2], [6, 4], [4, 0], [6, 6]],
    groups: [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11]],
  },
  {
    size: 9,
    turns: 26,
    path: [[1, 4], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [7, 4], [7, 5], [6, 5], [5, 5], [4, 5], [3, 5], [2, 5], [1, 5]],
    hazards: [[0, 0], [8, 0], [0, 8], [8, 8]],
    decoys: [[0, 3], [8, 5], [3, 0], [5, 8], [0, 6], [8, 2]],
    groups: [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 14, 15]],
  },
];

export const operators = [
  { id: 0, name: "勘察员", role: "scan", color: "cyan" },
  { id: 1, name: "管网技师", role: "fitter", color: "amber" },
  { id: 2, name: "炉心守卫", role: "guard", color: "pale" },
];

const deltas = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const key = (x, y) => `${x},${y}`;
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const inBounds = (s, x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < s.size && y < s.size;
const adjacent = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;

function rand(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}

function basePorts(shape, rotation) {
  const raw = shape === "straight" ? [0, 2] : [0, 1];
  return raw.map((d) => (d + rotation) % 4);
}

function correctOrientation(prev, at, next, shape) {
  const directions = (from, to) => {
    const dx = to[0] - from[0], dy = to[1] - from[1];
    return dy === -1 ? 0 : dx === 1 ? 1 : dy === 1 ? 2 : 3;
  };
  const need = [directions(at, prev), directions(at, next)].sort();
  for (let rotation = 0; rotation < 4; rotation++) {
    if (basePorts(shape, rotation).sort().join() === need.join()) return rotation;
  }
  throw new Error(`No pipe orientation for ${key(...at)}`);
}

function makeTile(x, y, kind = "empty") {
  return {
    x, y, kind, seen: false, clue: 0, required: false, group: -1,
    shape: null, rotation: 0, solution: 0, shell: false,
  };
}

function makeSector(s, sector) {
  const level = levels[sector];
  const { size, path } = level;
  s.sector = sector;
  s.size = size;
  s.path = path.map((p) => [...p]);
  s.groups = level.groups.map((group) => [...group]);
  s.turns = level.turns;
  s.remaining = level.turns;
  s.active = 0;
  s.cycle = 0;
  s.brace = 0;
  s.team = { x: 0, y: Math.floor(size / 2) };
  s.tiles = Array.from({ length: size * size }, (_, i) => makeTile(i % size, Math.floor(i / size)));
  const pathKeys = new Set(path.map(([x, y]) => key(x, y)));
  for (const [x, y] of level.hazards) {
    const tile = s.tiles[y * size + x];
    tile.kind = "hazard";
  }
  for (const [x, y] of level.decoys) {
    const tile = s.tiles[y * size + x];
    if (!pathKeys.has(key(x, y)) && tile.kind !== "hazard") {
      tile.kind = "pipe";
      tile.shape = rand(s) < 0.45 ? "straight" : "elbow";
      tile.rotation = Math.floor(rand(s) * 4);
      tile.solution = tile.rotation;
    }
  }
  for (let i = 0; i < path.length; i++) {
    const [x, y] = path[i];
    const prev = path[(i + path.length - 1) % path.length];
    const next = path[(i + 1) % path.length];
    const inDir = prev[0] - x, inRow = prev[1] - y;
    const outDir = next[0] - x, outRow = next[1] - y;
    const straight = inDir === -outDir && inRow === -outRow;
    const tile = s.tiles[y * size + x];
    tile.kind = "pipe";
    tile.required = true;
    tile.group = Math.floor(i / 4);
    tile.shape = straight ? "straight" : "elbow";
    tile.solution = correctOrientation(prev, [x, y], next, tile.shape);
    // Every four-piece run can be corrected with one coordinated crane turn.
    // Alternating offsets make clockwise vs counterclockwise a meaningful choice.
    const offset = tile.group % 2 === 0 ? 1 : 3;
    tile.rotation = (tile.solution + offset) % 4;
  }
  for (const tile of s.tiles) {
    if (tile.kind !== "hazard") continue;
    let count = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const x = tile.x + dx, y = tile.y + dy;
      if (inBounds(s, x, y) && s.tiles[y * size + x].kind === "hazard") count++;
    }
    tile.clue = count;
  }
  for (const tile of s.tiles) {
    if (tile.kind === "hazard") {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const x = tile.x + dx, y = tile.y + dy;
        if (inBounds(s, x, y) && s.tiles[y * size + x].kind !== "hazard") s.tiles[y * size + x].clue++;
      }
    }
  }
  s.tiles[s.team.y * size + s.team.x].seen = true;
  s.tiles[s.path[0][1] * size + s.path[0][0]].seen = true;
  s.lastAction = "巡检小队抵达外侧气闸。先扫描，再决定怎样接合四枚减压阀。";
  s.groupSelection = [];
  s.selected = [Math.min(3, Math.floor(size / 2)), s.team.y];
}

export function create(seed = Date.now()) {
  const s = {
    seed: seed >>> 0,
    phase: "ready",
    sector: 0,
    core: { hp: 4, maxHp: 4, shield: 0, maxShield: 2 },
    totalActions: 0,
    completed: 0,
    selected: null,
    lastAction: "",
    groupSelection: [],
    failure: "",
    flash: 0,
  };
  makeSector(s, 0);
  s.phase = "ready";
  return s;
}

export function start(s) {
  if (s.phase !== "ready") return false;
  s.phase = "live";
  s.lastAction = "第一庭已展开。勘察员先扫描邻近管段。";
  return true;
}

export function tileAt(s, x, y) {
  return inBounds(s, x, y) ? s.tiles[y * s.size + x] : null;
}

export function neighbors(s, x, y) {
  return deltas.map(([dx, dy]) => [x + dx, y + dy]).filter(([nx, ny]) => inBounds(s, nx, ny));
}

function updateLoop(s) {
  const pipes = s.tiles.filter((tile) => tile.kind === "pipe");
  const byPosition = new Map(pipes.map((tile) => [key(tile.x, tile.y), tile]));
  const connections = new Map(pipes.map((tile) => [key(tile.x, tile.y), []]));
  for (const tile of pipes) {
    const ports = basePorts(tile.shape, tile.rotation);
    for (const dir of ports) {
      const [dx, dy] = deltas[dir];
      const other = byPosition.get(key(tile.x + dx, tile.y + dy));
      if (!other) continue;
      const reciprocal = (dir + 2) % 4;
      if (basePorts(other.shape, other.rotation).includes(reciprocal)) connections.get(key(tile.x, tile.y)).push(other);
    }
  }
  const required = s.tiles.filter((tile) => tile.required);
  if (!required.length || required.some((tile) => connections.get(key(tile.x, tile.y)).length !== 2)) return false;
  const seen = new Set();
  const queue = [required[0]];
  while (queue.length) {
    const tile = queue.pop();
    const k = key(tile.x, tile.y);
    if (seen.has(k)) continue;
    seen.add(k);
    for (const next of connections.get(k)) queue.push(next);
  }
  return seen.size === required.length && required.every((tile) => seen.has(key(tile.x, tile.y)));
}

export function loopClosed(s) {
  return updateLoop(s);
}

function cycleEnd(s) {
  if (s.phase !== "live" || s.active !== 0) return;
  s.cycle++;
  if (s.core.shield > 0) {
    s.core.shield--;
    s.lastAction += " 炉心护壳吸收了本轮压力。";
  } else {
    s.core.hp--;
    s.lastAction += ` 炉压回冲，炉心耐久 ${s.core.hp}/${s.core.maxHp}。`;
  }
  if (s.core.hp <= 0) {
    s.phase = "lost";
    s.failure = "炉心压力耗尽。";
  }
}

function commit(s, message) {
  if (s.phase !== "live") return false;
  s.remaining--;
  s.totalActions++;
  s.lastAction = message;
  s.active = (s.active + 1) % operators.length;
  if (s.remaining <= 0) {
    s.phase = "lost";
    s.failure = "本庭的班次预算已经用完。";
    s.lastAction = s.failure;
    return true;
  }
  cycleEnd(s);
  return true;
}

function maybeComplete(s) {
  if (s.phase !== "live") return false;
  if (!loopClosed(s)) return false;
  s.completed++;
  s.phase = s.sector === levels.length - 1 ? "won" : "sector-clear";
  s.lastAction = s.phase === "won"
    ? "三庭减压闭环全部接通，炉心稳定。"
    : `第 ${s.sector + 1} 庭单环闭合。边界扩到 ${levels[s.sector + 1].size} × ${levels[s.sector + 1].size}。`;
  return true;
}

export function move(s, x, y) {
  if (s.phase !== "live" || !inBounds(s, x, y) || Math.abs(x - s.team.x) + Math.abs(y - s.team.y) !== 1) return false;
  const tile = tileAt(s, x, y);
  if (tile.kind === "hazard") {
    s.team = { x, y };
    tile.seen = true;
    s.phase = "lost";
    s.failure = `小队踏入 ${x + 1},${y + 1} 的隐藏泄压孔，任务立即终止。`;
    s.lastAction = s.failure;
    s.remaining--;
    s.totalActions++;
    return true;
  }
  s.team = { x, y };
  tile.seen = true;
  commit(s, `三名操作员整组移动到 ${x + 1},${y + 1}。`);
  return true;
}

export function scan(s, x, y) {
  if (s.phase !== "live" || operators[s.active].role !== "scan" || !inBounds(s, x, y)) return false;
  if (Math.max(Math.abs(x - s.team.x), Math.abs(y - s.team.y)) > 3) return false;
  const found = [];
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const tile = tileAt(s, x + dx, y + dy);
    if (tile && !tile.seen) {
      tile.seen = true;
      found.push(tile);
    }
  }
  if (!found.length) return false;
  const pipes = found.filter((tile) => tile.kind === "pipe").length;
  const vents = found.filter((tile) => tile.kind === "hazard").length;
  commit(s, `冷测揭开 ${found.length} 格 · ${pipes} 段管件、${vents} 个危险孔。`);
  return true;
}

function withinToolReach(s, tile) {
  return Math.max(Math.abs(tile.x - s.team.x), Math.abs(tile.y - s.team.y)) <= 3;
}

export function rotateTile(s, x, y, direction = 1) {
  if (s.phase !== "live" || operators[s.active].role !== "fitter" || ![-1, 1].includes(direction)) return false;
  const tile = tileAt(s, x, y);
  if (!tile || tile.kind !== "pipe" || !tile.seen || !withinToolReach(s, tile)) return false;
  tile.rotation = (tile.rotation + direction + 4) % 4;
  commit(s, `${tile.required ? "环线" : "旁路"}管件 ${x + 1},${y + 1} 转向 ${direction > 0 ? "顺时针" : "逆时针"}。`);
  maybeComplete(s);
  return true;
}

function contiguous(s, coords) {
  const wanted = new Set(coords.map(([x, y]) => key(x, y)));
  const queue = [coords[0]];
  const seen = new Set();
  while (queue.length) {
    const [x, y] = queue.pop();
    const k = key(x, y);
    if (seen.has(k)) continue;
    seen.add(k);
    for (const [nx, ny] of neighbors(s, x, y)) if (wanted.has(key(nx, ny))) queue.push([nx, ny]);
  }
  return seen.size === coords.length;
}

export function rotateGroup(s, coords, direction = 1) {
  if (s.phase !== "live" || operators[s.active].role !== "fitter" || ![-1, 1].includes(direction)) return false;
  if (!Array.isArray(coords) || coords.length < 2 || coords.length > 4) return false;
  if (coords.some((coord) => !Array.isArray(coord) || coord.length !== 2 || !coord.every(Number.isInteger))) return false;
  const canonical = [...new Map(coords.map(([x, y]) => [key(x, y), [x, y]])).values()];
  if (canonical.length !== coords.length || !contiguous(s, canonical)) return false;
  const tiles = canonical.map(([x, y]) => tileAt(s, x, y));
  if (tiles.some((tile) => !tile || tile.kind !== "pipe" || !tile.seen || !withinToolReach(s, tile))) return false;
  for (const tile of tiles) tile.rotation = (tile.rotation + direction + 4) % 4;
  commit(s, `成组转向：${tiles.length} 段关联管件一起${direction > 0 ? "顺" : "逆"}转。`);
  s.groupSelection = [];
  maybeComplete(s);
  return true;
}

export function brace(s) {
  if (s.phase !== "live" || operators[s.active].role !== "guard" || s.core.shield >= s.core.maxShield) return false;
  s.core.shield++;
  commit(s, `炉心守卫加装一层护壳 · ${s.core.shield}/${s.core.maxShield}。`);
  return true;
}

export function advanceSector(s) {
  if (s.phase !== "sector-clear" || s.sector >= levels.length - 1) return false;
  const next = s.sector + 1;
  makeSector(s, next);
  s.phase = "live";
  s.lastAction = `边界扩张到 ${s.size} × ${s.size}；新的四段闭环需要重新勘察。`;
  return true;
}

export function pause(s) {
  if (s.phase === "live") s.phase = "paused";
  else if (s.phase === "paused") s.phase = "live";
  else return false;
  return true;
}

export function reset(seed) {
  return create(seed);
}

export function safeLoad(raw) {
  try {
    const s = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!s || !["ready", "live", "paused", "sector-clear", "won", "lost"].includes(s.phase)) return null;
    if (!Number.isInteger(s.seed) || !Number.isInteger(s.sector) || s.sector < 0 || s.sector > 2 || s.size !== levels[s.sector].size) return null;
    if (s.turns !== levels[s.sector].turns || !Array.isArray(s.tiles) || s.tiles.length !== s.size * s.size || !s.team || !inBounds(s, s.team.x, s.team.y)) return null;
    if (!Number.isInteger(s.active) || s.active < 0 || s.active > 2 || !Number.isInteger(s.remaining) || s.remaining < 0 || s.remaining > s.turns) return null;
    if (!Number.isInteger(s.totalActions) || s.totalActions < 0 || !Number.isInteger(s.completed) || s.completed < 0 || s.completed > levels.length) return null;
    if (!Number.isInteger(s.core?.hp) || !Number.isInteger(s.core?.maxHp) || s.core.maxHp !== 4 || s.core.hp < 0 || s.core.hp > s.core.maxHp) return null;
    if (!Number.isInteger(s.core?.shield) || !Number.isInteger(s.core?.maxShield) || s.core.maxShield !== 2 || s.core.shield < 0 || s.core.shield > s.core.maxShield) return null;
    if (s.selected !== null && (!Array.isArray(s.selected) || s.selected.length !== 2 || !inBounds(s, s.selected[0], s.selected[1]))) return null;
    if (!Array.isArray(s.groupSelection) || s.groupSelection.length > 4 || s.groupSelection.some((coord) => !Array.isArray(coord) || coord.length !== 2 || !inBounds(s, coord[0], coord[1]))) return null;
    if (!Array.isArray(s.tiles) || s.tiles.some((tile, index) => !tile || !["empty", "pipe", "hazard"].includes(tile.kind) || !["straight", "elbow", null].includes(tile.shape) || tile.x !== index % s.size || tile.y !== Math.floor(index / s.size) || typeof tile.seen !== "boolean" || typeof tile.required !== "boolean" || !Number.isInteger(tile.clue) || tile.clue < 0 || tile.clue > 8 || !Number.isInteger(tile.rotation) || tile.rotation < 0 || tile.rotation > 3 || !Number.isInteger(tile.solution) || tile.solution < 0 || tile.solution > 3 || !Number.isInteger(tile.group) || tile.group < -1 || tile.group > 3)) return null;
    return s;
  } catch {
    return null;
  }
}

export function getPorts(tile) {
  return tile?.kind === "pipe" ? basePorts(tile.shape, tile.rotation) : [];
}

export function dangerClue(s, x, y) {
  const tile = tileAt(s, x, y);
  return tile?.clue ?? null;
}
