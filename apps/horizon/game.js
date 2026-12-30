export const tau = Math.PI * 2;
export const islands = [
  [142, 424, 78, 1, -0.12, "母港"],
  [285, 176, 74, 1, 0.52, "风岬"],
  [649, 137, 62, 1, 1.84, "玻璃岛"],
  [1031, 221, 89, 2, 2.39, "盐碱湾"],
  [1019, 548, 75, 2, 3.3, "铁港"],
  [685, 663, 80, 1, 4.26, "钟礁"],
  [343, 615, 67, 1, 5.14, "水塔"],
  [485, 367, 59, 0, 0, "断崖"],
  [825, 429, 67, 0, 0, "黑石"],
].map(([x, y, r, cores, a, name], id) => ({
  id,
  x,
  y,
  r,
  cores,
  name,
  dock: [x + (r + 29) * Math.cos(a), y + (r + 29) * Math.sin(a)],
}));
export const ports = islands.slice(0, 7);
export const products = ["机库", "铸厂", "护甲"];
export const goals = [2, 3, 3, 4, 4];
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const pilotRadius = 10;
const inside = (p, extra) => islands.some((k) => distance([k.x, k.y], p) < k.r + extra);
export function clear(a, b, pad = 0) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    len = dx * dx + dy * dy;
  for (const { x, y, r } of islands) {
    const t = len ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / len)) : 0;
    if (Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < r + pad) return false;
  }
  return true;
}
// Visibility graph around each headland. The same coastlines block light and boats.
const coast = islands
  .flatMap(({ x, y, r }) =>
    Array.from({ length: 12 }, (_, i) => [
      x + (r + 17) * Math.cos((i * tau) / 12),
      y + (r + 17) * Math.sin((i * tau) / 12),
    ]),
  )
  .filter((p) => !inside(p, pilotRadius));
