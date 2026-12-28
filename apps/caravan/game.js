export const roads = [
  {
    name: "南门",
    start: [0, 5, 11],
    dest: [4, 10, 15],
    raiders: [1, 7, 13],
    fire: [6],
    wind: 1,
    budget: 12,
  },
  {
    name: "流泉",
    start: [1, 8, 14],
    dest: [7, 13, 3],
    raiders: [2, 4, 9, 11, 15, 0],
    fire: [13, 6],
    wind: 2,
    budget: 13,
  },
  {
    name: "月丘",
    start: [3, 7, 12],
    dest: [10, 15, 1],
    raiders: [4, 6, 9, 11, 14, 16],
    fire: [0, 8],
    wind: 1,
    budget: 19,
  },
  {
    name: "雕楼",
    start: [0, 4, 10],
    dest: [9, 12, 2],
    raiders: [1, 3, 5, 7, 11, 14, 16],
    fire: [4, 9, 15],
    wind: 2,
    budget: 22,
  },
  {
    name: "旧都",
    start: [0, 3, 6],
    dest: [11, 14, 0],
    raiders: [1, 4, 7, 9, 12, 15],
    fire: [2, 8, 12, 16],
    wind: 1,
    budget: 29,
  },
];
export const size = 17;
export const names = ["泉水", "香料", "丝绸"];
export const wrap = (i) => ((i % size) + size) % size;
export const capacity = (s) => 1 + s.level;
export const fires = (s) => roads[s.level].fire.map((i) => wrap(i - s.turn * roads[s.level].wind));
export function create(level = 0) {
  const r = roads[level];
  return {
    level,
    status: "ready",
    team: [...r.start],
    raiders: [...r.raiders],
    history: [],
    turn: 0,
    last: null,
  };
}
export function route(s, i) {
  const from = s.team[i];
  if (!Number.isInteger(i) || i < 0 || i > 2 || from === -1) return null;
  const next = wrap(from + 1),
    jump = s.raiders.includes(next),
    to = jump ? wrap(from + 2) : next;
  const stopped = s.team.includes(to) || s.raiders.includes(to);
  return { from, to, jump, stopped, danger: fires(s).includes(to), drop: to === roads[s.level].dest[i] };
}
export function move(s, i) {
  if (s.status !== "ready") return false;
  const path = i === 3 ? { wait: true } : route(s, i);
  if (!path || path.stopped) return false;
  s.last = { ...path, i };
  s.history.push(i);
  if (path.danger) {
    s.status = "lost";
    return true;
  }
  if (path.jump) s.raiders.splice(s.raiders.indexOf(wrap(path.from + 1)), 1);
  if (!path.wait) s.team[i] = path.drop ? -1 : path.to;
  s.turn++;
  if (s.team.every((p) => p === -1)) s.status = "won";
  else if (s.turn >= roads[s.level].budget) s.status = "lost";

  return true;
}
export function restore(level, steps) {
  if (
    !Number.isInteger(level) ||
    !roads[level] ||
    !Array.isArray(steps) ||
    steps.length > roads[level].budget
  )
    return;
  const s = create(level);
  for (const i of steps) if (!move(s, i)) return;
  return s;
}
export function undo(s) {
  if (!s.history.length) return false;
  Object.assign(s, restore(s.level, s.history.slice(0, -1)));
  return true;
}
