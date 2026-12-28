export const depots = [
  [
    "引港",
    [
      [2, 1],
      [4, 3],
      [6, 5],
    ],
    3,
    10,
  ],
  [
    "铁闸",
    [
      [6, 4, 1],
      [5, 2],
      [3, 7],
    ],
    3,
    12,
  ],
  [
    "焦油池",
    [
      [7, 2, 6],
      [5, 4, 1],
      [3, 8],
    ],
    4,
    15,
  ],
  ["东堤", [[9, 4, 7], [5, 1, 8], [3, 6], [2]], 3, 13],
  ["泵站", [[8, 7, 3], [9, 1, 4], [5, 6, 2], [10]], 4, 16],
  [
    "岸炮阵地",
    [
      [7, 3, 2],
      [1, 9, 5],
      [10, 8, 6],
      [4, 11],
    ],
    4,
    18,
  ],
  [
    "北仓",
    [
      [10, 1, 4],
      [7, 9, 8],
      [3, 11, 2],
      [5, 6, 12],
    ],
    5,
    19,
  ],
  [
    "末班驳船",
    [
      [12, 7, 2, 10],
      [4, 6, 8, 1],
      [11, 3, 5],
      [9, 13, 14],
    ],
    5,
    22,
  ],
];
export function start(i = 0) {
  const [name, tracks, cap, energy] = depots[i];
  return {
    i,
    name,
    tracks: tracks.map((t) => [...t]),
    cap,
    energy,
    count: tracks.flat().length,
    built: 0,
    moves: 0,
    state: "plan",
    p: 0,
    parries: 0,
    air: 0,
  };
}
export function target(s) {
  return 0.55 + ((s.i + s.moves * 3) % 5) * 0.068;
}
export function ready(s) {
  return s.state === "fire" && Math.abs(s.p - target(s)) <= 0.11;
}
function settle(s) {
  if (s.built === s.count) s.state = "won";
  else if (s.energy <= 0 || s.tracks.every((t) => t.length === s.cap && t[0] !== s.built + 1))
    s.state = "lost";
  else s.state = "plan";
}
export function push(s, from, to) {
  if (
    s.state !== "plan" ||
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from === to ||
    !s.tracks[from]?.length
  )
    return false;
  const row = s.tracks[from];
  if (to === -1) {
    if (row[0] !== s.built + 1) return false;
    row.shift();
    s.built++;
    if (s.built % 3 === 0) s.energy++;
  } else if (s.tracks[to]?.length < s.cap) s.tracks[to].unshift(row.shift());
  else return false;
  s.energy--;
  s.moves++;
  settle(s);
  if (s.state === "plan" && s.moves % 3 === 0) {
    s.state = "fire";
    s.p = 0;
  }
  return true;
}
export function block(s) {
  if (s.state !== "fire") return false;
  const good = ready(s);
  if (good) s.parries++;
  else s.energy = Math.max(0, s.energy - 2);
  settle(s);
  return good;
}
export function time(s, dt) {
  if (s.state !== "fire" || !Number.isFinite(dt) || dt <= 0) return;
  s.p += dt / (2.1 - s.i * 0.095);
  if (s.p >= 1) block(s);
}
export function repair(s) {
  if (s.state !== "plan" || s.air >= 3) return false;
  s.air++;
  s.energy++;
  return true;
}
