// Combat space is 1000 by 600. Screen-space targeting stays aligned on rotation.
export const clamp = (n, a, b) => Math.max(a, Math.min(n, b));
export const { cos, sin, abs, hypot, PI } = Math;
export function sortie(hp = 6) {
  return {
    hp,
    maxHp: hp,
    score: 0,
    state: "play",
    t: 0,
    x: 500,
    y: 488,
    lean: 0,
    walk: 0,
    aim: [500, 225],
    ready: 1,
    fireIn: 0,
    immune: 0,
    recoil: 0,
    flashes: [],
    chips: [],
    lastCast: false,
  };
}
export function advance(s, i, dt, pace = 360) {
  s.t += dt;
  s.fireIn -= dt;
  s.immune -= dt;
  s.recoil = Math.max(0, s.recoil - dt * 7);
  s.lean += (i.x - s.lean) * dt * 10;
  s.walk += hypot(i.x, i.y) * dt * 13;
  s.x = clamp(s.x + i.x * pace * dt, 78, 922);
  s.y = clamp(s.y + i.y * pace * 0.55 * dt, 405, 540);
  if (i.aiming) s.aim = [i.ax * 1000, i.ay * 600];
  for (const p of s.chips) {
    p.ttl -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 380 * dt;
  }
  s.chips = s.chips.filter((p) => p.ttl > 0);
  s.flashes = s.flashes.filter((f) => (f.ttl -= dt) > 0);
  const edge = i.skill && !s.lastCast;
  s.lastCast = i.skill;
  return edge;
}
export function spark(s, x, y, c = "#ffe16a", n = 14) {
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + s.t,
      v = 55 + ((k * 41) % 200);
    s.chips.push({
      x,
      y,
      vx: cos(a) * v,
      vy: sin(a) * v - 48,
      c: k % 3 ? c : "#fff6d9",
      ttl: 0.17 + (0.21 * (k % 5)) / 5,
    });
  }
}
export function damage(s, n = 1) {
  if (s.immune > 0) return;
  s.hp = Math.max(0, s.hp - n);
  s.immune = 0.56;
  s.fx = "hurt";
  spark(s, s.x, s.y, "#ff6048", 17);
}
export function trace(s, from, to, c = "#ffe692", width = 4, ttl = 0.11) {
  s.flashes.push({ from, to, c, width, ttl });
}
export function fire(s, period, c, width = 5) {
  s.fireIn = period;
  s.recoil = 1;
  s.fx = "shot";
  trace(s, [s.x + 36, s.y - 23], s.aim, c, width);
}
export function testHit(s, x, y, r, ry = r) {
  return hypot((s.aim[0] - x) / r, (s.aim[1] - y) / ry) <= 1;
}
export function finish(s, win, reason, loss) {
  if (win || s.hp <= 0) {
    s.state = win ? "won" : "lost";
    s.reason = win ? reason : loss;
    if (win) s.score += Math.ceil(s.hp * 80);
  }
}
