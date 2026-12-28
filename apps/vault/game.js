// Time advances only after the player explicitly invites the next spell.
// All planning decisions and the queue are discrete; only a parry is timed.
export const shrines = ["潮", "烬", "岚"];
export const chapters = ["潮汐遗廊", "熔金圣坛", "寂静星狱"];
export const rooms = [
  { name: "雾岸", queue: [3, 1, 4, 2, 5], quota: [2, 2, 1], tempo: [1.82], window: 0.43 },
  { name: "回音拱桥", queue: [4, 2, 1, 3, 6, 5], quota: [2, 2, 2], tempo: [1.74, 1.54], window: 0.39 },
  { name: "锻魂井", queue: [5, 3, 1, 4, 2, 6], quota: [2, 2, 2], tempo: [1.57, 1.89, 1.4], window: 0.36 },
  {
    name: "绯红回廊",
    queue: [6, 2, 7, 1, 3, 5, 4],
    quota: [3, 2, 2],
    tempo: [1.65, 1.26, 1.52],
    window: 0.34,
  },
  {
    name: "白夜祭台",
    queue: [6, 3, 1, 7, 4, 2, 5, 8],
    quota: [3, 2, 3],
    tempo: [1.48, 1.29, 1.76],
    window: 0.32,
  },
  {
    name: "终焉之眼",
    queue: [7, 4, 1, 5, 2, 8, 6, 3, 9],
    quota: [3, 3, 3],
    tempo: [1.54, 1.21, 1.68, 1.32],
    window: 0.28,
  },
];
export function enter(index = 0, hp = 3, swaps = 1) {
  return {
    index,
    hp,
    swaps,
    queue: rooms[index].queue.slice(),
    stacks: [[], [], []],
    phase: "plan",
    pick: null,
    elapsed: 0,
    verdict: "",
    casts: 0,
  };
}
export function available(s, i, rune = s.queue[0]) {
  const stack = s.stacks[i];
  return !!stack && stack.length < rooms[s.index].quota[i] && rune > (stack.at(-1) ?? 0);
}
export function capacity(s, rune = s.queue[0]) {
  return shrines.some((_, i) => available(s, i, rune));
}
export function select(s, i) {
  if (s.phase !== "plan" || !available(s, i)) return false;
  s.pick = i;
  return true;
}
export function exchange(s) {
  if (s.phase !== "plan" || !s.swaps || !capacity(s, s.queue[1]) || s.queue.length < 2) return false;
  [s.queue[0], s.queue[1]] = [s.queue[1], s.queue[0]];
  s.swaps--;
  s.pick = null;
  return true;
}
export function cast(s) {
  if (s.phase !== "plan" || s.pick === null || !available(s, s.pick)) return false;
  s.phase = "attack";
  s.elapsed = 0;
  s.verdict = "";
  return true;
}
export function timing(s) {
  const room = rooms[s.index],
    duration = room.tempo[s.casts % room.tempo.length];
  return { duration, open: duration - room.window };
}
export function lit(s) {
  const { duration, open } = timing(s);
  return s.phase === "attack" && s.elapsed >= open && s.elapsed < duration;
}
function resolve(s, result) {
  s.verdict = result;
  if (result === "parry") s.stacks[s.pick].push(s.queue.shift());
  else s.hp--;
  s.casts++;
  s.phase = "return";
  s.elapsed = 0;
}
export function parry(s) {
  if (s.phase !== "attack") return false;
  resolve(s, lit(s) ? "parry" : "early");
  return true;
}
function settle(s) {
  s.phase = !s.hp
    ? "lost"
    : !s.queue.length
      ? "clear"
      : capacity(s) || (s.swaps && s.queue.length > 1 && capacity(s, s.queue[1]))
        ? "plan"
        : "stuck";
  s.pick = null;
  s.elapsed = 0;
}
export const recovery = 0.54;
export function advance(s, seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return;
  if (s.phase === "attack") {
    s.elapsed += seconds;
    if (s.elapsed >= timing(s).duration) resolve(s, "late");
  } else if (s.phase === "return") {
    s.elapsed += seconds;
    if (s.elapsed >= recovery) settle(s);
  }
}
export function onward(s, supply) {
  if (s.phase !== "clear" || s.index + 1 >= rooms.length || !["shield", "swap"].includes(supply))
    return null;
  return enter(
    s.index + 1,
    supply === "shield" ? Math.min(4, s.hp + 1) : s.hp,
    Math.min(3, s.swaps + (supply === "swap" ? 1 : 0)),
  );
}
// Save decisions at rest. Reloading never advances a clock while a tab is gone.
export function snapshot(s) {
  const next = structuredClone(s);
  if (next.phase === "return") settle(next);
  if (next.phase === "attack") {
    next.phase = "plan";
    next.elapsed = 0;
  }
  return next;
}
export function restore(raw) {
  if (!raw || !Number.isInteger(raw.index) || !rooms[raw.index]) return null;
  const room = rooms[raw.index];
  if (!Array.isArray(raw.queue) || !Array.isArray(raw.stacks) || raw.stacks.length !== 3) return null;
  if (
    raw.stacks.some(
      (a, i) => !Array.isArray(a) || a.length > room.quota[i] || a.some((n, j) => j > 0 && n <= a[j - 1]),
    )
  )
    return null;
  const pool = raw.queue.concat(...raw.stacks);
  if (
    pool.length !== room.queue.length ||
    new Set(pool).size !== pool.length ||
    pool.some((x) => !room.queue.includes(x))
  )
    return null;
  if (
    !Number.isInteger(raw.hp) ||
    raw.hp < 0 ||
    raw.hp > 4 ||
    !Number.isInteger(raw.swaps) ||
    raw.swaps < 0 ||
    raw.swaps > 3
  )
    return null;
  if (!Number.isInteger(raw.casts) || raw.casts < 0 || raw.casts > 16) return null;
  const s = enter(raw.index, raw.hp, raw.swaps);
  s.stacks = raw.stacks.map((a) => a.slice());
  s.queue = raw.queue.slice();
  s.casts = raw.casts;
  settle(s);
  if (s.phase === "plan" && Number.isInteger(raw.pick)) select(s, raw.pick);
  return s;
}
