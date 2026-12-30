// Floor coordinates use +z forward, +x right. All distances are in arena metres.
// Drawing uses the very same angle, collision circle, cover and reticle logic.
export const TAU = 2 * Math.PI;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const dist = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
export const bearing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const offset = (p, r, a) => ({ x: p.x + r * Math.sin(a), z: p.z + r * Math.cos(a) });
export function arena(scene, tone, width, depth, start, pillars = []) {
  return {
    scene,
    tone,
    width,
    depth,
    state: "play",
    hp: 100,
    maxHp: 100,
    score: 0,
    p: { x: 0, z: start, r: 0.34 },
    t: 0,
    yaw: 0,
    walk: 0,
    shots: 0,
    cd: 0,
    kills: 0,
    ready: 1,
    pillars: pillars.map(([x, z, r]) => ({ x, z, r })),
    mobs: [],
    bullets: [],
    lines: [],
    sparks: [],
    specials: [],
    seq: 0,
    messages: 0,
    hurt: 0,
    kick: 0,
    mark: 0,
    flash: 0,
    hint: "",
  };
}
export function spawn(s, kind, x, z, hp, r, extra = {}) {
  const mob = { id: ++s.seq, kind, x, z, hp, max: hp, r, hit: 0, warn: 0, ...extra };
  s.mobs.push(mob);
  return mob;
}
export function tip(s, text, seconds = 1.2) {
  s.hint = text;
  s.messages = seconds;
}
export function finish(s, won, reason) {
  if (s.state !== "play") return;
  s.state = won ? "won" : "lost";
  s.reason = reason;
  if (won) s.score += 200 + s.hp * 4;
}
export function use(s, period) {
  if (s.ready < 1) return false;
  s.ready = 0;
  s.recharge = period;
  s.flash = 0.22;
  s.fx = "skill";
  return true;
}
export function move(s, p, angle, by) {
  if (!by) return;
  p.x += Math.sin(angle) * by;
  p.z += Math.cos(angle) * by;
  for (const wall of s.pillars) {
    const d = dist(wall, p),
      r = wall.r + p.r;
    if (d < r) Object.assign(p, offset(wall, r, bearing(wall, p)));
  }
  p.x = clamp(p.x, p.r - s.width, s.width - p.r);
  p.z = clamp(p.z, p.r - s.depth, s.depth - p.r);
}
export function clear(s, a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  for (const w of s.pillars) {
    const f = clamp(((w.x - a.x) * dx + (w.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    if (Math.hypot(a.x + f * dx - w.x, a.z + f * dz - w.z) < w.r) return false;
  }
  return true;
}
// Small horizontal aim assist: no separate vertical axes needed for thumb play.
export function target(s, cone = 0.105, range = 40, from = s.p, yaw = s.yaw, ignore = null) {
  let best = null,
    score = Infinity;
  for (const m of s.mobs) {
    if (m.hp <= 0 || m === ignore) continue;
    const d = dist(from, m);
    const a = Math.abs(wrap(bearing(from, m) - yaw));
    const priority = a + 0.016 * d;
    if (d <= range && a <= cone + Math.atan2(m.r * 0.84, d) && priority < score && clear(s, from, m)) {
      best = m;
      score = priority;
    }
  }
  return best;
}
export function fire(s, cooldown) {
  if (s.cd > 0) return false;
  s.shots++;
  s.kick = 0.11;
  s.fx = "shot";
  s.cd = cooldown;
  return true;
}
export function beam(s, a, b, color = s.tone, arc = false) {
  s.lines.push({ a: { ...a }, b: { ...b }, color, arc, t: 0.12, first: a === s.p });
}
export function burst(s, at, color, size = 1) {
  s.sparks.push({ x: at.x, z: at.z, t: 0.32, color, size });
}
export function hit(s, m, dmg, color = s.tone, credit = true) {
  if (!m || m.hp <= 0) return false;
  m.hp = Math.max(0, m.hp - dmg);
  m.hit = 0.13;
  if (credit) {
    s.mark = 0.16;
    s.fx = "hit";
    s.score += 10;
  }
  if (!m.hp) {
    burst(s, m, color, m.r * 2);
    if (credit) {
      s.kills++;
      s.fx = "kill";
      s.score += 90;
    }
    return true;
  }
  return false;
}
export function hurt(s, n) {
  if (s.hurt > 0.13 || s.immune > 0) return;
  s.hp = Math.max(0, s.hp - n);
  s.hurt = 0.34;
  s.fx = "hurt";
}
export function lob(s, m, a, velocity, power, r = 0.19, color = "#ff4936", ttl = 6) {
  s.bullets.push({ x: m.x, z: m.z, a, velocity, power, r, color, t: ttl });
}
export function stepArena(s, i, dt, speed = 4.4) {
  if (s.state !== "play" || !(dt > 0 && dt <= 0.15)) return false;
  s.t += dt;
  s.cd = Math.max(0, s.cd - dt);
  s.ready = Math.min(1, s.ready + dt / (s.recharge || 1));
  for (const key of ["kick", "mark", "flash", "hurt", "messages"]) s[key] = Math.max(0, s[key] - dt);
  if (!s.messages) s.hint = "";
  s.mobs = s.mobs.filter((m) => m.hp > 0);
  for (const m of s.mobs) m.hit = Math.max(0, m.hit - dt);
  for (const key of ["sparks", "lines"]) s[key] = s[key].filter((l) => (l.t -= dt) > 0);
  const x = clamp(i.x || 0, -1, 1),
    z = clamp(-i.y || 0, -1, 1);
  s.yaw = wrap(s.yaw + clamp(i.turn || 0, -1, 1) * 3.15);
  const stride = dt * speed * Math.min(1, Math.hypot(x, z));
  move(s, s.p, s.yaw + Math.atan2(x, z), stride);
  s.walk += stride;
  // Sticky sights help keep moving targets in view when the aim stick is released.
  const near = i.fire && !i.turn && target(s, 0.14);
  if (near) s.yaw = wrap(s.yaw + clamp(wrap(bearing(s.p, near) - s.yaw), -1.7 * dt, 1.7 * dt));
  return true;
}
export function incoming(s, dt, block) {
  s.bullets = s.bullets.filter((b) => {
    Object.assign(b, offset(b, b.velocity * dt, b.a));
    if ((b.t -= dt) < 0 || Math.abs(b.x) > s.width || Math.abs(b.z) > s.depth) return false;
    if (s.pillars.some((w) => dist(b, w) < w.r) || block?.(b)) {
      burst(s, b, b.color, 0.55);
      return false;
    }
    if (dist(b, s.p) < s.p.r + b.r) {
      hurt(s, b.power);
      return false;
    }
    return true;
  });
}
