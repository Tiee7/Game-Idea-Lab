import { angle, dist, danger, guards, strikeRadius, arena } from "./game.js";
const { PI, cos, sin } = Math;
const tau = 2 * PI;
const W = 930, H = 600, focal = 640;
let ctx, seed = 179;
function random() {
  seed = 16807 * seed % 2147483647;
  return seed / 2147483647;
}
function poly(color, ...points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
}
function line(color, width, ...points) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.stroke();
}
function box(color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
function oval(color, x, y, a, b, tilt = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, a, b, tilt, 0, tau);
  ctx.fill();
}
function gradient(y1, y2, ...colors) {
  const g = ctx.createLinearGradient(0, y1, 0, y2);
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  return g;
}
function glow(x, y, r, c) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, c);
  g.addColorStop(1, c.slice(0, 7) + "00");
  box(g, x - r, y - r, r * 2, r * 2);
}
function texture(w, h, paint) {
  const target = document.createElement("canvas");
  target.width = w;
  target.height = h;
  const prev = ctx;
  ctx = target.getContext("2d");
  paint();
  ctx = prev;
  return target;
}

// Prepaint the distant skyline and the scenery that repeats around the ring.
function panorama() {
  return texture(3600, 320, () => {
    box(gradient(0, 220, "#725695", "#df7897", "#ffad86", "#ffeaaa"), 0, 0, 3600, 320);
    for (let x = 680; x < 3600; x += 900) {
      glow(x, 124, 192, "#ffdb74de");
      oval("#fff5c0", x, 124, 65, 65);
      for (let i = 0; i < 10; i++) {
        const u = x - 153 + i * 13, v = 68 + sin(i * 5) * 17;
        line("#704455", 1.4, u - 5, v - 2, u, v, u + 4, v - 3);
      }
    }
    for (let i = 0; i < 110; i++) {
      const x = random() * 3600, y = 30 + random() * 145, r = 20 + random() * 109;
      oval("#fff5cd55", x, y, r, random() * 3);
      oval("#ffebbb63", x - 17, y + 4, r * 0.6, 1);
    }
    for (let n = 0; n < 3; n++) {
      const heights = [];
      for (let x = 0; x <= 3600; x += 6) {
        const k = x * tau / 3600;
        const y = 144 + n * 27 + sin(k * 8 + n * 7) * 27 + cos(k * 21 + n) * 12;
        heights.push(x, y + random() * 10);
      }
      const color = ["#c46b89", "#9b5981", "#69486c"][n];
      poly(gradient(124, 235, color, "#ec91a0"), 0, 320, ...heights, 3600, 320);
      if (n !== 1) continue;
      for (let x = 190; x < 3600; x += 450) {
        ctx.save();
        ctx.translate(x, 198);
        ctx.scale(0.44, 0.44);
        box("#805072", -6, -290, 12, 300);
        for (let i = 0; i < 4; i++) {
          const w = 76 - i * 9, y = -40 - 56 * i;
          box("#77496a", -w / 2, y - 25, w, 68);
          for (let j = -2; j <= 2; j++) box("#ffb482", j * w / 6, y, 4, 8);
          poly("#694363", -w, y - 22, -w * 0.7, y - 20, 0, y - 62,
            w * 0.7, y - 20, w, y - 22, w * 0.62, y - 3, -w * 0.62, y - 3);
        }
        ctx.restore();
      }
    }
  });
}

function cherry() {
  return texture(620, 530, () => {
    const brown = "#342337";
    function branch(x, y, a, length, w, level) {
      const u = x + length * sin(a), v = y - length * cos(a);
      line(brown, w, x, y, u, v);
      line("#7b3d51", w * 0.16, x + w / 3, y, u + w / 3, v);
      oval(brown, u, v, w / 2, w / 2);
      if (level > 0) {
        for (const side of [-1, 1]) {
          branch(u, v, a * 0.75 + side * (0.3 + random() * 0.8),
            length * (0.56 + random() * 0.35), w * 0.64, level - 1);
        }
      } else {
        for (let i = 0; i < 100; i++) {
          const col = ["#8e3359", "#c95375", "#ee698c", "#ff9cab", "#ffc9b8"][Math.floor(i / 20)];
          const px = u + (random() - 0.5) * 103;
          const py = v - i * 0.58 + random() * 33 + Math.abs(px - u) * 0.3;
          const r = 3 + random() * 12;
          oval(col, px, py, r, r * 0.65);
        }
        for (let i = 0; i < 23; i++) {
          oval("#ffcbcc", u - 62 + random() * 128, v - 65 + random() * 100, random() * 3, 2);
        }
      }
    }
    branch(300, 530, -0.08, 154, 52, 4);
    for (let k = -3; k <= 3; k++) {
      poly(brown, 290, 453, 300 + k * 33, 530, 309, 530);
      line("#573448", 3, 291 + k * 3, 471, 300 + k * 28, 527);
    }
  });
}

