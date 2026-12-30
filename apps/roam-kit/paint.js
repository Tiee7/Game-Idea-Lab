import { target, clamp, dist, TAU } from "./battle.js";
import { brush, body, weapon, saw } from "./figures.js";

const palettes = {
  fort: ["#57205c", "#f77347", "#ffdb7a", "#d67038", "#662a2e", "#ab4534", "#662339", "#9a4637"],
  garden: ["#035d76", "#53e2cc", "#feffae", "#62bd6b", "#143e38", "#218d74", "#135760", "#135548"],
  crypt: ["#170f3e", "#5c33a5", "#ffa7cf", "#623976", "#120d2f", "#56307a", "#241639", "#301445"],
  port: ["#145cd1", "#39c7f5", "#fcffd5", "#198ca9", "#103457", "#257294", "#19416d", "#17335f"],
  foundry: ["#351329", "#df4935", "#ffb248", "#773236", "#1f1429", "#ab3b2d", "#39213a", "#180e20"],
  snow: ["#113986", "#8cdeff", "#fafbee", "#b8dfea", "#44679f", "#6ca6dc", "#3d629d", "#256299"],
  crown: ["#281748", "#c35b93", "#ffcb83", "#995779", "#201633", "#793866", "#422247", "#3b1836"],
};
function gradient(ctx, y, h, ...colors) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  colors.forEach((c, j) => g.addColorStop(j / (colors.length - 1), c));
  return g;
}
function horizon(g, s, w, h, hy, colors) {
  const { ctx, rect, oval, poly, line } = g;
  const [sky, mid, light, , , far, near] = colors;
  rect(gradient(ctx, 0, hy, sky, mid, light), 0, 0, w, hy + 1);
  const sunX = w * 0.66 - Math.sin(s.yaw) * w * 0.35;
  for (const a of [1.8, 1.28, 1]) oval(a > 1 ? light + "30" : "#fff6bd", sunX, hy * 0.57, hy * 0.26 * a);
  if (["crypt", "crown"].includes(s.scene)) oval(mid, sunX + hy * 0.08, hy * 0.52, hy * 0.2);
  for (let i = 0; i < 36; i++) {
    const x = w * (0.5 + 0.52 * Math.sin(i * 9.88 - s.yaw)),
      y = hy * (0.57 + 0.31 * Math.cos(i * 3.88));
    rect("#ffffef4a", x, y, i % 2 ? 3 : hy * 0.33, 1 + (i % 3));
  }
  // Cyclic parallax landscape; identical heading produces identical landmarks.
  for (let j = 0; j < 2; j++) {
    const c = j ? near : far;
    for (let n = 0; n < 48; n++) {
      const ang = (n * TAU) / 48 - s.yaw;
      if (Math.cos(ang) < 0.3) continue;
      const x = w * 0.5 + Math.tan(ang) * w * 0.66;
      const v = 0.5 + 0.45 * Math.sin(n * 3.7 + j * 8);
      const y = hy * (1 - (j ? 0.11 : 0.23) - v * 0.29),
        k = w * 0.1;
      poly(c, x - k * 1.9, hy, x, y, x + k, y + (hy - y) * 0.26, x + k * 2.7, hy);
      if (!j && s.scene === "snow")
        poly(
          "#e6f9ff",
          x - k * 0.7,
          y + (hy - y) * 0.36,
          x,
          y,
          x + k,
          y + (hy - y) * 0.26,
          x + k * 0.2,
          y + (hy - y) * 0.2,
          x - k * 0.3,
          y + (hy - y) * 0.36,
        );
      if (!j) continue;
      if (s.scene === "garden" || s.scene === "snow") {
        for (let a = -1; a < 2; a++) {
          const bx = x + a * k * 0.45;
          poly(c, bx - k * 0.4, hy, bx, y - 25 - a * 13, bx + k * 0.4, hy);
          if (s.scene === "garden") oval(c, bx, y - 25 - a * 13, k * 0.41, hy * 0.16);
        }
      } else if (s.scene === "fort") {
        poly(c, x - k * 0.7, hy, x - k * 0.2, y - 57 * v, x + k * 0.36, y - 45 * v, x + k * 0.53, hy);
        poly("#953e35", x - k * 0.2, y - 57 * v, x + k * 0.29, y - 49 * v, x, hy, x - k * 0.43, hy);
      } else if (s.scene === "port" || s.scene === "foundry") {
        rect(c, x - k * 0.33, y - 42 * v, k * 0.55, hy - y + 42 * v);
        for (let i = 0; i < 3; i++) rect("#ffb150", x - k * 0.24, y - 21 * v + 9 * i, k * 0.12, 3);
        if (s.scene === "port") {
          line(c, 5, x, y + 30, x, y - 70, x + 55, y - 28, x - 29, y - 28);
          line(c, 1, x + 43, y - 28, x + 43, y + 1);
        } else rect(c, x - k * 0.15, y - 80 * v, k * 0.16, 50 * v);
      } else {
        rect(c, x - k * 0.3, y, k * 0.6, hy - y);
        if (s.scene === "crypt") poly(c, x - k * 0.34, y + 1, x, y - 72 * v, x + k * 0.34, y + 1);
        else for (let j = -1; j < 2; j++) rect(c, x + j * k * 0.2 - k * 0.06, y - 14, k * 0.12, 15);
        rect(mid, x - 2, y + 11, 4, 11);
      }
    }
  }
}
function pillar(g, s) {
  const { poly, rect, line, oval } = g;
  const [, , light, , , , c] = palettes[s.scene];
  if (s.scene === "garden" || s.scene === "snow") {
    rect("#403449", -27, -125, 54, 125);
    for (let j = 0; j < 3; j++) {
      const y = -20 - j * 52;
      poly(c, -73 + j * 10, y, 0, y - 148, 73 - j * 10, y);
      poly(s.scene === "snow" ? "#b3f7ff" : "#7df178", -60 + j * 10, y - 22, 0, y - 148, 35, y - 73, -9, y - 56);
      if (s.scene === "garden") oval("#287550", 4, y - 80, 65 - j * 6, 55);
    }
  } else if (s.scene === "crypt") {
    rect("#2b2045", -29, -100, 58, 100);
    oval("#2b2045", 0, -100, 29);
    rect("#9954ad", -4, -108, 8, 63);
    rect("#9954ad", -17, -89, 34, 7);
  } else {
    const rock = s.scene === "fort";
    poly(c, -50, 0, -37, -172, 25, -181, 55, -145, 50, 0);
    poly(rock ? "#e07036" : "#5a4052", -48, -9, -37, -172, 15, -177, 8, -6);
    if (!rock) for (let j = 0; j < 4; j++) line("#262337", 6, -40, -12 - j * 35, 52, -22 - j * 35);
    line(light, 5, -38, -168, 21, -178);
    line(s.tone, 4, -31, -139, -27, -89);
  }
}
export function draw(ctx, s, w, h, i = {}) {
  const g = brush(ctx),
    { rect, line, oval, poly } = g;
  const t = i.reduced ? 0 : s.t;
  const colors = palettes[s.scene];
  const f = Math.max(w * 0.6, h * 0.55),
    hy = h * 0.425 + (t ? 3 * Math.sin(s.walk * 2) : 0);
  const sin = Math.sin(s.yaw),
    cos = Math.cos(s.yaw);
  function local(o) {
    const x = o.x - s.p.x,
      z = o.z - s.p.z;
    return { x: x * cos - z * sin, z: z * cos + x * sin };
  }
  function point(o, elevation = 1.15) {
    const { x, z } = local(o),
      k = f / Math.max(z, Math.max(1.35, (f / h) * 1.88));
    return { x: w * 0.5 + x * k, y: hy + (1.68 - elevation) * k, k, z };
  }
  function floor(a, b, color, weight = 2) {
    const A = local(a),
      B = local(b);
    if (A.z <= 0.1 && B.z <= 0.1) return;
    function end(p, q) {
      if (p.z < 0.1) p.x += ((q.x - p.x) * (0.1 - p.z)) / (q.z - p.z);
      const k = f / Math.max(0.1, p.z);
      return [w * 0.5 + p.x * k, hy + 1.68 * k];
    }
    const start = end({ ...A }, B),
      finish = end(B, A);
    line(color, weight, ...start, ...finish);
  }
  horizon(g, s, w, h, hy, colors);
  rect(gradient(ctx, hy, h - hy, colors[3], colors[4]), 0, hy, w, h - hy);
  // Ground joins and illuminated arena perimeter.
  const W = s.width,
    D = s.depth;
  for (let x = -W; x <= W; x += 2) floor({ x, z: -D }, { x, z: D }, colors[7] + "8f", 1);
  for (let z = -D; z <= D; z += 2) floor({ x: -W, z }, { x: W, z }, colors[7] + "8f", 1);
  for (const k of [-1, 1]) {
    floor({ x: k * W, z: -D }, { x: k * W, z: D }, s.tone, 4);
    floor({ x: -W, z: k * D }, { x: W, z: k * D }, s.tone, 4);
  }
  for (let j = 0; j < 106; j++) {
    const x = W * Math.sin(9.3 * j),
      z = D * Math.cos(5.63 * j);
    const p = point({ x, z }, 0.02);
    if (p.z < 0.8 || p.x < 0 || p.x > w) continue;
    rect(j % 4 ? colors[7] + "4b" : "#fffddb55", p.x, p.y, p.k * (j % 3 ? 0.11 : 0.37), p.k * 0.021);
  }
  if (s.front !== undefined) {
    floor({ x: -W, z: s.front }, { x: W, z: s.front }, "#ff4f18", 16);
    if (s.p.z < s.front + 5) {
      const heat = clamp(1 - (s.p.z - s.front) / 5, 0, 1);
      rect(
        gradient(ctx, h * (1 - heat * 0.24), h * heat * 0.24, "#ff350000", "#ff5c00e0"),
        0,
        h * (1 - heat * 0.24),
        w,
        h * heat * 0.24,
      );
    }
  }
  if (s.ring) {
    const a = (j) => ({ x: s.ring * Math.cos((j * TAU) / 48), z: s.ring * Math.sin((j * TAU) / 48) });
    for (let j = 0; j < 48; j++) floor(a(j), a(j + 1), "#ff6987", 7);
  }
  const bodies = [];
  function add(at, y, render, clip = false) {
    const p = point(at, y);
    if (p.z < 0 || p.x < -p.k * 3 || p.x > w + p.k * 3) return;
    bodies.push({ p, render, clip });
  }
  for (const o of s.pillars) add(o, 0, () => pillar(g, s), o.r);
  for (const m of s.mobs) {
    if (!m.hp) continue;
    const y = m.kind === "crab" ? 2.45 : m.kind === "cannon" ? 2.32 : m.kind === "nest" ? 1.25 : 1.16;
    add(
      m,
      y,
      () => {
        const size = m.r;
        oval("#090a2555", 0, (y * 50) / size, size > 2 ? 78 : 50, 10);
        body(g, s, m, t);
        if (m.hit > 0) oval("#ffebbf66", 0, 0, 42);
        if (m.warn > 0) {
          const length = 52 * m.warn;
          line("#ff643f", 4, -length, -75, length, -75);
          poly("#ff4623", -7, -79, 7, -79, 0, -63);
        }
      },
      m.r,
    );
  }
  for (const m of s.specials)
    add(
      m,
      m.y ?? 1.05,
      () => {
        if (m.kind === "rod") {
          line(s.tone, 10, 0, 50, 0, -72);
          oval("#ffe692", 0, -54, 15);
        } else if (m.kind === "exit" || m.kind === "reactor") {
          oval(s.tone + "55", 0, 50, 56, 17);
          rect(s.tone + "4a", -38, -158, 76, 208);
          for (let q = 0; q < 3; q++) line(s.tone, 9, -28, -18 - q * 31, 0, -37 - q * 31, 28, -18 - q * 31);
        } else {
          oval("#ffe45e44", 0, 0, 51);
          poly("#ffa734", -32, 0, 0, -49, 32, 0, 0, 42);
          poly("#fff99d", 0, -49, 0, 42, -32, 0);
        }
      },
      m.r || 1,
    );
  for (const b of s.bullets)
    add(
      b,
      1.34,
      () => {
        oval(b.color + "65", 0, 0, 89);
        oval(b.color, 0, 0, 53);
        oval("#fffee3", 0, 0, 26);
      },
      b.r,
    );
  for (const b of s.blades || []) add(b, 1.13, () => saw(g, 0, 0, 52, t * 13), 0.55);
  for (const b of s.sparks)
    add(
      b,
      1.22,
      () => {
        const r = 1 - b.t / 0.32;
        for (let j = 0; j < 12; j++)
          oval(
            j % 3 ? b.color : "#fff7be",
            62 * r * Math.sin(j * 7),
            65 * r * Math.cos(j * 7) + 15 * r * r,
            9 * (1 - r),
          );
      },
      b.size,
    );
  bodies.sort((a, b) => b.p.z - a.p.z);
  for (const { p, render, clip } of bodies) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale((p.k * clip) / 50, (p.k * clip) / 50);
    render();
    ctx.restore();
  }
  const aim = target(s);
  const lock = aim && point(aim, aim.kind === "crab" ? 2.45 : aim.kind === "cannon" ? 2.32 : 1.16);
  const ax = lock?.x ?? w * 0.5,
    ay = lock?.y ?? hy + h * 0.055;
  const muzzle = weapon(g, s, t ? 1 : 0, w, h);
  for (const shot of s.lines) {
    const a = shot.first ? muzzle : point(shot.a);
    const b = point(shot.b, shot.b.kind === "crab" ? 2.45 : shot.b.kind === "cannon" ? 2.32 : 1.16);
    if (a.z < 0 || b.z < 0) continue;
    const path = [a.x, a.y];
    if (shot.arc)
      for (let j = 1; j < 9; j++) {
        path.push(a.x + ((b.x - a.x) * j) / 9 + Math.sin(j * 7.3 + s.shots) * 13, a.y + ((b.y - a.y) * j) / 9);
      }
    path.push(b.x, b.y);
    ctx.globalAlpha = shot.t / 0.12;
    line(shot.color + "6f", 8, ...path);
    line(shot.color, 3, ...path);
    line("#fffceb", 1, ...path);
    ctx.globalAlpha = 1;
  }
  if (s.hurt > 0.18 || s.flash > 0.12 || s.immune > 0) {
    const c = s.hurt > 0.18 ? "#ff4524" : s.tone;
    const a = ctx.createRadialGradient(w / 2, h / 2, h * 0.23, w / 2, h / 2, Math.hypot(w, h) * 0.5);
    a.addColorStop(0, c + "00");
    a.addColorStop(1, c + "75");
    rect(a, 0, 0, w, h);
  }
  if (s.hidden > 0) {
    const m = h * 0.095;
    line("#8effeb", 2, w * 0.42, m, w * 0.42 + (w * 0.16 * s.hidden) / 3, m);
  }
  if (lock) {
    const markW = Math.min(76, w * 0.125);
    const top = Math.max(8, ay - 36);
    rect("#101727", ax - markW / 2 - 2, top - 2, markW + 4, 7);
    rect(aim.shield ? "#63efff" : "#ff7149", ax - markW / 2, top, (markW * aim.hp) / aim.max, 3);
  }
  for (let j = 0; j < 4; j++) {
    const a = j * Math.PI * 0.5 + (s.mark > 0 ? 0.785 : 0);
    const dx = Math.sin(a),
      dy = Math.cos(a);
    for (const [wt, c] of [
      [4, "#14142b"],
      [2, lock ? "#ffeb75" : "white"],
    ])
      line(c, wt, ax + dx * 6, ay + dy * 6, ax + dx * 14, ay + dy * 14);
  }
  oval("white", ax, ay, 2);
  // Radar rotates with the player; approaching from behind stays readable.
  const r = Math.min(50, w * 0.092, h * 0.098),
    cx = r + 12,
    cy = r + 12;
  const scale = (0.82 * r) / Math.max(W, D);
  oval("#d2faff66", cx, cy, r + 1);
  oval("#081425cc", cx, cy, r);
  poly("#abdaff30", cx, cy, cx - r * 0.61, cy - r * 0.74, cx + r * 0.61, cy - r * 0.74);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1, 0, TAU);
  ctx.clip();
  function icon(o, c, size, ring = false) {
    const d = local(o),
      k = ring ? scale : Math.min(scale, (r - 5) / dist(o, s.p));
    const x = cx + d.x * k,
      y = cy - d.z * k;
    if (ring) {
      ctx.strokeStyle = c;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, TAU);
      ctx.stroke();
    } else oval(c, x, y, size);
  }
  if (s.ring) icon({ x: 0, z: 0 }, "#ff6987", scale * s.ring, true);
  for (const o of s.pillars) icon(o, "#7892a0", o.r * scale);
  for (const m of s.mobs) if (m.hp) icon(m, m.ice > 0 ? "#76edff" : "#ff7456", m.r > 1 ? 4 : 2.8);
  for (const b of s.bullets) icon(b, "#ffb456", 1.4);
  for (const m of s.specials) icon(m, m.kind === "box" ? "#ffda43" : "#5bffd0", 4);
  poly("#d5ffff", cx, cy - 7, cx + 5, cy + 5, cx, cy + 3, cx - 5, cy + 5);
  ctx.restore();
}
