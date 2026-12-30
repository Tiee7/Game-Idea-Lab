// Ground coordinates in metres. Heading zero looks north (+z).
export const boundary = 14;
export const cover = [
  [-9, -4, -5, 0, 4, "aqua"],
  [3.8, -5, 8, -1.5, 3.15, "rust"],
  [-8.5, 5, -3, 8, 3.1, "rust"],
  [3, 4, 6.5, 9, 5.6, "aqua"],
  [-1.8, 8, 1.2, 10, 2.2, "navy"],
  [-8, -9, -5, -7.2, 2.4, "navy"],
];
export const pad = { x: 0, z: 1 };
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const bearing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const point = (x, z) => ({ x, z });

function walkable(x, z, r) {
  return (
    Math.max(Math.abs(x), Math.abs(z)) <= boundary - r &&
    !cover.some(([l, n, h, f]) => x > l - r && x < h + r && z > n - r && z < f + r)
  );
}

// Segment against vertical walls, with optional clearance for moving drones.
export function visible(a, b, r = 0) {
  return !cover.some(([l, n, h, f]) => {
    const dx = b.x - a.x || 1e-9,
      dz = b.z - a.z || 1e-9;
    const x0 = (l - r - a.x) / dx,
      x1 = (h + r - a.x) / dx;
    const z0 = (n - r - a.z) / dz,
      z1 = (f + r - a.z) / dz;
    return (
      Math.max(0, Math.min(x0, x1), Math.min(z0, z1)) < Math.min(1, Math.max(x0, x1), Math.max(z0, z1))
    );
  });
}

// Route round cover via a tiny visibility graph, with direct pursuit in the open.
const corners = cover.flatMap(([l, n, h, f]) =>
  [l - 0.66, h + 0.66].flatMap((x) => [point(x, n - 0.66), point(x, f + 0.66)]),
);
const costs = corners.map((a) => corners.map((b) => (visible(a, b, 0.45) ? distance(a, b) : Infinity)));
for (let k = 0; k < corners.length; k++)
  costs.forEach((row, i) => row.forEach((d, j) => (row[j] = Math.min(d, costs[i][k] + costs[k][j]))));
function nextStep(a, b) {
  let best = Infinity,
    dest = b;
  corners.forEach((c, i) => {
    if (!visible(a, c, 0.45)) return;
    corners.forEach((d, j) => {
      const len = distance(a, c) + costs[i][j] + distance(d, b);
      if (len < best && visible(d, b, 0.32)) {
        best = len;
        dest = c;
      }
    });
  });
  return dest;
}
function move(p, dx, dz, r) {
  if (walkable(p.x + dx, p.z, r)) p.x += dx;
  if (walkable(p.x, p.z + dz, r)) p.z += dz;
}

function spawn(s) {
  const positions =
    s.wave === 1
      ? s.east
        ? [
            [5, 1.5],
            [1.2, 3.3],
            [2, -0.4],
          ]
        : [
            [0, -4.6],
            [-2.7, -1],
            [2.9, 0.5],
          ]
      : [
          [-11, 11],
          [11, 11],
          [0, -11],
          [-11, -11],
          [11, -10],
          [0, 12],
        ]
          .sort(([x, z], [u, v]) => distance(s.player, point(u, v)) - distance(s.player, point(x, z)))
          .slice(s.wave - 2, s.wave + 1);
  s.drones = positions.map(([x, z], i) => ({
    x,
    z,
    hp: 2,
    id: i,
    phase: (i + s.wave) % 2 ? "amber" : "cyan",
    phaseTimer: 1.2 + 0.35 * (i % 3),
    flash: 0,
    cooldown: 1.65 + 0.85 * i,
    lock: null,
    charge: 0,
    route: 0,
    flank: i === 1 ? -1 : 1,
  }));
  s.between = 0;
  s.repair = true;
}

export function create(east = false) {
  const s = {
    east,
    player: east ? { x: 11.2, z: 1.5, angle: -Math.PI / 2 } : { x: 0, z: -11, angle: 0 },
    status: "ready",
    wave: 1,
    kills: 0,
    hp: 100,
    ammo: 8,
    reload: 0,
    cooldown: 0,
    time: 0,
    steps: 0,
    hit: 0,
    damage: 0,
    burst: 0,
    heal: 0,
    phase: "cyan",
    phaseCooldown: 0,
    phaseFlash: 0,
    phaseMisses: 0,
    notice: "",
    noticeTime: 0,
    effects: [],
  };
  spawn(s);
  return s;
}
export function toggle(s) {
  if (s.status === "running") s.status = "paused";
  else if (s.status === "ready" || s.status === "paused") s.status = "running";
}
export function reload(s) {
  if (s.status === "running" && !s.reload && s.ammo < 8) s.reload = 1.3;
}