function gate() {
  return texture(560, 463, () => {
    for (const x of [79, 432]) {
      box("#511f35", x - 5, 107, 53, 360);
      box("#c03a3f", x, 107, 35, 360);
      box("#fc8051", x, 107, 6, 360);
      box("#3a2037", x - 9, 391, 62, 72);
      for (const y of [171, 188, 390, 402]) box("#ffa74c", x - 7, y, 59, 5);
    }
    box("#532239", 34, 128, 492, 27);
    box("#ef5240", 38, 131, 481, 12);
    box("#bd3738", 34, 60, 492, 25);
    box("#633144", 34, 80, 492, 12);
    box("#5f2132", 260, 63, 40, 80);
    poly("#282038", 0, 1, 105, 22, 455, 22, 560, 1, 536, 51, 424, 73, 133, 73, 24, 51);
    line("#c05354", 10, 14, 31, 135, 54, 425, 54, 546, 31);
    line("#ffc474", 4, 6, 14, 135, 38, 425, 38, 554, 14);
    line("#ffc580", 4, 109, 152, 177, 187, 280, 204, 383, 187, 451, 152);
    for (let i = -3; i <= 3; i++) {
      const x = 280 + i * 42, y = 203 - Math.abs(i) * 9;
      poly("#ffe7c4", x - 7, y, x + 9, y, x + 3, y + 18, x + 12, y + 18, x, y + 42, x - 5, y + 19);
    }
    for (const x of [56, 504]) {
      box("#332036", x - 2, 150, 4, 123);
      box("#ef4839", x - 1, 270, 3, 63);
      oval("#ef3837", x, 230, 26, 41);
      oval("#ff9852", x, 230, 19, 41);
      oval("#fff6a8", x, 230, 12, 36);
      for (const y of [187, 264]) box("#3b1c32", x - 14, y, 28, 10);
      glow(x, 231, 84, "#ff7528a0");
    }
  });
}

function camera(s) {
  const yaw = angle(s.hero, s.foe);
  const turn = 1 - 0.33 * Math.min(1, (dist(s.hero, s.foe) - 1.35) / 4);
  const camYaw = yaw - turn + 0.28;
  const cx = s.hero.x - 3.55 * sin(yaw - turn), cz = s.hero.z - 3.55 * cos(yaw - turn);
  const dx = sin(camYaw), dz = cos(camYaw);
  // Projection onto the tilted view plane. Clip ground polygons at the near plane.
  function view(x, z) {
    return [(x - cx) * dz - (z - cz) * dx, (x - cx) * dx + (z - cz) * dz];
  }
  function screen([u, v], h = 0) {
    const y = 2.6 - h;
    const d = v + 0.29 * y;
    return [465 + focal * 1.04 * u / d, 300 + focal * (y - 0.29 * v) / d];
  }
  function floor(color, vertices) {
    const points = vertices.map(([x, z]) => view(x, z));
    const clipped = [];
    let prev = points.at(-1);
    for (const next of points) {
      if ((next[1] < 1) !== (prev[1] < 1)) {
        const t = (1 - prev[1]) / (next[1] - prev[1]);
        clipped.push(...screen([prev[0] + t * (next[0] - prev[0]), 1]));
      }
      if (next[1] >= 1) clipped.push(...screen(next));
      prev = next;
    }
    if (clipped.length >= 6) poly(color, ...clipped);
  }
  function disk(color, x, z, radius, a = 0, b = tau, inner = 0) {
    const count = Math.ceil((b - a) * 10);
    const arc = (r) => Array.from({ length: count + 1 }, (_, i) => {
      const t = a + (b - a) * i / count;
      return [x + sin(t) * r, z + cos(t) * r];
    });
    floor(color, arc(radius).concat(inner ? arc(inner).reverse() : [[x, z]]));
  }
  return { camYaw, screen, view, floor, disk };
}

