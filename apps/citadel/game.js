export const maps = [
  { name: "浮冰哨", cols: 3, rows: 3, off: [1, 3, 4, 5, 7], budget: 2, waves: 3 },
  { name: "北岬", cols: 4, rows: 3, off: [0, 1, 2, 5, 6, 9, 10, 11], budget: 3, waves: 3 },
  { name: "雪脊", cols: 4, rows: 4, off: [0, 1, 6, 7, 8, 10, 12, 13], budget: 4, waves: 4 },
  {
    name: "风眼",
    cols: 5,
    rows: 4,
    off: [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 19],
    budget: 5,
    waves: 4,
  },
  {
    name: "白昼线",
    cols: 5,
    rows: 5,
    off: [0, 1, 2, 5, 7, 8, 9, 10, 11, 13, 14, 16, 17, 19, 21, 22, 23],
    budget: 6,
    waves: 5,
  },
];
export const neighbors = (map, i) => {
  const values = [i],
    x = i % map.cols;
  if (x > 0) values.push(i - 1);
  if (x + 1 < map.cols) values.push(i + 1);
  if (i >= map.cols) values.push(i - map.cols);
  if (i + map.cols < map.rows * map.cols) values.push(i + map.cols);
  return values;
};
export const count = (s) => s.cells.filter(Boolean).length;
export const complete = (s) => s.cells.every(Boolean);
export const period = (s) => 2.65 - s.level * 0.105;
export const windowSize = (s) => 1.11 - s.level * 0.088;
export const ready = (s) => s.status === "wave" && s.left <= windowSize(s) && !s.evaded && !s.cooldown;
export function create(level = 0) {
  const map = maps[level],
    n = map.rows * map.cols;
  return {
    level,
    cells: Array.from({ length: n }, (_, i) => !map.off.includes(i)),
    moves: [],
    focus: Math.floor(n / 2),
    status: "plan",
    left: 0,
    cooldown: 0,
    evaded: false,
    wave: 0,
    hp: 3,
    elapsed: 0,
    feedback: "",
    position: 0,
  };
}
function invert(s, i) {
  for (const j of neighbors(maps[s.level], i)) s.cells[j] = !s.cells[j];
}
export function activate(s, i) {
  if (
    s.status !== "plan" ||
    !Number.isInteger(i) ||
    i < 0 ||
    i >= s.cells.length ||
    s.moves.length >= maps[s.level].budget
  )
    return false;
  invert(s, i);
  s.moves.push(i);
  s.focus = i;
  s.feedback = "";
  if (!complete(s) && s.moves.length === maps[s.level].budget) s.status = "spent";
  return true;
}
export function undo(s) {
  if (!["plan", "spent"].includes(s.status) || !s.moves.length) return false;
  const i = s.moves.pop();
  invert(s, i);
  s.focus = i;
  s.status = "plan";
  s.feedback = "";
  return true;
}
export function launch(s) {
  if (s.status !== "plan" || !complete(s)) return false;
  s.status = "wave";
  s.left = period(s);
  s.feedback = "";
  return true;
}
export function dodge(s) {
  if (s.status !== "wave" || s.cooldown || s.evaded) return false;
  if (!ready(s)) {
    s.cooldown = 0.53;
    s.feedback = "early";
    return false;
  }
  s.position = 1 - s.position;
  s.evaded = true;
  s.feedback = "evaded";
  return true;
}
export function pause(s) {
  if (s.status === "wave") s.status = "paused";
  else if (s.status === "paused") s.status = "wave";
}
export function tick(s, dt) {
  if (!Number.isFinite(dt)) return;
  while (dt > 1e-7 && s.status === "wave") {
    const step = Math.min(s.left, dt);
    s.left -= step;
    dt -= step;
    s.elapsed += step;
    s.cooldown = Math.max(0, s.cooldown - step);
    if (s.left <= 1e-7) {
      if (!s.evaded) s.hp--;
      s.feedback = s.evaded ? "blocked" : "hit";
      s.wave++;
      s.evaded = false;
      s.cooldown = 0;
      if (!s.hp) s.status = "lost";
      else if (s.wave === maps[s.level].waves) s.status = "won";
      else s.left = period(s);
    }
  }
}
export function save(s) {
  return {
    level: s.level,
    moves: s.moves,
    status: s.status === "wave" ? "paused" : s.status,
    left: s.left,
    cooldown: s.cooldown,
    evaded: s.evaded,
    wave: s.wave,
    hp: s.hp,
    elapsed: s.elapsed,
    position: s.position,
  };
}
export function restore(data, open) {
  if (
    !data ||
    !Number.isInteger(data.level) ||
    !maps[data.level] ||
    data.level > open ||
    !Array.isArray(data.moves)
  )
    return;
  const s = create(data.level);
  for (const i of data.moves) if (!activate(s, i)) return;
  if (!["paused", "won", "lost"].includes(data.status)) return s;
  if (!launch(s)) return;
  const m = maps[s.level];
  if (
    !Number.isInteger(data.wave) ||
    data.wave < 0 ||
    data.wave > m.waves ||
    !Number.isInteger(data.hp) ||
    data.hp < 0 ||
    data.hp > 3 ||
    data.hp < 3 - data.wave ||
    !Number.isFinite(data.elapsed) ||
    !Number.isFinite(data.left) ||
    !Number.isFinite(data.cooldown) ||
    typeof data.evaded !== "boolean" ||
    ![0, 1].includes(data.position)
  )
    return;
  if (
    data.status === "paused" &&
    (!data.hp || data.wave === m.waves || data.left <= 0 || data.left > period(s))
  )
    return;
  if (data.status === "won" && (!data.hp || data.wave !== m.waves)) return;
  if (data.status === "lost" && data.hp) return;
  for (const key of ["status", "wave", "left", "hp", "elapsed", "cooldown", "evaded", "position"])
    s[key] = data[key];
  return s;
}