export function phaseShift(s) {
  if (s.status !== "running" || s.reload || s.phaseCooldown > 0) return false;
  s.phase = s.phase === "cyan" ? "amber" : "cyan";
  s.phaseCooldown = 1.55;
  s.phaseFlash = 0.34;
  s.notice = `已切至${s.phase === "cyan" ? "青" : "琥珀"}相位 · 旧位置已广播`;
  s.noticeTime = 1.05;
  // The phase carrier is loud: the nearest idle enemy commits to the pilot's
  // current location. Moving during its warning still breaks the shot.
  const nearest = s.drones
    .filter((d) => !d.lock && visible(d, s.player))
    .sort((a, b) => distance(s.player, a) - distance(s.player, b))[0];
  if (nearest) {
    nearest.lock = point(s.player.x, s.player.z);
    nearest.charge = 0.96;
  }
  return true;
}

export function aimed(s) {
  const p = s.player;
  let target,
    nearest = Infinity;
  for (const d of s.drones) {
    const angle = bearing(p, d) - p.angle;
    const len = distance(p, d);
    if (
      len < nearest &&
      Math.cos(angle) > 0 &&
      Math.abs(Math.sin(angle)) * len < 0.68 + len * 0.023 &&
      visible(p, d)
    ) {
      target = d;
      nearest = len;
    }
  }
  return target;
}
export function shoot(s) {
  if (s.status !== "running" || s.reload || s.cooldown || !s.ammo) return;
  s.cooldown = 0.195;
  s.burst = 0.11;
  if (--s.ammo === 0) reload(s);
  const d = aimed(s);
  if (!d) return;
  d.flash = 0.125;
  s.hit = 0.19;
  if (d.phase !== s.phase) {
    s.phaseMisses++;
    s.notice = "相位不合 · 弹药白耗";
    s.noticeTime = 0.9;
    return;
  }
  if (--d.hp) return;
  s.kills++;
  s.effects.push({ ...point(d.x, d.z), life: 0.56, type: "burst" });
  s.drones = s.drones.filter((o) => o !== d);
  if (!s.drones.length) {
    if (s.wave === 3) s.status = "won";
    else s.between = 2;
  }
}

function patrol(s, d, dt) {
  const p = s.player,
    dist = distance(p, d),
    exposed = visible(d, p);
  d.cooldown -= dt;
  d.flash = Math.max(0, d.flash - dt);
  d.phaseTimer -= dt;
  if (d.phaseTimer <= 0 && !d.lock) {
    d.phase = d.phase === "cyan" ? "amber" : "cyan";
    d.phaseTimer = 1.35 + 0.32 * (d.id % 3);
  }
  if (d.lock) {
    d.charge -= dt;
    if (d.charge <= 0) {
      s.effects.push({ x: d.x, z: d.z, to: d.lock, type: "bolt", life: 0.2 });
      if (distance(p, d.lock) < 1.05 && exposed) {
        s.hp = Math.max(0, s.hp - 16);
        s.damage = 0.45;
        if (!s.hp) s.status = "lost";
      }
      d.lock = null;
      d.cooldown = 3.5 - s.wave * 0.4;
    }
    return;
  }
  if (exposed && d.cooldown <= 0 && dist < 16) {
    d.lock = point(p.x, p.z);
    d.charge = 1.28 - 0.12 * s.wave;
    return;
  }
  if (s.time < 1) return;
  d.route -= dt;
  if (!exposed && d.route <= 0) {
    d.dest = nextStep(d, p);
    d.route = 0.4;
  }
  const heading = bearing(d, exposed ? p : d.dest || p);
  const advance = exposed ? clamp((dist - 5) / 2, -1, 1) : 1;
  const side = exposed ? d.flank * 0.62 : 0;
  const speed = dt * (1.35 + s.wave * 0.29);
  const dx = (Math.sin(heading) * advance + Math.cos(heading) * side) * speed;
  const dz = (Math.cos(heading) * advance - Math.sin(heading) * side) * speed;
  if (!walkable(d.x + dx, d.z + dz, 0.45)) d.flank *= -1;
  move(d, dx, dz, 0.45);
}

export function step(s, input, dt) {
  if (s.status !== "running") return;
  s.time += dt;
  for (const k of ["cooldown", "burst", "hit", "heal", "damage", "phaseCooldown", "phaseFlash", "noticeTime"]) s[k] = Math.max(0, s[k] - dt);
  if (s.reload) {
    s.reload = Math.max(0, s.reload - dt);
    if (!s.reload) s.ammo = 8;
  }
  if (s.between) {
    s.between = Math.max(0, s.between - dt);
    if (!s.between) {
      s.wave++;
      spawn(s);
    }
  }
  const p = s.player,
    f = input.forward || 0,
    side = input.side || 0;
  p.angle += (input.turn || 0) * 2.25 * dt;
  const u = Math.sin(p.angle),
    v = Math.cos(p.angle);
  const speed = (dt * 5.55) / Math.max(1, Math.hypot(f, side));
  move(p, (u * f + v * side) * speed, (v * f - u * side) * speed, 0.36);
  if (f || side) s.steps += dt * 10;
  if (s.repair && s.hp < 100 && distance(p, pad) < 1.35) {
    s.repair = false;
    s.hp = Math.min(100, s.hp + 35);
    s.heal = 0.85;
  }
  s.effects = s.effects.filter((e) => (e.life -= dt) > 0);
  if (input.fire) shoot(s);
  for (const d of s.drones) {
    patrol(s, d, dt);
    if (s.status === "lost") break;
  }
}