function scenery(cam, textures) {
  const { view, screen, camYaw } = cam;
  const offset = (camYaw / tau * 3600 + 440 + 3600) % 3600;
  ctx.drawImage(textures.sky, -offset, 0);
  ctx.drawImage(textures.sky, 3600 - offset, 0);
  box(gradient(210, 600, "#db8f99", "#be7493", "#502f5d"), 0, 210, W, 390);
  const decor = [];
  for (let i = 0; i < 16; i++) {
    const a = i * tau / 16;
    const pos = (r, d = 0) => view(sin(a + d) * r, cos(a + d) * r);
    const foot = pos(12.4);
    if (foot[1] < 1 || Math.abs(foot[0] / foot[1]) > 1.6) continue;
    const [x, y] = screen(foot);
    const tree = i % 4 !== 0;
    const height = y - screen(foot, tree ? 5.35 + i % 3 * 0.26 : 4.65)[1];
    const img = tree ? textures.trees[i % 3] : textures.gate;
    const width = height * img.width / img.height;
    decor.push({ x, y, img, height, width });
  }
  decor.sort((a, b) => a.y - b.y);
  for (const { x, y, img, width, height } of decor) {
    ctx.drawImage(img, x - width / 2, y - height, width, height);
  }
  // Low lacquered railing encircling the terrace.
  for (let i = 0; i < 40; i++) {
    const a = tau * i / 40;
    const foot = (t) => view(sin(t) * 9.7, cos(t) * 9.7);
    const u = foot(a), v = foot(a + tau / 40);
    if (Math.min(u[1], v[1]) < 1) continue;
    for (const h of [0.3, 0.71]) {
      poly("#713449", ...screen(u, h), ...screen(v, h), ...screen(v, h - 0.17), ...screen(u, h - 0.17));
      line("#ff9f6d", 2.3, ...screen(u, h), ...screen(v, h));
    }
    const [x, y] = screen(u), h = y - screen(u, 1)[1];
    box("#51283b", x - h * 0.1, y - h, h * 0.2, h);
    box("#ffe1a8", x - h * 0.15, y - h, h * 0.3, h * 0.085);
  }
}

function floor(cam, s, fallen) {
  const { floor, disk } = cam;
  disk("#703f62", 0, 0, 9.75);
  for (let i = -6; i < 6; i++) {
    for (let j = -6; j < 6; j++) {
      const x = i * 1.45, z = j * 1.45;
      if (Math.hypot(x + 0.72, z + 0.72) > 8.7) continue;
      const tile = (i * i + 3 * j * j + Math.abs(i - j)) % 4;
      floor(["#965677", "#975b78", "#995b7e", "#a5637f"][tile],
        [[x, z], [x + 1.43, z], [x + 1.43, z + 1.43], [x, z + 1.43]]);
    }
  }
  disk("#ef969846", 0, 0, arena + 0.1);
  for (const r of [1.55, 1.7, 2.87, arena - 0.15, arena]) {
    disk("#ffd091", 0, 0, r, 0, tau, r - 0.032);
  }
  for (let j = 0; j < 12; j++) {
    const t = tau * j / 12;
    const pt = (r, delta) => [sin(t + delta) * r, cos(t + delta) * r];
    for (const a of [-1, 1]) {
      floor(a < 0 ? "#ffcb8c" : "#cc817e",
        [pt(1.75, 0), pt(2, a * 0.17), pt(2.76, 0)]);
      floor("#ffde87", [pt(5.5, 0), pt(5.75, a * 0.022), pt(5.91, 0)]);
    }
  }
  for (const [x, z] of fallen) {
    const p = cam.view(x, z);
    if (p[1] < 1) continue;
    const [u, v] = cam.screen(p);
    if (u > 0 && u < W) oval("#ffbbbf", u, v, 20 / p[1], 9 / p[1], -0.3);
  }
  const f = s.foe;
  const winding = f.phase === "windup", flashing = f.timer <= danger;
  if (winding) {
    const a = f.heading - f.arc, b = f.heading + f.arc;
    const progress = 1 - f.timer / f.duration;
    disk(flashing ? "#ffb504ad" : "#fb1a3e9c", f.x, f.z, strikeRadius, a, b);
    disk(flashing ? "#ffef7b" : "#ff6771", f.x, f.z, strikeRadius, a, b, strikeRadius - 0.08);
    disk("#fff4bc", f.x, f.z, strikeRadius * progress, a, b, Math.max(0, strikeRadius * progress - 0.05));
  }
  for (const [unit, color] of [[f, "#ff8b64"], [s.hero, "#8cfff9"]]) {
    if (unit === f && f.phase === "defeated") continue;
    disk("#2813327a", unit.x, unit.z, 0.6);
    disk(color, unit.x, unit.z, 0.63, 0, tau, 0.59);
  }
}