const valid = (a, b) => clear(a, b, pilotRadius);
const edges = coast.map((v) => coast.map((w) => (valid(v, w) ? distance(v, w) : Infinity)));
export function plan(from, to) {
  if (
    to[0] < 14 ||
    to[0] > 1186 ||
    to[1] < 14 ||
    to[1] > 786 ||
    to.some((v) => !Number.isFinite(v)) ||
    inside(to, pilotRadius)
  )
    return null;
  if (valid(from, to)) return { route: [to], length: distance(from, to) };
  const best = coast.map((p) => (valid(from, p) ? distance(from, p) : Infinity)),
    prev = coast.map(() => -1),
    closed = new Set();
  let end = -1,
    length = Infinity;
  while (true) {
    let k = -1;
    for (let j = 0; j < coast.length; j++)
      if (!closed.has(j) && best[j] < length && (k < 0 || best[j] < best[k])) k = j;
    if (k < 0) break;
    closed.add(k);
    const alt = best[k] + distance(coast[k], to);
    if (alt < length && valid(coast[k], to)) {
      end = k;
      length = alt;
    }
    edges[k].forEach((cost, j) => {
      if (cost + best[k] < best[j]) {
        best[j] = cost + best[k];
        prev[j] = k;
      }
    });
  }
  if (end < 0) return null;
  const route = [to];
  for (let k = end; k >= 0; k = prev[k]) route.unshift(coast[k]);
  return { length, route };
}
export const capacity = (s) => 4 + s.levels[0];
export const hull = (s) => 4 + s.levels[2];
export const required = (s) => goals[s.wave];
export const slots = (s) => s.cargo.reduce((n, p) => n + p.count, 0);
export const income = (s) => s.cargo.reduce((n, p) => n + p.pay + s.levels[1], 0);
export function begin(wave = 0, levels = [0, 0, 0], cash = 0) {
  return {
    wave,
    levels: [...levels],
    cash,
    phase: "chart",
    hp: 4 + levels[2],
    fuel: 1730 + wave * 115,
    pos: [...ports[0].dock],
    rot: 0,
    goal: -1,
    route: [],
    cargo: [],
    used: [],
    clock: 0,
    acc: 0,
    cool: 0,
    shot: 0,
    decoy: 0,
    blocked: 0,
    result: "",
    notify: 0,
  };
}
export function enemy(s) {
  const t = s.clock * 0.41 + s.wave * 1.17;
  return {
    x: 648 + 90 * Math.cos(t),
    y: 368 + 77 * Math.sin(t),
    angle: s.clock * (0.67 + s.wave * 0.07) + 1.63 + s.wave * 2.06,
    reach: 522,
  };
}
export function sees({ x, y, angle, reach }, p) {
  const a = Math.atan2(p[1] - y, p[0] - x);
  return Math.cos(angle - a) > Math.cos(0.42) && distance([x, y], p) < reach && clear([x, y], p);
}
export function beam(origin, a) {
  const { x, y, reach } = origin,
    dx = Math.cos(a),
    dy = Math.sin(a);
  let d = reach;
  for (const k of islands) {
    const t = (k.x - x) * dx + (k.y - y) * dy;
    const h = Math.abs((k.x - x) * dy - (k.y - y) * dx);
    if (h < k.r && t > 0) d = Math.min(d, t - Math.sqrt(k.r * k.r - h * h));
  }
  return [x + d * dx, y + d * dy];
}
export function canEnter(s, id) {
  return (
    Number.isInteger(id) &&
    id >= 0 &&
    id < ports.length &&
    (!id ? slots(s) >= required(s) : !s.used.includes(id))
  );
}
export function travel(s, id, point = null) {
  if (!["chart", "sail"].includes(s.phase)) return false;
  const free = id === -1 && Array.isArray(point) && point.length === 2;
  if (!free && !canEnter(s, id)) return false;
  const path = plan(s.pos, free ? point : ports[id].dock);
  if (!path || path.length > s.fuel) return false;
  s.phase = "sail";
  s.route = path.route;
  s.goal = id;
  if (id === 0 && s.shot === 0 && s.cool <= 0) s.shot = 0.001;
  return true;
}
export function choices(s) {
  const k = ports[s.goal];
  if (!k || !k.id) return [];
  return [
    { count: k.cores, pay: 2, label: k.cores === 2 ? "拆卸机芯" : "回收护板" },
    { count: 1, pay: 5, label: "回收精矿" },
  ].filter((p) => p.count + slots(s) <= capacity(s));
}
export function reachable(s) {
  return ports.filter(({ id, dock }) => canEnter(s, id) && plan(s.pos, dock)?.length <= s.fuel + 0.001);
}
function check(s) {
  const choices = reachable(s);
  if (!choices.length || (slots(s) < required(s) && choices.every((v) => !v.id))) {
    s.phase = "lost";
    s.result = "stranded";
  }
}
export function salvage(s, i) {
  if (s.phase !== "loot") return false;
  const site = ports[s.goal],
    items = choices(s);
  if (i !== -1 && !(Number.isInteger(i) && items[i])) return false;
  if (i !== -1) {
    if (items[i].label === "回收护板") s.hp = Math.min(hull(s), s.hp + 1);
    s.cargo.push({ ...items[i], id: site.id });
    s.used.push(site.id);
  }
  s.goal = -1;
  s.route = [];
  s.phase = "chart";
  check(s);
  return true;
}
export function cue(s) {
  if (!s.shot || s.phase !== "sail") return "idle";
  return s.shot < 0.78 ? "early" : s.shot <= 1.42 ? "hit" : "late";
}
const shotCooldown = 1.6;
export function decoy(s) {
  if (cue(s) === "idle") return false;
  const state = cue(s);
  s.result = state;
  s.notify = s.clock;
  s.shot = 0;
  s.cool = shotCooldown;
  if (state === "hit") {
    s.blocked++;
    s.decoy = 0.58;
  } else if (--s.hp <= 0) s.phase = "lost";
  return true;
}
function advanceOne(s, dt) {
  s.clock += dt;
  s.cool = Math.max(0, s.cool - dt);
  s.decoy = Math.max(0, s.decoy - dt);
  const rival = enemy(s);
  if (s.shot > 0) {
    s.shot += dt;
    if (s.shot >= 1.65) decoy(s);
  } else if (!s.cool && sees(rival, s.pos)) s.shot = 0.001;
  if (s.phase !== "sail") return;
  if (s.route.length) {
    const to = s.route[0],
      d = distance(s.pos, to),
      step = Math.min(176 * dt, d, s.fuel);
    s.rot = Math.atan2(to[1] - s.pos[1], to[0] - s.pos[0]);
    s.pos = [s.pos[0] + step * Math.cos(s.rot), s.pos[1] + step * Math.sin(s.rot)];
    s.fuel -= step;
    if (d - step < 1e-6) s.route.shift();
  }
  if (!s.route.length && !s.shot) {
    if (s.goal > 0) s.phase = "loot";
    else if (s.goal < 0) {
      s.phase = "chart";
      check(s);
    } else if (slots(s) < required(s)) {
      s.phase = "lost";
      s.result = "short";
    } else {
      s.cash += income(s);
      s.phase = s.wave === 4 ? "won" : "dock";
    }
  }
}
export function advance(s, dt) {
  if (s.phase !== "sail" || !Number.isFinite(dt) || dt <= 0) return;
  s.acc += dt;
  while (s.acc >= 1 / 90 && s.phase === "sail") {
    s.acc -= 1 / 90;
    advanceOne(s, 1 / 90);
  }
}
export const price = (s, i) => 6 + 4 * s.levels[i];
export function buy(s, i) {
  if (s.phase !== "dock" || ![0, 1, 2].includes(i) || s.levels[i] >= 3 || price(s, i) > s.cash)
    return false;
  s.cash -= price(s, i);
  s.levels[i]++;
  return true;
}
export function next(s) {
  if (s.phase !== "dock") return false;
  Object.assign(s, begin(s.wave + 1, s.levels, s.cash));
  return true;
}
// Restore a departure or port checkpoint; never resume inside an active missile window.
export function restore(data) {
  if (
    !data ||
    !Number.isInteger(data.wave) ||
    !goals[data.wave] ||
    !Array.isArray(data.levels) ||
    data.levels.length !== 3 ||
    data.levels.some((k) => !Number.isInteger(k) || k < 0 || k > 3) ||
    !Number.isInteger(data.cash) ||
    data.cash < 0 ||
    data.cash > 400 ||
    !["chart", "dock", "won"].includes(data.phase)
  )
    throw Error("Invalid port");
  const s = begin(data.wave, data.levels, data.cash);
  if (data.phase !== "chart") {
    if ((data.phase === "won") !== (s.wave === 4)) throw Error("Invalid wave");
    s.phase = data.phase;
    return s;
  }
  const { cool = 0 } = data;
  if (
    !Array.isArray(data.cargo) ||
    !Array.isArray(data.pos) ||
    !plan(ports[0].dock, data.pos) ||
    ![data.fuel, data.hp, data.clock, cool].every(Number.isFinite) ||
    cool < 0 ||
    cool > shotCooldown ||
    data.hp < 1 ||
    data.hp > hull(s) ||
    data.fuel < 0 ||
    data.fuel > s.fuel
  )
    throw Error("Invalid vessel");
  for (const p of data.cargo) {
    if (!canEnter(s, p.id) || !p.id) throw Error("Invalid cargo");
    s.goal = p.id;
    const part = choices(s).find((v) => v.count === p.count && v.pay === p.pay);
    if (!part) throw Error("Invalid manifest");
    s.cargo.push({ ...part, id: p.id });
    s.used.push(p.id);
  }
  s.goal = -1;
  s.cool = cool;
  for (const name of ["pos", "fuel", "clock", "hp"]) s[name] = data[name];
  check(s);
  return s;
}
