// First-person sights use a 1000 by 650 logical field. Project positions
// proportionally; keep the aspect of actors, optics and instrument labels.
export const TAU = 2 * Math.PI,
  { sin, cos, hypot, abs, min, max, floor } = Math;
export const cap = (x, lo = 0, hi = 1) => max(lo, min(hi, x));
export const noise = (n) => {
  const t = sin(n * 132.57 + 19.71) * 4231;
  return t - floor(t);
};
export const near = (p, q, r) => hypot(p.x - q.x, p.y - q.y) <= r;
export const aim = (i) => ({ x: 1000 * cap(i.ax ?? 0.5), y: 650 * cap(i.ay ?? 0.46) });
export function base(hp, progress, meter) {
  return {
    state: "play",
    hp,
    maxHp: hp,
    score: 0,
    progress,
    meter,
    ready: 1,
    time: 0,
    cd: 0,
    kick: 0,
    hurt: 0,
    hit: 0,
    fx: "",
    sparks: [],
    rays: [],
    px: 0,
    py: 0,
  };
}
export function tick(s, i, d, recharge) {
  s.time += d;
  s.ready = cap(s.ready + d / recharge);
  s.px = cap(s.px + (i.x || 0) * d * 1.55, -1, 1);
  s.py = cap(s.py + (i.y || 0) * d * 1.55, -1, 1);
  for (const k of ["cd", "hurt", "hit", "kick"]) s[k] = max(0, s[k] - d);
  for (const pool of [s.rays, s.sparks]) {
    for (const p of pool) p.life -= d;
    while (pool.length && pool[0].life <= 0) pool.shift();
  }
  const a = aim(i);
  if (i.skill && s.ready === 1) {
    s.ready = 0;
    s.fx = "skill";
    a.special = true;
  }
  return a;
}
export function shoot(s, cd) {
  s.cd = cd;
  s.kick = 0.13;
  s.fx = "shot";
}
export function ray(s, a, b, color = "#ffd888") {
  s.rays.push({ ...a, ex: b.x, ey: b.y, color, life: 0.105 });
}
export function burst(s, p, color = "#ffbd61", size = 1) {
  s.sparks.push({ x: p.x, y: p.y, color, size, life: 0.36 });
}
export function hit(s, score = 0) {
  s.hit = 0.13;
  s.score += score;
  s.fx = score ? "kill" : "hit";
}
export function hurt(s, n = 1) {
  s.hp = max(0, s.hp - n);
  s.fx = "hurt";
  s.hurt = 0.32;
}
export function finish(s, won, why) {
  s.state = won ? "won" : "lost";
  s.reason = why;
}

