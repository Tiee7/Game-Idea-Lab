// An edge joins two moorings through a single mine. Its midpoint is a physical
// target on the field. Firing consumes that mine and moves our skiff across it.
export const width = 960,
  height = 640;
const boards = [
  [
    "白塔",
    [
      [476, 349],
      [272, 229],
      [267, 464],
      [763, 364],
    ],
    [0, 1, 2, 0, 3],
    4,
  ],
  [
    "裂谷",
    [
      [439, 345],
      [243, 223],
      [246, 466],
      [648, 326],
      [835, 463],
      [783, 205],
    ],
    [0, 1, 2, 0, 3, 4, 5, 3],
    4,
  ],
  [
    "霜环",
    [
      [205, 353],
      [397, 219],
      [568, 353],
      [403, 481],
      [794, 353],
      [660, 191],
      [650, 499],
    ],
    [0, 1, 2, 4, 5, 2, 3, 0],
    3,
  ],
  [
    "风桥",
    [
      [439, 345],
      [238, 213],
      [169, 437],
      [436, 495],
      [666, 317],
      [828, 443],
      [805, 200],
      [480, 185],
    ],
    [0, 1, 2, 3, 0, 7, 4, 5, 6, 4, 0],
    3,
  ],
  [
    "夜钟",
    [
      [468, 358],
      [275, 208],
      [109, 377],
      [312, 472],
      [696, 457],
      [832, 262],
      [610, 221],
      [479, 166],
    ],
    [0, 1, 2, 3, 0, 7, 6, 5, 4, 0, 6, 4],
    3,
  ],
];
export const levels = boards.map(([name, nodes, route, armor], i) => ({
  name,
  nodes,
  armor,
  edges: route.slice(1).map((b, j) => {
    const a = route[j],
      [x, y] = nodes[a],
      [ex, ey] = nodes[b];
    return { a, b, ore: [(x + ex) / 2, (y + ey) / 2], length: Math.hypot(ex - x, ey - y) };
  }),
  // The impact beat changes in later battles. Deadline is in seconds.
  volleys: [[2.25], [2.1, 1.85], [1.8, 1.65, 2.1], [1.55, 1.93, 1.7], [1.55, 1.6, 1.43, 1.95]][i],
}));

export const start = (level = 0) => ({
  level,
  node: 0,
  armor: levels[level].armor,
  taken: [],
  phase: "aim",
  clock: 0,
  blocked: 0,
  result: "",
  edge: null,
});
export const reach = (s) => Math.min(340, 248 + 16 * s.taken.length);
export const destination = (e, node) => (e.a === node ? e.b : e.a);
export const shieldWindow = [0.57, 0.88];
export const volley = (s) => {
  const beats = levels[s.level].volleys;
  return beats[(s.taken.length - 1) % beats.length];
};
export const progress = (s) => s.clock / volley(s);
export function moves(s) {
  if (!s.armor) return [];
  const available = [];
  levels[s.level].edges.forEach((e, index) => {
    if ((e.a === s.node || e.b === s.node) && !s.taken.includes(index) && e.length <= reach(s))
      available.push(index);
  });
  const edges = levels[s.level].edges;
  return available.sort((a, b) => edges[a].length - edges[b].length);
}
export function fire(s, edge) {
  if (s.phase !== "aim" || !moves(s).includes(edge)) return false;
  s.phase = "vault";
  s.clock = 0;
  s.edge = edge;
  s.result = "";
  return true;
}

export const leapTime = 0.76;
function afterCounter(s) {
  s.phase = moves(s).length ? "aim" : "lost";
  s.clock = 0;
}
export function defend(s) {
  if (s.phase !== "counter") return false;
  const p = progress(s);
  if (p >= shieldWindow[0] && p <= shieldWindow[1]) {
    s.blocked++;
    s.result = "blocked";
  } else {
    s.armor--;
    s.result = p < shieldWindow[0] ? "early" : "late";
  }
  afterCounter(s);
  return true;
}
export function advance(s, dt) {
  if (dt <= 0) return;
  const board = levels[s.level];
  if (s.phase === "vault") {
    s.clock += dt;
    if (s.clock < leapTime) return;
    s.node = destination(board.edges[s.edge], s.node);
    s.taken.push(s.edge);
    s.clock = 0;
    if (s.taken.length === board.edges.length) s.phase = "won";
    else if (!moves(s).length) s.phase = "lost";
    else s.phase = "counter";
  } else if (s.phase === "counter") {
    s.clock += dt;
    if (progress(s) >= 1) defend(s);
  }
}
