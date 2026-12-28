// Coordinates are points in the glider's control plane, independent of resolution.
export const sectors = [
  {
    name: "晨界",
    period: 3.7,
    window: 1.13,
    wind: 0,
    points: [
      [0, -1.6],
      [4, 0.42],
      [-4, 0.42],
    ],
  },
  {
    name: "折光",
    period: 3.2,
    window: 0.93,
    wind: 0,
    points: [
      [0, -1.6],
      [-4.5, 0],
      [0, 1.72],
      [4.5, 0],
    ],
  },
  {
    name: "逆流",
    period: 3.05,
    window: 0.83,
    wind: 1.65,
    points: [
      [0, -1.6],
      [4.3, -1.6],
      [-4.3, 0.9],
      [4.3, 0.9],
      [-4.3, -1.6],
    ],
  },
  {
    name: "极昼",
    period: 2.86,
    window: 0.72,
    wind: 2.1,
    points: [
      [0, -1.6],
      [4.3, 1],
      [-4.3, -1.6],
      [0, 1.68],
      [-4.3, 1],
      [4.3, -1.6],
    ],
  },
  {
    name: "双星",
    period: 2.72,
    window: 0.62,
    wind: 2.25,
    points: [
      [0, -1.6],
      [-4.6, 1.7],
      [4.6, 0.2],
      [-2.4, -1.6],
      [1.8, 1.62],
      [-4.6, -0.32],
      [3.98, -1.81],
    ],
  },
  {
    name: "天穹",
    period: 2.59,
    window: 0.56,
    wind: 2.75,
    points: [
      [0, -1.6],
      [4.86, 1.64],
      [-4.86, 1.64],
      [4.86, -1.6],
      [-4.86, -1.6],
      [0, 1.64],
      [-2.49, 0],
      [2.49, 0],
    ],
  },
];
export const radius = 1.02;
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export const allMask = (n) => (1 << sectors[n].points.length) - 1;
export const total = (s) => sectors[s.chapter].points.length;
export const covered = (s) => s.lit.toString(2).split("1").length - 1;
export const needed = (s) => total(s) - covered(s);
export const active = (s) => sectors[s.chapter].points[s.node];
export const aligned = (s) => Math.hypot(s.x - active(s)[0], s.y - active(s)[1]) <= radius;
export const gate = (s) =>
  s.status === "flight" && s.remaining <= sectors[s.chapter].window && s.remaining > 0;
export const next = (s) => {
  for (let n = 1; n < total(s); n++) {
    const i = (s.node + n) % total(s);
    if (!(s.lit & (1 << i))) return i;
  }
  return null;
};
export function begin(chapter = 0) {
  const route = sectors[chapter];
  return {
    chapter,
    status: "ready",
    x: 0,
    y: -1.6,
    tx: 0,
    ty: -1.6,
    vx: 0,
    vy: 0,
    speed: 76,
    node: 0,
    lit: 0,
    reserve: route.points.length + 2,
    remaining: route.period,
    elapsed: 0,
    distance: 0,
    lock: 0,
    flash: 0,
    feedback: "",
    last: 0,
    perfect: 0,
    streak: 0,
  };
}
export function launch(s) {
  if (s.status === "ready" || s.status === "pause") s.status = "flight";
}
export function stop(s) {
  if (s.status === "flight") s.status = "pause";
}
export function guide(s, x, y) {
  if (s.status !== "flight" || !Number.isFinite(x + y)) return;
  s.tx = clamp(x, -5.55, 5.55);
  s.ty = clamp(y, -2.43, 2.13);
}
function resolve(s, hit) {
  s.last = s.node;
  s.reserve--;
  s.flash = 0.82;
  if (hit) {
    s.lit |= 1 << s.node;
    s.streak++;
    if (s.remaining <= 0.23) {
      s.perfect++;
      s.feedback = "perfect";
    } else s.feedback = "hit";
  } else {
    s.streak = 0;
    s.feedback = "late";
  }
  s.lock = 0;
  if (s.lit === allMask(s.chapter)) s.status = "won";
  else if (s.reserve < needed(s)) s.status = "lost";
  else {
    // Uncovered sectors return after the other threats have cycled.
    s.node = next(s) ?? s.node;
    s.remaining = sectors[s.chapter].period;
  }
}
export function parry(s) {
  if (s.status !== "flight" || s.lock > 0) return false;
  if (gate(s) && aligned(s)) {
    resolve(s, true);
    return true;
  }
  s.lock = 0.47;
  s.flash = 0.39;
  s.feedback = gate(s) ? "outside" : "early";
  return false;
}
export function step(s, controls, seconds) {
  if (s.status !== "flight" || !Number.isFinite(seconds)) return;
  while (seconds > 1e-7 && s.status === "flight") {
    const dt = Math.min(1 / 120, seconds, s.remaining);
    seconds -= dt;
    const dash = !!controls.dash;
    s.speed += ((dash ? 145 : 76) - s.speed) * dt * 3;
    s.elapsed += dt;
    s.distance += dt * s.speed * 0.205;
    s.lock = Math.max(0, s.lock - dt);
    s.flash = Math.max(0, s.flash - dt);
    const dx = controls.dx || 0,
      dy = controls.dy || 0;
    const pace = (dash ? 12.7 : 8.3) / Math.max(1, Math.hypot(dx, dy));
    guide(s, s.tx + dx * dt * pace, s.ty + dy * dt * pace);
    const gain = dash ? 12 : 7.45;
    const drift = sectors[s.chapter].wind * Math.cos(s.elapsed * 2.3);
    const vx = clamp((s.tx - s.x) * gain + drift, -pace * 1.27, pace * 1.27);
    const vy = clamp((s.ty - s.y) * gain, -pace * 1.26, pace * 1.26);
    s.vx += (vx - s.vx) * dt * 10.7;
    s.vy += (vy - s.vy) * dt * 10.7;
    s.x = clamp(s.x + s.vx * dt, -5.55, 5.55);
    s.y = clamp(s.y + s.vy * dt, -2.43, 2.13);
    s.remaining -= dt;
    if (s.remaining <= 1e-7) resolve(s, false);
  }
}

// Save only plain flight data. Never resume into a running clock.
export function checkpoint(s) {
  if (!["flight", "pause"].includes(s.status)) return null;
  return { ...s, status: "pause" };
}
export function restore(record, unlocked) {
  if (
    !record ||
    record.status !== "pause" ||
    !Number.isInteger(record.chapter) ||
    record.chapter < 0 ||
    record.chapter >= sectors.length ||
    record.chapter > unlocked
  )
    return null;
  const s = begin(record.chapter);
  for (const key of Object.keys(s)) {
    if (typeof s[key] === "number") {
      if (!Number.isFinite(record[key])) return null;
      s[key] = record[key];
    }
  }
  if (
    !Number.isInteger(s.node) ||
    s.node < 0 ||
    s.node >= total(s) ||
    !Number.isInteger(s.lit) ||
    s.lit < 0 ||
    s.lit > allMask(s.chapter) ||
    s.lit & (1 << s.node) ||
    !Number.isInteger(s.reserve) ||
    s.reserve < needed(s) ||
    s.reserve > needed(s) + 2 ||
    s.remaining <= 0 ||
    s.remaining > sectors[s.chapter].period ||
    Math.abs(s.x) > 5.55 ||
    Math.abs(s.y) > 2.43 ||
    Math.abs(s.tx) > 5.55 ||
    Math.abs(s.ty) > 2.43
  )
    return null;
  s.status = "pause";
  s.flash = 0;
  return s;
}