function sword(accent, hero) {
  box("#14152d", -4, -12, 8, 35);
  for (let y = -9; y <= 22; y += 6) line(accent, 2, -4, y, 3, y - 4);
  box("#ffc253", -14, -15, 28, 5);
  poly("#241934", -5, -15, -1, -112, 6, -135, 8, -104, 5, -15);
  poly("#ffffea", -3, -15, 0, -111, 6, -135, 6, -105, 3, -15);
  line(accent, 2, -1, -15, 3, -109);
  if (!hero) line("#ff6638", 4, 6, -15, 9, -118);
}

const uniforms = [
  ["#fe4c34", "#8e183b", "#ffb353"],
  ["#9448ce", "#472672", "#ecacff"],
  ["#39305a", "#1a1134", "#ff5b64"],
];

// A painterly rig, with its feet rooted at projected world positions.
function fighter(hero, s, walking) {
  const f = s.foe;
  const [cloth, shade, accent] = hero ? ["#00aea8", "#125069", "#96ffef"] : uniforms[s.round];
  const dark = "#171730", armor = "#273053", gold = "#ffbf60";
  const t = s.clock, dash = hero && s.action === "dodge";
  const guard = hero && s.action === "parry";
  const swing = hero && s.action === "slash";
  const charge = !hero && f.phase === "windup";
  const attack = !hero && f.phase === "rest" && f.duration - f.timer < 0.38;
  const wind = sin(t * 7), injure = s.flash > 0.16 && s.effect === (hero ? "hurt" : "hit");
  const stride = (hero ? walking : f.phase === "approach" && s.status === "playing") ? sin(t * 14) : 0;
  if (dash) ctx.transform(1, 0, -0.26, 0.68, 0, 0);
  if (!hero && f.phase === "stunned") ctx.scale(1, 0.72);
  if (injure) ctx.rotate(hero ? -0.13 : 0.14);
  if (!hero) ctx.scale(-1, 1);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * (16 + stride * 9), Math.min(0, side * stride * 18));
    ctx.rotate(side * (0.1 + stride * 0.08));
    poly(dark, -15, -76, 12, -72, 14, -53, 9, -22, 9, 0, -17, 0, -15, -8, -8, -15, -13, -40);
    poly(armor, -14, -46, 4, -52, 10, -22, -6, -12);
    for (const y of [-31, -24, -17]) line("#5a5c85", 3, -9, y, 8, y - 5);
    line(gold, 3, -10, -13, 10, -16);
    ctx.restore();
  }
  ctx.translate(0, 2 * sin(t * 3) - Math.abs(stride) * 4);
  // Split hakama, belt, overlapping shoulder plates.
  poly(dark, -28, -102, 26, -98, 37, -69, 59, -41, 20, -32, 5, -50, -12, -27, -54, -40);
  poly(shade, -21, -87, 22, -90, 45, -47, 26, -45, 2, -74, -16, -39, -44, -46);
  for (const side of [-1, 1]) {
    poly(cloth, side * 15, -100, side * 30, -97, side * 52, -48, side * 41, -51);
  }
  line(gold, 2, -48, -46, -16, -35, 2, -52);
  line(accent, 1.5, 48, -48, 28, -42, 18, -59);
  poly(shade, -10, -98, -15, -74, -40, -53 + wind * 3, -25, -76);
  line(gold, 1.5, -10, -98, -15, -74, -40, -53 + wind * 3);
  poly(dark, -45, -140, -16, -152, 23, -152, 46, -129, 29, -95, -27, -95);
  poly(shade, -31, -135, 10, -150, 36, -133, 22, -99, -18, -99);
  poly(cloth, -33, -136, -18, -149, 15, -150, 33, -136, -4, -117);
  poly(accent, -23, -123, -3, -132, 12, -128, 3, -120, -4, -109);
  poly(dark, -10, -122, -3, -128, 4, -125, -4, -117);
  box(dark, -29, -100, 58, 14);
  box("#b75432", -29, -99, 58, 6);
  box(gold, -12, -99, 18, 8);
  // Off hand and a windblown sash.
  poly(dark, -36, -140, -59, -114, -43, -85, -32, -84, -39, -107, -24, -124);
  poly(armor, -43, -134, -57, -119, -52, -103, -36, -118);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    for (let i = 0; i < 3; i++) {
      const y = -142 + i * 7, x = 23 + i * 6;
      poly(armor, x, y, x + 15, y - 2, x + 28, y + 10, x + 10, y + 11);
      line(i === 0 ? gold : shade, 2.2, x, y, x + 15, y - 1, x + 27, y + 9);
    }
    ctx.restore();
  }
  const scarf = hero ? "#fff1ca" : "#fc6840";
  poly(scarf, -7, -154, -45, -157, -72, -145 + wind * 4, -101, -152 + wind * 7,
    -125, -144 + wind * 8, -100, -146 + wind * 8, -71, -133 + wind * 4, -39, -142, 7, -136);
  poly(hero ? accent : gold, -9, -153, -48, -138, -82, -112 + wind * 9, -54, -125, -21, -129);
  // Tied hair and the enemy's lacquered horned mask.
  oval(dark, 2, -171, 22, 25);
  if (hero) {
    poly("#ffc695", 12, -179, 24, -177, 24, -156, 14, -153);
    oval(dark, 2, -178, 23, 18);
    oval(dark, -12, -198, 11, 11);
    line(gold, 4, -19, -191, -3, -194);
    poly(dark, -10, -174, -37, -156, -45, -141, -42, -159, -24, -184);
    poly(dark, -9, -176, -19, -134, 1, -149, 12, -168, 14, -148, 20, -183);
    line("#5c6383", 3, -18, -183, -5, -189, 8, -187);
    line(accent, 2, -3, -192, 12, -188, 20, -181);
    line("#393752", 2, -17, -203, -10, -205, -4, -200);
    line("#393752", 3, -13, -177, -22, -167, -36, -160);
    line("#393752", 3, 0, -179, 0, -158, -9, -146);
  } else {
    for (const k of [-1, 1]) {
      poly(gold, k * 9, -181, k * 26, -203, k * 21, -176);
      poly(armor, k * 9, -178, k * 27, -176, k * 40, -146, k * 17, -150);
      poly("#ffe6a9", k * 3, -165, k * 17, -173, k * 12, -163, k * 3, -161);
      if (charge) glow(k * 8, -166, 20, "#ff7338df");
    }
    poly(cloth, -15, -160, 0, -164, 15, -160, 6, -144, -7, -144);
    poly(gold, -22, -180, 0, -184, 22, -180, 0, -171);
  }
  // Both fighter poses use the same blade pivot and independent timing.
  let rotation = 1.16, handX = 59, handY = -79;
  if (charge) {
    rotation = 0.55 - (1 - f.timer / f.duration) * 0.73;
    handY = -152;
  } else if (guard) {
    rotation = -0.82;
    handY = -119;
    handX = 44;
  } else if (attack || swing) {
    const progress = Math.min(1, (hero ? s.duration - s.remaining : f.duration - f.timer) / 0.26);
    const side = hero && s.swing ? -1 : 1;
    rotation = side * (1.4 - 3 * progress);
    handX = sin(rotation) * 57;
    handY = -108 + 19 * progress;
    const trail = accent + "bb";
    ctx.beginPath();
    ctx.ellipse(0, -109, 184, 73, side * 0.28, -PI * (1 - progress), PI * progress);
    ctx.strokeStyle = trail;
    ctx.lineWidth = 16;
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#fff9cf";
    ctx.stroke();
  }
  line(dark, 20, 36, -121, 51, -107, handX, handY);
  line(armor, 10, 36, -121, 51, -107, handX, handY);
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(rotation);
  sword(accent, hero);
  oval(dark, 0, 0, 10, 9);
  ctx.restore();
  if (guard) {
    oval("#77fff329", 18, -105, 103, 103);
    ctx.strokeStyle = "#8affee";
    ctx.lineWidth = 4;
    ctx.stroke();
  }
}

