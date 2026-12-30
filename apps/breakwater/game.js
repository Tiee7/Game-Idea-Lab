// Chart coordinates in metres. +x is east and +z is south.
export const rocks = [
  { x: -15, z: -4, r: 2.45 },
  { x: -3, z: 1, r: 2.15 },
  { x: 7.3, z: -1.6, r: 2 },
  { x: 16, z: 4, r: 1.6 },
  { x: -14, z: 10, r: 1.5 },
];
export const ports = [
  { x: -9, origin: 5.4, end: -6.5, edge: -0.3, name: "铸锚湾", quota: 2 },
  { x: 2.4, origin: -6, end: 6.5, edge: 8.2, name: "冷凝塔", quota: 2 },
  { x: 12, origin: 6, end: -6.5, edge: 18, name: "东堤闸", quota: 2 },
];
const patrols = [
  [
    [-13.2, 0.8],
    [-5.2, -5.1],
  ],
  [
    [-2.7, -7.9],
    [6.3, 4.6],
    [1.7, 1.3],
  ],
  [
    [11, -8.9],
    [15.6, -2.7],
    [8.9, 4.4],
    [11.7, 0],
  ],
];
export const dt = 1 / 60,
  reach = 4.7,
  pulseRadius = 10,
  speed = 7.6;
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function clearSight(a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    d = dx * dx + dz * dz || 1;
  return !rocks.some((r) => {
    const f = clamp(((r.x - a.x) * dx + (r.z - a.z) * dz) / d, 0, 1);
    return Math.hypot(a.x + dx * f - r.x, a.z + dz * f - r.z) < r.r;
  });
}
export function cargo(s) {
  const p = ports[s.zone];
  return { x: p.x, z: p.origin + (p.end - p.origin) * s.progress };
}
function spawn(s) {
  return patrols[s.zone].map(([x, z], i) => {
    const life = (s.zone === 2 && i === 0 ? 5 : 3) + (s.hard ? 1 : 0);
    return { x, z, hp: life, max: life, stun: 0, flash: 0, respawn: 0, clock: 1.3 + i * 1.1, lock: null };
  });
}
function boat(i) {
  return {
    x: i ? -5.8 : -9,
    z: i ? 7.9 : 8.5,
    a: Math.PI,
    yaw: Math.PI,
    heat: 0,
    jam: 0,
    cooldown: 0,
    burst: 0,
    beam: null,
    vx: 0,
    vz: 0,
    drive: false,
  };
}
export function create(hard = false, duo = false) {
  const s = {
    status: "ready",
    hard,
    time: 0,
    left: hard ? 65 : 90,
    hp: hard ? 4 : 6,
    max: hard ? 4 : 6,
    zone: 0,
    progress: 0,
    stock: [0, 0, 0],
    kills: 0,
    pulses: 2,
    pulse: null,
    damage: 0,
    movers: -1,
    notice: "",
    ttl: 0,
    boats: duo ? [boat(0), boat(1)] : [boat(0)],
  };
  s.drones = spawn(s);
  return s;
}
export function toggle(s) {
  if (s.status === "ready" || s.status === "paused") s.status = "live";
  else if (s.status === "live") s.status = "paused";
}
export function canLink(s, b) {
  const c = cargo(s);
  return distance(b, c) <= reach && clearSight(b, c);
}
function steer(b, n) {
  const da = Math.atan2(Math.sin(n - b.a), Math.cos(n - b.a));
  b.a += da * 0.18;
}
function move(s, b, u, mover) {
  const p = ports[s.zone],
    c = cargo(s),
    dir = Math.sign(p.end - p.origin);
  let x = u.x || 0,
    z = u.z || 0;
  if (mover) {
    // Follow the pair without teleporting the tug. The convoy rides a fixed guide cable.
    x = (c.x - b.x) * 0.7;
    z = (c.z - dir * 2.65 - b.z) * 0.7 + dir * 0.34;
  }
  const scale = speed / Math.max(1, Math.hypot(x, z));
  b.vx += (x * scale - b.vx) * 0.21;
  b.vz += (z * scale - b.vz) * 0.21;
  if (mover) steer(b, dir < 0 ? Math.PI : 0);
  else if (Math.hypot(b.vx, b.vz) > 0.4) steer(b, Math.atan2(b.vx, b.vz));
  b.x += b.vx * dt;
  b.z += b.vz * dt;
  for (const r of rocks) {
    const d = distance(b, r),
      size = r.r + 0.86;
    if (d < size) {
      b.x = r.x + ((b.x - r.x) * size) / (d || 1);
      b.z = r.z + ((b.z - r.z) * size) / (d || 1);
    }
  }
  // Keep both tugs outside the floats, including those already unloaded at a quay.
  for (let i = 0; i <= s.zone; i++) {
    const x = ports[i].x,
      z = i === s.zone ? c.z : ports[i].end;
    const dx = b.x - x,
      dz = b.z - z;
    const ox = 2.7 - Math.abs(dx),
      oz = 2.25 - Math.abs(dz);
    if (ox > 0 && oz > 0) {
      if (ox < oz) b.x += ox * (Math.sign(dx) || 1);
      else b.z += oz * (Math.sign(dz) || -dir);
    }
  }
  b.x = clamp(b.x, -18, p.edge);
  b.z = clamp(b.z, -11.5, 11.5);
  b.drive = mover;
}
// A manual bearing is used when pointing. With space, interrupt imminent locks first.
export function target(s, b, aim) {
  let best = null,
    rank = Infinity;
  for (const d of s.drones) {
    if (!d.hp || !clearSight(b, d)) continue;
    const dist = distance(b, d);
    if (dist > 15.8) continue;
    let cost = dist;
    if (aim) {
      const cross = (aim.x - b.x) * (d.z - b.z) - (aim.z - b.z) * (d.x - b.x);
      const nx = aim.x - b.x,
        nz = aim.z - b.z;
      if (
        (nx * (d.x - b.x) + nz * (d.z - b.z) < 0 || Math.abs(cross) > 1.03 * Math.hypot(nx, nz)) &&
        distance(d, aim) > 1.35
      )
        continue;
      cost = dist + Math.abs(cross) * 0.06;
    } else if (d.lock) cost = d.clock * 3 - 18;
    else if (!d.stun) cost = d.clock + dist * 0.22;
    if (cost < rank) {
      best = d;
      rank = cost;
    }
  }
  return best;
}
function gun(s, b, u) {
  b.burst = Math.max(0, b.burst - dt);
  b.cooldown = Math.max(0, b.cooldown - dt);
  b.jam = Math.max(0, b.jam - dt);
  b.heat = Math.max(0, b.heat - dt * (b.jam ? 0.7 : u.fire && !b.drive ? 0.08 : 0.54));
  const d = target(s, b, u.aim);
  const point = d || u.aim;
  b.yaw = point ? Math.atan2(point.x - b.x, point.z - b.z) : b.a;
  if (!u.fire || b.cooldown || b.drive || b.jam || (!d && !u.aim)) return;
  b.heat = Math.min(1, b.heat + 0.16);
  b.cooldown = 0.155;
  b.burst = 0.145;
  if (b.heat >= 0.999) b.jam = 1.55;
  b.beam = { x: point.x, z: point.z, hit: !!d };
  if (!d) {
    // Keep miss tracers inside the same firing arc and obstruction limits as hits.
    const far = Math.min(15.8, distance(b, point));
    let end = far;
    for (const r of rocks) {
      const x = r.x - b.x,
        z = r.z - b.z;
      const along = x * Math.sin(b.yaw) + z * Math.cos(b.yaw);
      const cross = x * Math.cos(b.yaw) - z * Math.sin(b.yaw);
      if (along > 0 && Math.abs(cross) < r.r)
        end = Math.min(end, along - Math.sqrt(r.r * r.r - cross * cross));
    }
    b.beam.x = b.x + Math.sin(b.yaw) * end;
    b.beam.z = b.z + Math.cos(b.yaw) * end;
    return;
  }
  d.flash = 0.17;
  if (--d.hp === 0) {
    d.lock = null;
    d.respawn = s.hard ? 6.8 : 9.6;
    s.kills++;
  }
}
function advanceDrone(s, d, i) {
  d.flash = Math.max(0, d.flash - dt);
  if (!d.hp) {
    d.respawn = Math.max(0, d.respawn - dt);
    if (d.respawn <= 0) {
      d.hp = d.max;
      d.stun = 0;
      d.clock = 1.45 + i * 0.28;
    }
    return;
  }
  if (d.stun > 0) {
    d.stun = Math.max(0, d.stun - dt);
    return;
  }
  const [x, z] = patrols[s.zone][i],
    t = s.time * (0.67 + 0.09 * i) + i * 2;
  d.x = x + Math.sin(t) * 1.04;
  d.z = z + Math.cos(t * 1.5) * 0.87;
  d.clock -= dt;
  const c = cargo(s);
  if (!d.lock && d.clock <= 0) {
    const b = s.boats[i % s.boats.length];
    const first = i % 2 === 0 ? c : b;
    const pick = [first, c, ...s.boats].find((v) => clearSight(d, v));
    if (!pick) {
      d.clock = 0.3;
      return;
    }
    d.lock = { x: pick.x, z: pick.z, to: pick === c ? -1 : s.boats.indexOf(pick) };
    d.clock = s.hard ? 1.48 : 1.95;
  }
  if (!d.lock) return;
  if (d.clock > 0.62) {
    const pick = d.lock.to < 0 ? c : s.boats[d.lock.to];
    d.lock.x = pick.x;
    d.lock.z = pick.z;
    if (!clearSight(d, pick)) {
      d.lock = null;
      d.clock = 1;
      return;
    }
  }
  if (d.clock <= 0) {
    const hit = d.lock;
    if (clearSight(d, hit) && [c, ...s.boats].some((v) => distance(v, hit) < 2.2)) {
      s.hp = Math.max(0, s.hp - 1);
      s.damage = 0.35;
    }
    d.lock = null;
    d.clock = (s.hard ? 2.15 : 2.8) + i * 0.26;
  }
}
function dock(s) {
  s.stock[s.zone] = 2;
  if (s.zone === ports.length - 1) {
    s.status = "won";
    return;
  }
  s.zone++;
  s.progress = 0;
  s.movers = -1;
  s.pulse = null;
  for (const b of s.boats) {
    b.drive = false;
    b.heat = 0;
    b.jam = 0;
    b.burst = 0;
  }
  s.hp = Math.min(s.max, s.hp + 1);
  s.notice = "收妥两枚核心 · " + ports[s.zone].name + "开放";
  s.ttl = 2.4;
  s.drones = spawn(s);
}
export function tick(s, inputs = []) {
  if (s.status !== "live") return;
  s.time += dt;
  s.left = Math.max(0, s.left - dt);
  s.damage = Math.max(0, s.damage - dt);
  s.ttl = Math.max(0, s.ttl - dt);
  if (s.pulse && (s.pulse.age += dt) > 0.72) s.pulse = null;
  const moving = (i) => !!inputs[i]?.push && canLink(s, s.boats[i]);
  if (s.movers < 0 || !moving(s.movers)) s.movers = s.boats.findIndex((b, i) => moving(i));
  if (s.movers >= 0) {
    const p = ports[s.zone];
    s.progress = Math.min(1, s.progress + (dt * 2.56) / Math.abs(p.end - p.origin));
  }
  for (let i = 0; i < s.boats.length; i++) {
    const u = inputs[i] || {},
      b = s.boats[i];
    move(s, b, u, i === s.movers);
    if (u.pulse && s.pulses && !s.pulse) {
      s.pulses--;
      s.pulse = { x: b.x, z: b.z, age: 0 };
      for (const d of s.drones)
        if (d.hp && distance(d, b) <= pulseRadius) {
          d.stun = 3.6;
          d.lock = null;
          d.clock = 1.1;
        }
    }
    gun(s, b, u);
  }
  // Delivery on the last legal tick counts before the deadline or another salvo.
  if (s.progress >= 1) dock(s);
  else s.drones.forEach((d, i) => advanceDrone(s, d, i));
  if (s.status === "live" && (!s.hp || s.left < 1e-8)) s.status = "lost";
}
