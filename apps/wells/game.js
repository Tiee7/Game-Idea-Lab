// Axial coordinates for the islands. A bridge can only extend the existing
// component, so the lit set itself is the flood fill from the observatory.
export const charts = [
  {
    name: "晨湾",
    radius: 2,
    budget: 7,
    energy: 5,
    wells: [
      [1, -2],
      [1, 1],
      [-2, 1],
    ],
    reefs: [],
  },
  {
    name: "折光峡",
    radius: 3,
    budget: 10,
    energy: 8,
    wells: [
      [1, -3],
      [2, 1],
      [-3, 2],
    ],
    reefs: [
      [1, -1],
      [0, 2],
      [-2, 1],
      [-1, -2],
      [2, -1],
    ],
  },
  {
    name: "暮潮环",
    radius: 3,
    budget: 11,
    energy: 8,
    wells: [
      [2, -3],
      [3, -1],
      [1, 2],
      [-3, 1],
    ],
    reefs: [
      [1, -2],
      [2, 0],
      [-1, 0],
      [0, 2],
      [-2, -1],
    ],
  },
];

export const boons = {
  spool: ["织梭", "立刻多得 2 步。"],
  cache: ["月髓", "立即获得 3 点灵能。"],
  sail: ["羽帆", "多 1 步，另得 1 点灵能。"],
  forge: ["星炉", "此后原价 3 点以上的桥少耗 1 点。"],
  tide: ["双潮", "此后日月都享受同色减免。"],
  lens: ["千里镜", "立刻照亮所有浮岛并获得 2 点灵能。"],
  vault: ["引星仪", "每接通一座新泉，额外获得 2 点灵能。"],
};
export const dt = 1 / 60;
export const gap = 2.16;
export const tower = "0,0";
const key = (q, r) => q + "," + r;
const neighbors = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
];
export function random(seed) {
  let z = Number(seed) >>> 0 || 1;
  return () => (z = (Math.imul(1664525, z) + 1013904223) >>> 0) / 4294967296;
}
function candidates(s) {
  const deck = Object.keys(boons).filter((b) => !s.boons.includes(b) && (s.unlocked || b !== "lens"));
  const rng = random(s.seed * 931 + s.claimed * 2731 + s.chart);
  // A reserve always appears. Do not offer late-game on-capture income
  // when the only remaining well ends the run.
  if (s.claimed === s.wells.length - 1 && deck.includes("vault")) deck.splice(deck.indexOf("vault"), 1);
  const choices = [];
  const safe = deck.filter((k) => ["cache", "sail", "lens"].includes(k));
  const take = (b) => choices.push(...deck.splice(deck.indexOf(b), 1));
  if (safe.length) take(safe[Math.floor(rng() * safe.length)]);
  while (choices.length < 3 && deck.length) take(deck[Math.floor(rng() * deck.length)]);
  return choices;
}
export function create(chart = 0, seed = 7, unlocked = false) {
  const map = charts[chart],
    rng = random(seed * 7 + chart * 101);
  const wells = map.wells.map(([q, r]) => key(q, r)),
    reefs = map.reefs.map(([q, r]) => key(q, r));
  const cells = {},
    n = map.radius;
  for (let r = -n; r <= n; r++)
    for (let q = -n; q <= n; q++) {
      if (Math.abs(r + q) > n || reefs.includes(key(q, r))) continue;
      const id = key(q, r),
        well = wells.includes(id),
        home = id === tower;
      const x = (q + r / 2) * gap,
        z = (r * gap * Math.sqrt(3)) / 2;
      cells[id] = {
        id,
        x,
        z,
        q,
        r,
        well,
        home,
        path: neighbors.map(([a, b]) => key(q + a, r + b)),
        raw: well || home ? 0 : 1 + Math.floor(rng() * 4),
        sun: rng() > 0.5,
        seen: home || well,
        linked: home,
        parent: null,
      };
    }
  const s = {
    chart,
    seed,
    unlocked,
    wells,
    cells,
    boons: [],
    offers: [],
    status: "play",
    energy: map.energy,
    steps: map.budget,
    turn: 0,
    claimed: 0,
    ship: { x: 0, z: 0, vx: 0, vz: 0 },
    focus: tower,
    target: null,
  };
  return s;
}
export function frontier(s, id) {
  const c = s.cells[id];
  return !!c && !c.linked && c.path.some((k) => s.cells[k]?.linked);
}
export function cost(s, id) {
  const c = s.cells[id];
  if (!c.raw) return 0;
  const match = c.sun === (s.turn % 2 === 0) || s.boons.includes("tide");
  const forge = c.raw >= 3 && s.boons.includes("forge");
  return Math.max(1, c.raw - Number(match) - Number(forge));
}
export function legal(s, id) {
  return s.status === "play" && s.steps > 0 && frontier(s, id) && cost(s, id) <= s.energy;
}
export function direct(s, id) {
  if (s.status !== "play" || !s.cells[id]) return false;
  s.target = id;
  return true;
}
// The scout floats in world space. Steering and click-to-fly use the same
// acceleration model and always uncover islands by proximity, never by click.
export function tick(s, x = 0, z = 0) {
  if (s.status !== "play") return;
  const p = s.ship;
  if (x || z) s.target = null;
  const target = s.cells[s.target];
  if (target) {
    x = target.x - p.x;
    z = target.z - p.z;
  }
  const d = Math.hypot(x, z);
  const speed = target ? Math.min(10, d * 15) : 6;
  const vx = d ? (speed * x) / d : 0,
    vz = d ? (speed * z) / d : 0;
  p.vx += (vx - p.vx) * 0.38;
  p.vz += (vz - p.vz) * 0.38;
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  const radius = charts[s.chart].radius * gap,
    bound = radius * 0.866026;
  p.z = Math.max(-bound, Math.min(bound, p.z));
  const edge = radius - Math.abs(p.z) / Math.sqrt(3);
  p.x = Math.max(-edge, Math.min(edge, p.x));
  if (target && d < 0.045) {
    p.x = target.x;
    p.z = target.z;
    p.vx = p.vz = 0;
    s.target = null;
  }
  s.focus = null;
  for (const c of Object.values(s.cells)) {
    if (Math.hypot(p.x - c.x, p.z - c.z) < 0.79) {
      c.seen = true;
      s.focus = c.id;
      break;
    }
  }
}

