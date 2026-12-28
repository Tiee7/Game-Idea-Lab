// Coordinates use a 100 × 100 viewBox. Each shore pair carries mail in one tide.
export const islands = [
  [14, 20],
  [49, 12],
  [84, 23],
  [22, 48],
  [57, 45],
  [88, 55],
  [12, 79],
  [49, 87],
  [79, 82],
];
export const routes = [
  [0, 1, 1],
  [1, 2, 0],
  [0, 3, 0],
  [1, 4, 0],
  [2, 5, 1],
  [3, 4, 1],
  [4, 5, 0],
  [3, 6, 0],
  [4, 7, 1],
  [5, 8, 0],
  [6, 7, 0],
  [7, 8, 1],
  [5, 7, 1],
];
export const maps = [
  { edges: routes, budget: 3, manual: [], urgent: null, points: islands },
  {
    w: 4,
    h: 3,
    budget: 4,
    urgent: null,
    manual: [],
    edges: [
      [0, 1, 0],
      [0, 4, 1],
      [1, 4, 0],
      [1, 2, 1],
      [1, 5, 1],
      [2, 5, 0],
      [2, 3, 1],
      [2, 6, 1],
      [3, 7, 0],
      [4, 5, 0],
      [4, 8, 1],
      [5, 6, 1],
      [5, 9, 0],
      [6, 7, 0],
      [6, 10, 1],
      [6, 11, 1],
      [8, 9, 1],
      [9, 10, 1],
      [10, 11, 1],
    ],
  },
  {
    w: 4,
    h: 3,
    budget: 4,
    urgent: 2,
    manual: [],
    edges: [
      [0, 1, 1],
      [0, 4, 1],
      [1, 2, 0],
      [1, 5, 0],
      [2, 3, 1],
      [2, 6, 1],
      [2, 7, 0],
      [3, 7, 1],
      [4, 5, 0],
      [4, 8, 0],
      [5, 6, 1],
      [5, 9, 0],
      [6, 9, 1],
      [6, 7, 1],
      [6, 10, 1],
      [6, 11, 0],
      [7, 11, 1],
      [8, 9, 0],
      [9, 10, 0],
      [10, 11, 1],
    ],
  },
  {
    w: 5,
    h: 3,
    budget: 5,
    urgent: null,
    manual: [5, 1],
    edges: [
      [0, 1, 1],
      [0, 5, 0],
      [1, 2, 0],
      [1, 6, 0],
      [2, 3, 1],
      [2, 7, 1],
      [3, 4, 0],
      [3, 8, 0],
      [3, 9, 1],
      [4, 9, 1],
      [5, 6, 1],
      [5, 10, 0],
      [6, 7, 1],
      [6, 11, 0],
      [6, 12, 1],
      [7, 8, 0],
      [7, 12, 1],
      [8, 12, 0],
      [8, 13, 1],
      [9, 14, 1],
      [10, 11, 0],
      [11, 12, 1],
      [12, 13, 1],
      [13, 14, 1],
    ],
  },
  {
    w: 5,
    h: 3,
    budget: 5,
    urgent: 7,
    manual: [4, 1],
    edges: [
      [0, 1, 1],
      [0, 5, 1],
      [0, 6, 1],
      [1, 2, 0],
      [1, 6, 0],
      [2, 6, 0],
      [2, 3, 0],
      [2, 7, 0],
      [3, 4, 1],
      [3, 8, 1],
      [4, 9, 0],
      [5, 6, 0],
      [5, 10, 0],
      [6, 7, 0],
      [6, 11, 1],
      [7, 8, 0],
      [7, 12, 0],
      [7, 13, 0],
      [8, 9, 0],
      [8, 13, 0],
      [8, 14, 0],
      [9, 14, 0],
      [10, 11, 1],
      [11, 12, 1],
      [12, 13, 1],
      [13, 14, 0],
    ],
  },
  {
    w: 5,
    h: 4,
    budget: 6,
    urgent: 7,
    manual: [15, 14],
    edges: [
      [0, 1, 0],
      [0, 5, 1],
      [1, 5, 0],
      [1, 2, 0],
      [1, 6, 0],
      [2, 7, 0],
      [3, 4, 0],
      [3, 8, 1],
      [4, 8, 1],
      [5, 6, 0],
      [5, 10, 1],
      [6, 7, 1],
      [6, 11, 1],
      [7, 11, 1],
      [7, 8, 1],
      [7, 12, 1],
      [8, 9, 1],
      [9, 14, 1],
      [10, 11, 1],
      [10, 15, 1],
      [11, 15, 0],
      [11, 12, 1],
      [11, 16, 0],
      [11, 17, 0],
      [12, 13, 0],
      [12, 17, 0],
      [13, 14, 1],
      [13, 18, 0],
      [14, 19, 1],
      [15, 16, 1],
      [16, 17, 0],
      [17, 18, 0],
      [18, 19, 0],
    ],
  },
];
for (const m of maps.slice(1)) {
  m.points = Array.from({ length: m.w * m.h }, (_, i) => [
    10 + ((i % m.w) * 80) / (m.w - 1) + Math.sin(i * 23) * 2,
    14 + (Math.floor(i / m.w) * 72) / (m.h - 1) + Math.cos(i * 7) * 3,
  ]);
}
export const begin = (level) => ({
  level,
  served: [0],
  left: maps[level].budget,
  tide: 0,
  status: "playing",
});
export const start = begin(0);
function neighbors(map, k, tide) {
  return map.edges.flatMap(([a, b, t]) =>
    tide !== undefined && t !== tide ? [] : a === k ? [b] : b === k ? [a] : [],
  );
}
export function options(s) {
  const m = maps[s.level];
  return m.points
    .map((_, k) => k)
    .filter(
      (k) =>
        s.status === "playing" &&
        !s.served.includes(k) &&
        neighbors(m, k).some((i) => s.served.includes(i)),
    );
}
export function move(s, k) {
  if (!options(s).includes(k)) return s;
  const m = maps[s.level];
  const extra = neighbors(m, k, s.tide).filter((i) => !m.manual.includes(i));
  const served = [...new Set([...s.served, k, ...extra])];
  const left = s.left - 1,
    late =
      m.urgent !== null && m.budget - left >= 2 && !served.includes(m.urgent);
  return {
    level: s.level,
    served,
    left,
    tide: 1 - s.tide,
    status: late
      ? "late"
      : served.length === m.points.length
        ? "won"
        : left
          ? "playing"
          : "lost",
  };
}
export function replay(path) {
  let state = start;
  for (const k of path) {
    const next = move(state, k);
    if (next === state) throw Error("路线包含非法操作");
    state = next;
  }
  return state.status;
}