function drawFighter(cam, s, hero, walking) {
  const unit = hero ? s.hero : s.foe;
  const foot = cam.view(unit.x, unit.z);
  const [u, v] = cam.screen(foot);
  const size = (v - cam.screen(foot, 1.9)[1]) / 210;
  const gone = unit.phase === "defeated";
  const injure = s.flash > 0.18 && s.effect === (hero ? "hurt" : "hit");
  ctx.save();
  ctx.translate(u, v);
  ctx.scale(size, size);
  if (gone) {
    ctx.globalAlpha = Math.max(0, unit.timer / unit.duration);
    ctx.translate(0, -50 * (1 - ctx.globalAlpha));
  }
  fighter(hero, s, walking);
  if (injure || s.effect === "counter" && s.flash > 0 && hero) {
    const p = 1 - s.flash / 0.32;
    glow(0, -108, 126, "#ffee80cd");
    for (let i = 0; i < 25; i++) {
      const a = tau * i / 25, r = (48 + Math.cos(21 * i) * 32) * (1 + 2 * p);
      line("#fff7bb", 3, r * cos(a), -108 + r * sin(a), 1.5 * r * cos(a), -108 + 1.5 * r * sin(a));
    }
  }
  ctx.restore();
  if (hero || gone) return;
  const winding = unit.phase === "windup", lit = winding && unit.timer <= danger;
  const broken = unit.phase === "stunned";
  if (!winding && !broken) return;
  const y = v - size * 210 - 45;
  const col = broken ? "#82ffeb" : lit ? "#ffe365" : "#ff7154";
  box("#191029e8", u - 72, y - 23, 144, 47);
  box(col, u - 72, y + 21, 144 * unit.timer / unit.duration, 4);
  label(broken ? "追击 ×3" : lit ? "弹反！" : "蓄力", u, y, 29, col, "center");
}