const stretch = new WeakMap();
export function field(c, w, h) {
  c.scale(w / 1000, h / 650);
  stretch.set(c, Math.sqrt((w * 0.65) / h));
  c.lineJoin = "round";
  c.lineCap = "round";
}
export function local(c, x, y, k = 1, r = 0) {
  c.save();
  c.translate(x, y);
  const a = stretch.get(c);
  c.scale(k / a, k * a);
  if (r) c.rotate(r);
}
export function rect(c, color, x, y, w, h) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
export function grad(c, y1, y2, ...colors) {
  const g = c.createLinearGradient(0, y1, 0, y2);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
export function sky(c, ...colors) {
  rect(c, grad(c, 0, 650, ...colors), 0, 0, 1000, 650);
}
function path(c, points) {
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let j = 2; j < points.length; j += 2) c.lineTo(points[j], points[j + 1]);
}
export function poly(c, color, ...p) {
  path(c, p);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
export function line(c, color, b, ...p) {
  path(c, p);
  c.lineWidth = b;
  c.strokeStyle = color;
  c.stroke();
}
export function circle(c, color, x, y, r, b = 0, from = 0, to = TAU) {
  c.beginPath();
  c.arc(x, y, max(r, 0), from, to);
  if (b) {
    c.strokeStyle = color;
    c.lineWidth = b;
    c.stroke();
  } else {
    c.fillStyle = color;
    c.fill();
  }
}
export function glow(c, color, x, y, r) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  rect(c, g, x - r, y - r, r * 2, r * 2);
}
export function label(c, x, y, t, color = "#fff", size = 22) {
  local(c, x, y);
  c.font = "bold " + size + "px system-ui,sans-serif";
  c.textAlign = "center";
  c.strokeStyle = "#122030";
  c.lineWidth = 5;
  c.strokeText(t, 0, 0);
  c.fillStyle = color;
  c.fillText(t, 0, 0);
  c.restore();
}
export function halo(c, p, r, f, color = "#ff6456") {
  local(c, p.x, p.y);
  circle(c, "#070e2066", 0, 0, r, 6);
  circle(c, color, 0, 0, r, 4, -TAU / 4, TAU * (cap(f) - 0.25));
  c.restore();
}
export function peaks(c, baseline, amplitude, seed, col, light, dx = 0) {
  const depth = (j) => baseline - amplitude * (0.25 + noise(j + seed) * 0.75);
  for (let j = -3; j < 14; j++) {
    const x = j * 93 + dx,
      a = depth(j),
      b = depth(j + 1);
    poly(c, col, x - 1, baseline, x - 1, a, x + 93, b, x + 94, baseline);
    poly(c, light, x, a, x + 93, b, x + 48, (a + b) / 2 + 27, x + 38, (a + b) / 2 + 10);
  }
}

// Armoured breech and recoil assembly. Muzzle geometry differs for each weapon.
export function weapon(c, s, i, accent, kind, charge = 0) {
  const a = aim(i),
    twin = kind === "flak" || kind === "laser";
  const heavy = ["fire", "torpedo", "pump"].includes(kind);
  const recoil = i.reduced ? 0 : s.kick * 135,
    tank = kind === "fire" || kind === "torpedo";
  const x = 500 + (a.x - 500) * 0.145;
  for (const dir of twin ? [-1, 1] : [1]) {
    const sx = x + (twin ? dir * 196 : heavy ? 98 : 58),
      sy = 660 + recoil + (a.y - 290) * 0.085;
    local(c, sx, sy, 1, cap((a.x - sx) / 1720, -0.41, 0.41));
    c.scale(dir, 1);
    const steel = "#4a6072",
      dark = "#132033",
      edge = "#abc1cb",
      deep = "#081021";
    // Barrel, cooling slots and flash
    poly(c, deep, -28, -62, -15, -181, 14, -181, 32, -62);
    poly(c, steel, -21, -82, -11, -179, 8, -179, 5, -85);
    line(c, edge, 3, -16, -95, -10, -179);
    for (let j = 0; j < 4; j++) rect(c, dark, -18, -172 + j * 11, 36, 6);
    rect(c, accent, -18, -175, 36, 4);
    if (s.kick > 0.045) {
      glow(c, accent + "bb", 0, -179, 68);
      poly(c, "#ffedaa", -11, -182, -26, -199, -5, -190, 0, -221, 6, -192, 26, -202, 11, -182);
    }
    if (tank)
      for (const side of [-1, 1]) {
        const left = side * 39 - 18;
        rect(c, deep, left, -119, 36, 120);
        rect(c, steel, left + 3, -127, 30, 114);
        rect(c, accent, left + 4, -112, 28, 50);
        rect(c, "#ffffff75", left + 9, -110, 5, 48);
        for (let k = 0; k < 3; k++) rect(c, dark, left, -58 + k * 15, 36, 9);
      }
    poly(c, deep, -92, 75, -45, -117, -27, -131, 26, -131, 47, -118, 99, 75);
    poly(c, steel, -84, 54, -43, -117, -15, -106, -26, 34);
    poly(c, dark, 82, 54, 42, -117, 14, -106, 25, 34);
    poly(c, grad(c, -130, 32, edge, steel, dark), -42, -116, -24, -130, 26, -130, 41, -116, 20, -59, -25, -59);
    poly(c, accent, -73, 13, -43, -108, -33, -101, -51, 13);
    poly(c, accent, 62, -40, 45, -106, 38, -98, 48, -40);
    rect(c, deep, -29, -88, 58, 73);
    rect(c, steel, -24, -81, 48, 53);
    rect(c, dark, -20, -76, 40, 43);
    for (let j = 0; j < 6; j++) rect(c, j < charge * 6 ? accent : "#324055", -16, -42 - j * 6, 32, 4);
    if (kind === "pump") {
      for (const side of [-1, 1]) {
        line(c, deep, 17, side * 27, -121, side * 16, -186);
        line(c, "#8d93a4", 5, side * 26, -127, side * 15, -183);
        rect(c, "#081322", side * 11 - 1, -149, 9, 27);
      }
      for (let j = 0; j < 3; j++) {
        rect(c, "#df412a", 42, -80 + j * 20, 36, 17);
        rect(c, "#f7be46", 70, -80 + j * 20, 8, 17);
      }
    }
    if (kind === "scope") {
      for (const [r, col] of [
        [42, deep],
        [38, edge],
        [35, steel],
        [31, deep],
        [24, "#164563"],
        [18, "#2883a9"],
      ])
        circle(c, col, 0, -126, r);
      line(c, accent, 2, -19, -126, 19, -126);
      line(c, accent, 2, 0, -145, 0, -107);
      circle(c, "#c7ffff", -7, -134, 5);
    }
    if (kind === "laser") {
      for (let j = 0; j < 4; j++) {
        const y = -157 + j * 17;
        line(c, deep, 13, -33, y, 34, y);
        line(c, accent, 5, -30, y - 2, 31, y - 2);
      }
    }
    c.restore();
  }
}

