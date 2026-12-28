// Nautical chart coordinates. One turn is a fixed number of integration samples,
// independent of the animation clock. Preview and voyage consume the same course.
export const charts = [
  [
    "白礁湾",
    6,
    [111, 446],
    [829, 418],
    [
      [265, 332],
      [468, 191],
      [694, 213],
    ],
    [
      [392, 427, 69],
      [674, 396, 52],
      [213, 116, 48],
    ],
    [0, 0],
  ],
  [
    "北溟海峡",
    7,
    [110, 438],
    [464, 431],
    [
      [158, 211],
      [391, 125],
      [560, 320],
      [787, 427],
    ],
    [
      [310, 288, 62],
      [649, 142, 71],
      [628, 462, 48],
    ],
    [0.19, 0.02],
  ],
  [
    "巨轮锚地",
    7,
    [816, 133],
    [387, 96],
    [
      [664, 278],
      [808, 451],
      [531, 474],
      [233, 385],
      [166, 116],
    ],
    [
      [428, 252, 86],
      [666, 417, 51],
      [234, 224, 38],
    ],
    [-0.14, 0.03],
  ],
  [
    "云门外港",
    8,
    [129, 265],
    [709, 436],
    [
      [206, 453],
      [430, 331],
      [385, 115],
      [664, 164],
      [807, 328],
    ],
    [
      [245, 228, 50],
      [526, 169, 61],
      [573, 429, 73],
      [774, 227, 26],
    ],
    [0.08, -0.11],
  ],
  [
    "永昼群岛",
    8,
    [816, 435],
    [138, 122],
    [
      [676, 255],
      [744, 114],
      [468, 124],
      [233, 270],
      [164, 472],
      [453, 424],
    ],
    [
      [389, 259, 49],
      [580, 394, 56],
      [278, 402, 45],
      [816, 251, 47],
    ],
    [-0.13, 0.07],
  ],
  [
    "沉海回响",
    9,
    [462, 465],
    [497, 234],
    [
      [224, 433],
      [147, 230],
      [303, 103],
      [571, 135],
      [811, 237],
      [751, 444],
    ],
    [
      [334, 268, 89],
      [640, 302, 74],
      [493, 388, 31],
      [172, 331, 34],
    ],
    [0.13, -0.05],
  ],
];
export const frames = 60;
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const coord = ([x, y]) => ({ x, y });
const moving = (tuple) => ({ ...coord(tuple), vx: 0, vy: 0 });
export function start(i = 0) {
  const [name, fuel, pos, hunter, buoys, isles, drift] = charts[i];
  const s = {
    i,
    name,
    fuel,
    player: moving(pos),
    hunter: moving(hunter),
    buoys: buoys.map(coord),
    isles: isles.map(([x, y, r]) => ({ x, y, r })),
    drift: coord(drift),
    turn: 1,
    state: "plan",
    built: [],
    history: [],
    cause: "",
  };
  const goal = s.buoys[0];
  s.bearing = Math.atan2(goal.y - s.player.y, goal.x - s.player.x);
  s.power = Math.round(clamp(distance(s.player, goal), 100, 296));
  return s;
}
function move(v, s) {
  v.x += v.vx;
  v.y += v.vy;
  for (const [axis, vel, lo, hi] of [
    ["x", "vx", 48, 912],
    ["y", "vy", 69, 533],
  ]) {
    if (v[axis] < lo || v[axis] > hi) {
      v[axis] = clamp(v[axis], lo, hi);
      v[vel] *= -0.78;
    }
  }
  for (const island of s.isles) {
    const r = island.r + 16,
      d = distance(v, island);
    if (d < r) {
      const nx = d ? (v.x - island.x) / d : 1,
        ny = d ? (v.y - island.y) / d : 0;
      v.x = island.x + nx * r;
      v.y = island.y + ny * r;
      const speed = nx * v.vx + ny * v.vy;
      if (speed < 0) {
        v.vx -= 1.86 * speed * nx;
        v.vy -= 1.86 * speed * ny;
      }
    }
  }
}
export function vector(s, dx, dy) {
  if (s.state !== "plan" || !Number.isFinite(dx + dy) || Math.hypot(dx, dy) < 2) return;
  s.bearing = Math.atan2(dy, dx);
  s.power = clamp(Math.hypot(dx, dy), 44, 304);
}
export function path(s) {
  const p = { ...s.player },
    points = [{ ...p }];
  const drag = 0.99;
  const factor = (s.power * (1 - drag)) / (1 - drag ** frames);
  p.vx += factor * Math.cos(s.bearing);
  p.vy += factor * Math.sin(s.bearing);
  for (let t = 0; t < frames; t++) {
    p.vx += s.drift.x * 0.1;
    p.vy += s.drift.y * 0.1;
    move(p, s);
    points.push({ ...p });
    p.vx *= drag;
    p.vy *= drag;
  }
  return points;
}
export function pursue(s, target) {
  // Steer a pursuit craft around the nearest shoal, choosing the clearer flank.
  const h = { ...s.hunter },
    points = [{ ...h }],
    speed = (68 + s.i * 5) / frames;
  for (let t = 0; t < frames; t++) {
    let yaw = Math.atan2(target.y - h.y, target.x - h.x);
    for (const b of s.isles) {
      const dist = distance(b, h),
        ang = Math.atan2(b.y - h.y, b.x - h.x) - yaw;
      if (dist > b.r + 51 || Math.cos(ang) <= 0 || Math.abs(Math.sin(ang) * dist) > b.r + 18) continue;
      const side = Math.sin(ang) > 0 ? -1 : 1;
      yaw = Math.atan2(b.y - h.y, b.x - h.x) + side * Math.asin(Math.min(1, (b.r + 17) / dist));
      break;
    }
    h.vx = Math.cos(yaw) * speed;
    h.vy = Math.sin(yaw) * speed;
    move(h, s);
    points.push({ ...h });
    if (distance(h, target) < 34) break;
  }
  return points;
}
export function plan(s) {
  if (s.state !== "plan") return null;
  const ship = path(s),
    start = s.hunter;
  const built = s.built.slice(),
    pickup = [];
  let caught = false;
  for (const [step, p] of ship.entries()) {
    if (distance(p, start) < 34) {
      caught = true;
      ship.length = step + 1;
      break;
    }
    s.buoys.forEach((b, i) => {
      if (!built.includes(i) && distance(p, b) < 37) {
        built.push(i);
        pickup.push({ step, i });
      }
    });
    if (built.length === s.buoys.length) {
      ship.length = step + 1;
      break;
    }
  }
  const rescued = built.length === s.buoys.length;
  const rival = caught || rescued ? [start] : pursue(s, ship.at(-1));
  if (distance(rival.at(-1), ship.at(-1)) < 34) caught = true;
  return { ship, rival, pickup, built, caught, rescued };
}
export function sail(s) {
  const route = plan(s);
  if (!route) return;
  s.state = "sailing";
  s.route = route;
  s.tick = 0;
  s.fuel--;
}
export function advance(s) {
  if (s.state !== "sailing") return;
  const { ship, rival, caught, rescued, pickup } = s.route;
  s.tick++;
  if (s.tick < ship.length) {
    s.player = { ...ship[s.tick] };
    for (const b of pickup) if (b.step <= s.tick && !s.built.includes(b.i)) s.built.push(b.i);
    return;
  }
  const t = s.tick - ship.length + 1;
  if (t < rival.length) {
    s.hunter = { ...rival[t] };
    return;
  }
  s.history.push(ship);
  s.player.vx *= 0.57;
  s.player.vy *= 0.57;
  s.route = null;
  if (caught) {
    s.state = "lost";
    s.cause = "巡逻艇截停了航船";
  } else if (rescued) s.state = "won";
  else if (!s.fuel) {
    s.state = "lost";
    s.cause = "燃料耗尽";
  } else {
    s.state = "plan";
    s.turn++;
  }
}
