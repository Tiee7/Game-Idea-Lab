// N E S W in clockwise bit order. Each crucible has exactly two ports.
export const cells = Array.from({ length: 16 }, (_, i) => i);
export const coord = (i) => "ABCD"[i % 4] + (1 + (i >> 2));
export const teams = [
  ["翼卫", "横排顺转 90°", "↻"],
  ["水师", "纵列逆转 90°", "↺"],
  ["岩工", "方阵翻转 180°", "⟳"],
];
export const cards = [
  ["逆风", "倒转方向", "⇌"],
  ["停时", "不消耗步数", "❖"],
  ["雕凿", "只转目标格", "⊙"],
  ["双影", "加转对称组", "◫"],
  ["余烬", "只转十字", "✦"],
  ["星辰", "只转对角线", "×"],
  ["急流", "全组转半圈", "Ⅱ"],
];
const ignition = [0, 1, 2, 3, 7, 6, 5, 9, 10, 11, 15, 14, 13, 12, 8, 4];
const tide = [0, 1, 5, 9, 10, 6, 2, 3, 7, 11, 15, 14, 13, 12, 8, 4];
const kite = [0, 1, 2, 3, 7, 11, 15, 14, 10, 6, 5, 9, 13, 12, 8, 4];
// Scramble legal rings with reversible moves to keep all drafts winnable.
export const levels = [
  [
    "天井",
    3,
    ignition,
    [
      [0, 4],
      [1, 2],
    ],
  ],
  [
    "双翼",
    3,
    tide,
    [
      [1, 0],
      [0, 12],
      [2, 5],
    ],
  ],
  [
    "星砧",
    4,
    kite,
    [
      [0, 8],
      [0, 4],
      [2, 0],
      [1, 1],
    ],
  ],
  [
    "潮井",
    4,
    tide,
    [
      [2, 10],
      [1, 1],
      [1, 3],
      [0, 4],
    ],
  ],
  [
    "封印",
    5,
    ignition,
    [
      [2, 5],
      [2, 8],
      [1, 3],
      [0, 0],
      [1, 2],
    ],
  ],
  [
    "熔海",
    5,
    kite,
    [
      [1, 3],
      [2, 9],
      [2, 2],
      [2, 4],
      [0, 8],
    ],
  ],
  [
    "长夜",
    6,
    tide,
    [
      [1, 0],
      [0, 4],
      [2, 9],
      [2, 6],
      [0, 8],
      [2, 0],
    ],
  ],
  [
    "朝日",
    7,
    ignition,
    [
      [0, 4],
      [1, 3],
      [0, 12],
      [2, 5],
      [2, 8],
      [1, 1],
      [2, 2],
    ],
  ],
].map(([name, limit, cycle, moves]) => ({ name, limit, cycle, moves }));
const adj = [-4, 1, 4, -1];
export function fits(board, i, d) {
  const j = i + adj[d];
  return j >= 0 && j < 16 && Math.abs((i % 4) - (j % 4)) <= 1 && !!(board[j] & (1 << (d + 2) % 4));
}
export function inspect(board) {
  const seen = new Set();
  let groups = 0,
    holes = 0;
  for (const v of cells) {
    if (seen.has(v)) continue;
    groups++;
    const stack = [v];
    seen.add(v);
    while (stack.length) {
      const i = stack.pop();
      for (const d of [0, 1, 2, 3])
        if (board[i] & (1 << d)) {
          const j = i + adj[d];
          if (!fits(board, i, d)) holes++;
          else if (!seen.has(j)) {
            seen.add(j);
            stack.push(j);
          }
        }
    }
  }
  const valid = board.length === 16 && board.every((mask) => [3, 5, 6, 9, 10, 12].includes(mask));
  return { groups, holes, lit: valid && !holes && groups === 1 };
}
function runes(team, i, card) {
  const x = i % 4,
    y = i >> 2;
  const base = (x, y) =>
    cells.filter((j) =>
      team === 0
        ? j >> 2 === y
        : team === 1
          ? j % 4 === x
          : [0, 1].includes((j % 4) - Math.min(2, x)) && [0, 1].includes((j >> 2) - Math.min(2, y)),
    );
  const group = base(x, y);
  let tiles = group;
  if (card === 2) tiles = [i];
  if (card === 3) tiles = Array.from(new Set([...group, ...group.map((j) => 15 - j)]));
  if (card === 4) tiles = cells.filter((j) => Math.abs((j % 4) - x) + Math.abs((j >> 2) - y) <= 1);
  if (card === 5) tiles = cells.filter((j) => Math.abs((j % 4) - x) === Math.abs((j >> 2) - y));
  return {
    tiles,
    turn: card === 6 ? 2 : [1, -1, 2][team] * (card === 0 ? -1 : 1),
    cost: card === 1 ? 0 : 1,
  };
}
function spin(board, { tiles, turn }) {
  const r = (turn + 4) % 4;
  return board.map((mask, i) => (tiles.includes(i) ? ((mask << r) | (mask >> (4 - r))) & 15 : mask));
}
function layout(n) {
  const { cycle, moves } = levels[n];
  let board = cells.map(() => 0);
  for (const [k, i] of cycle.entries()) {
    const j = cycle[(k + 1) % 16],
      d = adj.indexOf(j - i);
    board[i] |= 1 << d;
    board[j] |= 1 << (d + 2) % 4;
  }
  for (const [team, i] of moves.slice().reverse()) {
    const twist = runes(team, i);
    twist.turn *= -1;
    board = spin(board, twist);
  }
  return board;
}
export function begin(chapter = 0, deck = [0, 1, 2, 4, 6]) {
  const pool = [...deck];
  let seed = 113 * (chapter + 37);
  for (let i = pool.length - 1; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const hand = pool.splice(0, 3);
  return {
    chapter,
    board: layout(chapter),
    steps: levels[chapter].limit,
    deck,
    hand,
    pool,
    phase: "forge",
    probes: 2,
    log: [],
    draft: [0, 1, 2].map((i) => (chapter * 2 + 3 + 2 * i) % 7),
  };
}
export function preview(s, team, i, slot = -1) {
  if (
    s.phase !== "forge" ||
    !cells.includes(i) ||
    ![0, 1, 2].includes(team) ||
    !(slot === -1 || (Number.isInteger(slot) && s.hand[slot] !== undefined))
  )
    return null;
  const move = runes(team, i, s.hand[slot]);
  if (move.cost > s.steps) return null;
  const board = spin(s.board, move);
  if (board.every((mask, j) => mask === s.board[j])) return null;
  return { ...move, board };
}
export const canMove = (s) =>
  [-1, ...s.hand.keys()].some((slot) => teams.some((_, k) => cells.some((i) => preview(s, k, i, slot))));
export function step(s, op, args) {
  if (op === "draft") {
    const id = args[0];
    if (s.phase !== "draft" || !(id === -1 || s.draft.includes(id))) return false;
    Object.assign(s, begin(s.chapter + 1, id === -1 ? s.deck : [...s.deck, id]));
    return true;
  }
  if (!["test", "fire"].includes(op)) return false;
  const move = preview(s, ...args);
  if (!move || (op === "test" && !s.probes)) return false;
  const [team, i, slot = -1] = args,
    reading = inspect(move.board);
  s.log.push({ op, team, i, card: s.hand[slot], ...reading });
  if (op === "test") {
    s.probes--;
    return true;
  }
  s.board = move.board;
  s.steps -= move.cost;
  if (slot >= 0) s.hand.splice(slot, 1, ...s.pool.splice(0, 1));
  if (reading.lit) s.phase = s.chapter === levels.length - 1 ? "won" : "draft";
  else if (!canMove(s)) s.phase = "lost";
  return true;
}
export function restore(history) {
  if (!Array.isArray(history) || history.length > 180) throw new Error("Invalid forge history");
  const state = begin();
  for (const entry of history) {
    if (!Array.isArray(entry) || entry.length > 4 || !step(state, entry[0], entry.slice(1)))
      throw new Error("Invalid forge action");
  }
  return state;
}
