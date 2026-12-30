export const groves = [
  { name: "萤径", w: 3, h: 3, off: [1, 3, 5, 7], gates: [4] },
  { name: "幽泉", w: 4, h: 3, off: [0, 1, 6, 7, 10, 11], gates: [2, 5, 7] },
  { name: "菌谷", w: 4, h: 4, off: [2, 4, 5, 7, 10, 14], gates: [1, 5, 10, 14] },
  {
    name: "树冠",
    w: 5,
    h: 4,
    off: [0, 1, 2, 4, 5, 6, 7, 9, 10, 11, 12, 14, 18],
    gates: [2, 4, 6, 8, 12, 17],
  },
  {
    name: "光巢",
    w: 5,
    h: 5,
    off: [0, 2, 4, 6, 8, 11, 13, 15, 17, 19, 21, 23],
    gates: [1, 3, 5, 7, 9, 13, 16, 18, 22],
  },
];
export const count = (s) => s.on.filter(Boolean).length;
export const period = (s) => 3.8 - s.level * 0.24;
export const openTime = (s) => 1.92 - s.level * 0.195;
export const safe = (s) => s.time >= period(s) - openTime(s);
export const remaining = (s) => (safe(s) ? period(s) : period(s) - openTime(s)) - s.time;
export function create(level = 0) {
  const g = groves[level];
  return {
    level,
    status: "ready",
    moves: 0,
    time: 0,
    at: (g.h - 1) * g.w,
    on: Array.from({ length: g.w * g.h }, (_, i) => !g.off.includes(i)),
    charges: 0,
    aid: 0,
    litRows: [],
    event: "",
    gain: 0,
  };
}
export function next(s, dir) {
  const w = groves[s.level].w;
  const pos = { U: s.at - w, D: s.at + w, L: s.at - 1, R: s.at + 1 }[dir];
  if (!Number.isInteger(pos) || pos < 0 || pos >= s.on.length) return -1;
  if ((dir === "L" || dir === "R") && Math.floor(pos / w) !== Math.floor(s.at / w)) return -1;
  return pos;
}
export function changed(s, dir) {
  const dest = next(s, dir),
    w = groves[s.level].w;
  if (dest < 0) return [];
  const side = dir === "L" || dir === "R";
  const cells = [];
  for (let i = 0; i < s.on.length; i++)
    if (side ? dest % w === i % w : Math.floor(i / w) === Math.floor(dest / w)) cells.push(i);
  return cells;
}
export function tick(s, dt) {
  if (s.status === "play" && Number.isFinite(dt) && dt > 0) s.time = (s.time + dt) % period(s);
}
export function pause(s) {
  if (s.status === "paused") s.status = "play";
  else if (s.status === "play") s.status = "paused";
}
export function supply(s) {
  if (!["ready", "paused", "play"].includes(s.status) || s.aid >= 2) return false;
  s.aid++;
  s.charges++;
  s.event = "aid";
  return true;
}
export function drive(s, dir) {
  if (!["ready", "play"].includes(s.status)) return false;
  const dest = next(s, dir),
    g = groves[s.level];
  if (dest < 0) return false;
  s.status = "play";
  s.gain = 0;
  s.event = "flip";
  if (g.gates.includes(dest) && !safe(s)) {
    if (s.charges) {
      s.charges--;
      s.event = "protected";
    } else {
      s.status = "lost";
      s.event = "shock";
      return true;
    }
  }
  for (const i of changed(s, dir)) {
    s.on[i] = !s.on[i];
    if (s.on[i]) s.gain++;
  }
  s.at = dest;
  s.moves++;
  for (let y = 0; y < g.h; y++) {
    if (!s.litRows.includes(y) && s.on.slice(y * g.w, (y + 1) * g.w).every(Boolean)) {
      s.litRows.push(y);
      s.charges++;
      if (s.event !== "protected") s.event = "harvest";
    }
  }
  if (count(s) === s.on.length) s.status = "won";
  return true;
}