function check(s) {
  if (s.claimed === s.wells.length) {
    s.status = "won";
    return;
  }
  if (!s.steps || !Object.keys(s.cells).some((id) => legal(s, id))) s.status = "lost";
}
export function build(s) {
  const id = s.focus,
    c = s.cells[id];
  if (!c?.seen || s.target || !legal(s, id)) return false;
  c.parent = c.path.find((k) => s.cells[k]?.linked);
  s.energy -= cost(s, id);
  c.linked = true;
  s.steps--;
  s.turn++;
  if (c.well) {
    s.claimed++;
    s.energy += 1 + (s.boons.includes("vault") ? 2 : 0);
    if (s.claimed < s.wells.length) {
      s.offers = candidates(s);
      s.status = "draft";
      return true;
    }
  }
  check(s);
  return true;
}
export function choose(s, id) {
  if (s.status !== "draft" || !s.offers.includes(id)) return false;
  s.boons.push(id);
  s.offers = [];
  s.status = "play";
  if (id === "cache") s.energy += 3;
  if (id === "sail") {
    s.energy++;
    s.steps++;
  }
  if (id === "lens") {
    s.energy += 2;
    Object.values(s.cells).forEach((c) => (c.seen = true));
  }
  check(s);
  return true;
}

// Each of these tides has a verified route on all three charts.
export const tides = [7, 2, 3, 9, 14, 16, 23, 32];