export function effects(c, s, i, tint = "#9dfcff", radius = 18) {
  for (const p of s.rays) {
    c.globalAlpha = cap(p.life * 14);
    line(c, p.color + "77", 11, p.x, p.y, p.ex, p.ey);
    line(c, "#fffbd7", 3, p.x, p.y, p.ex, p.ey);
  }
  c.globalAlpha = 1;
  for (const b of s.sparks) {
    const t = 1 - b.life / 0.36;
    local(c, b.x, b.y, b.size);
    c.globalAlpha = cap(1 - t * t);
    if (t < 0.52) glow(c, b.color, 0, 0, 61);
    circle(c, b.color, 0, 0, 6 + t * 51, 4 * (1 - t));
    for (let n = 0; n < 14; n++) {
      const a = n * 2.38,
        r = (t + 0.2) * (30 + noise(n) * 90);
      line(
        c,
        n % 3 ? b.color : "#fff9c4",
        1 + noise(n + 1) * 4,
        r * cos(a),
        r * sin(a),
        0.7 * r * cos(a),
        0.7 * r * sin(a),
      );
    }
    c.restore();
  }
  if (s.hurt > 0) {
    c.strokeStyle = "#ff493d";
    c.lineWidth = s.hurt * 72;
    c.strokeRect(0, 0, 1000, 650);
  }
  const a = aim(i);
  local(c, a.x, a.y);
  circle(c, "#091521bb", 0, 0, radius, 4);
  circle(c, tint, 0, 0, radius, 2);
  for (let n = 0; n < 4; n++) {
    c.rotate(TAU / 4);
    line(c, "#071622", 5, radius - 6, 0, radius + 10, 0);
    line(c, "white", 2, radius - 6, 0, radius + 10, 0);
  }
  circle(c, "white", 0, 0, 2);
  if (s.hit > 0)
    for (let n = 0; n < 4; n++) {
      c.rotate(TAU / 4);
      line(c, "#ff584b", 5, 6, 6, 15, 15);
    }
  c.restore();
}
