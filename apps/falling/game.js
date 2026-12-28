export const wells = [
  {
    name: "晨星",
    columns: ["AABCCB", "ACBBA", "BAAP", "BCCCAB", "BAAP", "CCBCC", "AAR", "ABBCCA"],
    stock: 4,
  },
  { name: "蓝岩", columns: ["CBAC", "CACAP", "BCR", "BCBA", "ACBCP", "ABBC", "CAAR", "ACBP"], stock: 6 },
  {
    name: "炽心",
    columns: ["ACBCR", "BBABP", "CAAAA", "ACACCP", "BR", "ABBC", "CCBBP", "BBABR"],
    stock: 7,
  },
  {
    name: "地脉",
    columns: ["CCCCCP", "BCRB", "ACAA", "ABCCP", "BCCCAP", "CAACC", "BCR", "CCACAP"],
    stock: 9,
  },
  {
    name: "星核",
    columns: ["BBBBBCP", "ACCA", "AABAR", "CCBCBP", "BCABCP", "CBRA", "ACBAB", "CBBACAP"],
    stock: 10,
  },
];
export function create(level = 0) {
  const map = wells[level];
  return {
    level,
    status: "ready",
    aim: 2,
    stack: map.columns.map((x) => [...x]),
    stock: map.stock,
    bonus: 0,
    aid: 0,
    saved: 0,
    history: [],
    last: null,
  };
}
export const quota = (s) => wells[s.level].columns.join("").split("P").length - 1;
export function cluster(s, col) {
  if (!Number.isInteger(col) || col < 0 || col >= s.stack.length) return [];
  const color = s.stack[col][0];
  if (!color || color === "R" || color === "P") return [];
  const selected = [[col, 0]],
    seen = new Set([col]);
  for (let i = 0; i < selected.length; i++) {
    const [x, y] = selected[i];
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      const r = x + dx,
        c = y + dy,
        k = r + 8 * c;
      if (seen.has(k) || s.stack[r]?.[c] !== color) continue;
      seen.add(k);
      selected.push([r, c]);
    }
  }
  return selected;
}
export function shoot(s, col) {
  const group = cluster(s, col);
  if (s.status !== "ready" || !group.length || s.stock <= 0) return false;
  s.history.push(col);
  s.aim = col;
  s.stock--;
  const gone = new Set(group.map(([x, y]) => x + 8 * y));
  const old = s.stack;
  s.stack = old.map((list, x) => list.filter((_, y) => !gone.has(x + 8 * y)));
  let rescued = 0;
  for (const row of s.stack) {
    while (row[0] === "P") {
      row.shift();
      rescued++;
      s.saved++;
    }
  }
  const extra = group.length >= 4 && s.bonus < 3;
  if (extra) {
    s.bonus++;
    s.stock++;
  }
  s.last = { group, extra, rescued };
  if (s.stack.some((col) => col[0] === "R")) s.status = "mine";
  else if (s.saved === quota(s)) s.status = "won";
  else if (!s.stock) s.status = "empty";
  return true;
}
export function supply(s) {
  if (s.status !== "ready" || s.aid >= 2) return false;
  s.aid++;
  s.stock++;
  s.history.push("aid");
  return true;
}
export function restore(level, moves) {
  if (
    !Number.isInteger(level) ||
    !wells[level] ||
    !Array.isArray(moves) ||
    moves.length > wells[level].stock + 7
  )
    return;
  const s = create(level);
  for (const m of moves) if (!(m === "aid" ? supply(s) : shoot(s, m))) return;
  return s;
}