function label(text, x, y, size, color, align) {
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.font = "bold " + size + "px system-ui, sans-serif";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function hud(s) {
  box(gradient(0, 116, "#160e2ce3", "#28122f00"), 0, 0, W, 116);
  const guard = guards[s.round];
  for (const hero of [true, false]) {
    const cap = hero ? 5 : guard.hp, hp = hero ? s.hero.hp : s.foe.hp;
    const col = hero ? "#7cffe0" : "#ff7d65";
    const x = hero ? 28 : W - 28;
    label(hero ? "风行者" : guard.name, x, 32, 26, "#fff6df", hero ? "left" : "right");
    for (let i = 0; i < cap; i++) {
      const a = x + (hero ? i : -i - 1) * 325 / cap, w = 325 / cap - 3;
      box("#2c1635", a - 2, 52, w + 4, 20);
      if (i < hp) {
        box(col, a, 54, w, 16);
        box("#fff5", a, 54, w, 4);
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    const x = W / 2 + (i - 1) * 35;
    const col = i < s.round || s.status === "won" ? "#ffe692" : i === s.round ? "#fff8e2" : "#685071";
    poly(col, x, 24, x + 13, 39, x, 54, x - 13, 39);
    if (i >= s.round && s.status !== "won") poly("#281731", x, 29, x + 8, 39, x, 49, x - 8, 39);
  }
  if (s.effect === "hurt" && s.flash > 0) {
    const g = ctx.createRadialGradient(465, 300, 140, 465, 300, 530);
    g.addColorStop(0, "#ff000000");
    g.addColorStop(1, "#fa1b35ee");
    ctx.save();
    ctx.globalAlpha = s.flash * 2.65;
    box(g, 0, 0, W, H);
    ctx.restore();
  }
}

export function renderer(canvas) {
  ctx = canvas.getContext("2d", { alpha: false });
  const textures = { sky: panorama(), trees: [cherry(), cherry(), cherry()], gate: gate() };
  const fallen = Array.from({ length: 520 }, () => [random() * 17 - 8.5, random() * 17 - 8.5]);
  const petals = Array.from({ length: 87 }, () => [random() * W, random() * H, random() * 4 + 1]);
  return (s, walking) => {
    const cam = camera(s);
    scenery(cam, textures);
    floor(cam, s, fallen);
    drawFighter(cam, s, false, walking);
    drawFighter(cam, s, true, walking);
    for (const [x, y, r] of petals) {
      const u = (x + (s.clock * 32 - cam.camYaw * 63) * r + W * 2) % W;
      const v = (y + s.clock * 32 + sin(x + s.clock * 2) * 22) % H;
      oval("#ffd1dbd6", u, v, r + 0.8, r * 0.42, y + s.clock * 2);
    }
    hud(s);
  };
}
