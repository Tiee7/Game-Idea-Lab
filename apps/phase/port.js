import { cover, pad, clamp, visible, aimed, distance, bearing } from "./game.js";

const W = 1200,
  H = 720,
  F = 635,
  horizon = 356,
  eye = 1.64;
const colors = {
  aqua: ["#33d5cf", "#159da4", "#0a687d", "#094866", "#e1ffff"],
  rust: ["#ffab52", "#f76a30", "#b34029", "#772830", "#ffe39a"],
  navy: ["#99afbb", "#466579", "#2a3d52", "#112a41", "#f7d489"],
  ice: ["#fff6e0", "#e6e8dd", "#99baca", "#4e768d", "#ffffff"],
};
const dark = "#132539",
  amber = "#ffb337",
  aqua = "#62ffec";
const tau = Math.PI * 2;
function path(c, pts, color, width = 0) {
  c.beginPath();
  for (const [x, y] of pts) c.lineTo(x, y);
  if (width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  } else {
    c.fillStyle = color;
    c.fill();
  }
}
function rect(c, x, y, w, h, col) {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
}
function oval(c, x, y, w, h, col) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, tau);
  c.fillStyle = col;
  c.fill();
}
function label(c, text, x, y, size, color, align = "center") {
  c.fillStyle = color;
  c.font = "900 " + size + "px system-ui,sans-serif";
  c.textAlign = align;
  c.fillText(text, x, y);
}

// Perspective view with verticals kept upright. Clip every surface to the
// near plane before perspective division, even when standing beside a crate.
function camera(p, c) {
  const sin = Math.sin(p.angle),
    cos = Math.cos(p.angle);
  const depth = (x, z) => (x - p.x) * sin + (z - p.z) * cos;
  function project(x, z, y) {
    const scale = F / depth(x, z);
    return [W / 2 + ((x - p.x) * cos - (z - p.z) * sin) * scale, horizon + (eye - y) * scale, scale];
  }
  function face(col, verts) {
    const result = [];
    let a = verts.at(-1),
      da = depth(...a);
    for (const b of verts) {
      const db = depth(...b);
      if (da > 0.12 !== db > 0.12) {
        const frac = (0.12 - da) / (db - da);
        result.push(project(...a.map((v, i) => v + frac * (b[i] - v))));
      }
      if (db > 0.12) result.push(project(...b));
      a = b;
      da = db;
    }
    if (result.length > 2 && !result.every(([x]) => x < 0) && !result.every(([x]) => x > W))
      path(c, result, col);
  }
  const ground = (x, z, w, h, col, y = 0) =>
    face(col, [
      [x, z, y],
      [x + w, z, y],
      [x + w, z + h, y],
      [x, z + h, y],
    ]);
  return { project, face, ground, depth };
}
function skyline(c, p) {
  const sky = c.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, "#1999d4");
  sky.addColorStop(0.76, "#8be7ee");
  sky.addColorStop(1, "#fff3d0");
  rect(c, 0, 0, W, horizon + 1, sky);
  const scroll = (x) => ((((x - p.angle * F) % (tau * F)) + tau * F + 340) % (tau * F)) - 340;
  for (let i = 0; i < 18; i++) {
    const x = scroll(180 + i * 232),
      y = 40 + ((i * 53) % 162);
    path(
      c,
      [
        [x - 160, y + 12],
        [x - 72, y],
        [x - 52, y - 24],
        [x + 2, y - 29],
        [x + 37, y - 55],
        [x + 80, y - 56],
        [x + 121, y - 17],
        [x + 165, y - 20],
        [x + 260, y + 7],
      ],
      "#ffffffbe",
    );
    path(
      c,
      [
        [x - 225, y + 21],
        [x - 39, y + 17],
        [x + 105, y + 21],
      ],
      "#ffffffac",
    );
  }
  for (let i = 0; i < 35; i++) {
    const x = scroll(i * 122),
      y = 145 + ((i * 461) % 170);
    path(
      c,
      [
        [x - 172, horizon],
        [x - 24, y + 7],
        [x + 17, y],
        [x + 189, horizon],
      ],
      "#62b9cc",
    );
    path(
      c,
      [
        [x - 172, horizon],
        [x - 24, y + 7],
        [x + 17, y],
        [x - 47, horizon],
      ],
      "#89d5dc",
    );
  }
  for (let i = 0; i < 90; i++) {
    const x = scroll(i * 47),
      y = 201 + ((i * 83) % 130),
      h = 350 - y;
    rect(c, x, y, 42, h, "#5593b0");
    rect(c, x + 30, y, 16, h, "#83c3cd");
    rect(c, x + 24, y - 15, 3, 15, "#59a4bc");
    for (let k = 0; k < 5; k++) rect(c, x + 4, y + 5 + k * 11, 20, 3, "#b6efe9");
  }
}

// A painted plane expressed in local horizontal and vertical coordinates.
function plane(cam, x, z, u, v) {
  const at = (a, h) => [x + u * a, z + v * a, h];
  function panel(a, b, w, h, col) {
    cam.face(col, [at(a, b), at(a + w, b), at(a + w, b + h), at(a, b + h)]);
  }
  panel.beam = (a, b, d, e, width, col) => {
    const len = Math.hypot(d - a, e - b);
    const m = ((e - b) * width) / len / 2,
      n = ((d - a) * width) / len / 2;
    cam.face(col, [at(a - m, b + n), at(d - m, e + n), at(d + m, e - n), at(a + m, b - n)]);
  };
  return panel;
}
function crane(r) {
  const gold = "#ff9d28",
    shade = "#b75031";
  for (let i = 0; i < 2; i++) {
    const a = i * 2.4;
    r(a, 0, 0.52, 12, shade);
    r(a, 0, 0.31, 12, gold);
    r.beam(a, 10, a + (i ? 1 : -1) * 1.7, 1, 0.42, gold);
  }
  for (let i = 1; i < 12; i += 2) r.beam(0.32, i, 2.55, i + 1.95, 0.19, gold);
  r(-4, 8.2, 15, 0.64, shade);
  r(-4, 8.5, 15, 0.48, gold);
  r(-4, 9.65, 15, 0.14, gold);
  for (let i = -4; i < 11; i++) r.beam(i, 9, i + 0.95, 9.65, 0.12, gold);
  for (const a of [-3.8, 10.6]) r.beam(1.3, 13, a, 9, 0.055, dark);
  r(-0.2, 11.8, 3.3, 0.38, gold);
  r(0.87, 12, 1, 1, gold);
  r(-3.8, 7.25, 2, 1.35, "#263e55");
  r(2.55, 7, 1.8, 1.3, "#fff1cd");
  r(2.72, 7.35, 1.65, 0.65, "#13516a");
  r(9, 4.4, 0.07, 4, dark);
  r(9.6, 4.4, 0.07, 4, dark);
  r(8.92, 4.25, 0.89, 0.45, gold);
  r(8.35, 3.1, 2, 1.05, "#e26039");
}
function dock(cam, x, z, u, v, gate) {
  const r = plane(cam, x, z, u, v);
  r(0, 0, 28, 2.05, "#7495aa");
  r(0, 0.4, 28, 1.37, "#a8bcc2");
  r(0, 0.3, 28, 0.2, "#354f64");
  r(0, 1.87, 28, 0.14, "#ffb342");
  for (let k = 0; k <= 27; k += 3) {
    r(k, 0, 0.18, 2.08, "#354e67");
    r(k + 0.7, 1.54, 1.66, 0.12, "#e6fbf1");
  }
  for (const a of [0, 20]) {
    r(a, 0, 8, 5.45, "#4c6a81");
    r(a, 2.2, 8.1, 3.15, "#dae5df");
    r(a, 3.42, 8.12, 1.46, "#26657e");
    for (let i = 0; i < 8; i++) {
      r(a + i, 3.42, 0.13, 1.46, "#b3c7cf");
      r(a + i + 0.2, 4.52, 0.6, 0.12, "#91e3ee");
    }
    r(a, 5.3, 8.04, 0.34, "#233e55");
    r(a + 1, 5.64, 3, 0.64, "#839ba5");
    r(a + 0.4, 5.6, 0.05, 2, dark);
    r(a + 0.2, 7.3, 0.45, 0.08, dark);
    r(a + 0.9, 0.65, 5.5, 2.45, "#315067");
    for (let i = 0; i < 11; i++) r(a + 1, 0.68 + i * 0.2, 5, 0.04, "#577c8f");
  }
  if (!gate) return;
  r(9, 0, 10, 7.2, "#193b57");
  r(9, 4, 10, 3.1, "#f3edce");
  r(9, 6.94, 10, 0.38, "#e36630");
  r(9.42, 4.7, 4.2, 1.6, "#1d677c");
  for (let i = 0; i < 6; i++) r(9.55 + i * 0.67, 4.7, 0.065, 1.6, "#9bbbc8");
  r(9.42, 4.45, 4.2, 0.12, "#ff8e3d");
  r(10, 0, 8, 3.6, "#587887");
  for (let i = 0; i < 12; i++) r(10, 0.02 + i * 0.29, 8, 0.045, "#264156");
  for (const a of [9.3, 18.3]) {
    r(a, 0, 0.4, 4, "#ff943d");
    for (let i = 0; i < 6; i++) r.beam(a, i * 0.62, a + 0.4, i * 0.62 + 0.32, 0.23, dark);
  }
  r(14.7, 4.5, 1.42, 1.94, dark);
  r(15, 4.78, 0.82, 1.38, "#f3edce");
  r(16.55, 5.1, 0.3, 1.34, dark);
  r(16.55, 5.1, 1.5, 0.3, dark);
  r(17.54, 4.5, 0.3, 1.94, dark);
}
function cargo(cam, p, [l, n, h, f, height, style]) {
  const [lit, mid, shade, low, trim] = colors[style];
  function wall(r, w, sun) {
    const y = height;
    r(0, 0, w, y, low);
    r(0.055, 0.12, w - 0.11, y - 0.22, sun ? mid : shade);
    const cols = Math.round((w - 0.54) / 0.36);
    for (let i = 0; i < cols; i++) {
      const u = 0.27 + (i * (w - 0.54)) / cols;
      r(u, 0.26, 0.205, y - 0.52, sun ? shade : low);
      r(u, 0.26, 0.056, y - 0.52, sun ? lit : mid);
    }
    r(0, y - 0.2, w, 0.18, sun ? lit : mid);
    r(0, 0.07, w, 0.085, sun ? lit : mid);
    for (const a of [0.04, w - 0.23]) {
      r(a, 0, 0.19, y, sun ? mid : shade);
      r(a, 0, 0.05, y, sun ? lit : mid);
      for (const b of [0, y - 0.24]) {
        r(a - 0.04, b, 0.27, 0.24, low);
        r(a + 0.02, b + 0.06, 0.12, 0.09, mid);
      }
    }
    const sx = w * 0.64,
      y0 = y - 0.83;
    if (w > 1.8) {
      r(sx - 0.1, y0 - 0.07, 0.86, 0.52, low);
      for (let i = 0; i < 3; i++) r.beam(sx + 0.22 * i, y0, sx + 0.22 * i + 0.14, y0 + 0.36, 0.13, trim);
      r(0.25, 0.29, w * 0.32, 0.14, trim);
      r(0.25, 0.49, w * 0.18, 0.056, trim);
      if (y > 3) {
        r(0.28, y - 1.37, 0.91, 0.9, sun ? mid : shade);
        r.beam(0.43, y - 1.26, 0.73, y - 0.61, 0.105, trim);
        r.beam(0.73, y - 0.61, 1.06, y - 1.26, 0.105, trim);
        r.beam(0.6, y - 1.11, 0.98, y - 1.11, 0.08, trim);
      }
    }
  }
  if (p.x <= l) wall(plane(cam, l, f, 0, -1), f - n, true);
  if (p.x >= h) wall(plane(cam, h, n, 0, 1), f - n, false);
  if (p.z <= n) wall(plane(cam, l, n, 1, 0), h - l, true);
  if (p.z >= f) wall(plane(cam, h, f, -1, 0), h - l, false);
}
function deck(cam) {
  const { ground, face } = cam;
  ground(-14, -14, 28, 28, "#91adb9");
  for (let k = -14; k < 14; k += 2) {
    ground(k, -14, 0.022, 28, "#658599");
    ground(-14, k, 28, 0.025, "#66899b");
    for (let j = -14; j < 14; j += 2) {
      ground(k + 0.1, j + 0.1, 0.055, 0.055, "#527084");
      if ((2 * k + j) % 6 === 0) ground(k + 0.084, j + 0.15, 0.82, 0.082, "#adc4c8");
    }
  }
  for (const x of [-10, 9.6]) {
    ground(x, -14, 0.42, 28, dark);
    ground(x + 0.06, -14, 0.09, 28, "#6b91a2");
    ground(x + 0.34, -14, 0.055, 28, "#dff3ee");
  }
  for (const x of [-3.3, 3.15]) {
    ground(x, -14, 0.115, 28, amber);
    ground(x + 0.16, -14, 0.047, 28, "#fff3cc");
    ground(-14, x, 28, 0.12, "#e6f0e3");
  }
  for (let j = -14; j < 14; j += 2) {
    ground(-0.047, j, 0.094, 1.14, "#fff6da");
    ground(j, 1, 1.1, 0.079, "#ffdd6b");
  }
  for (let i = 0; i < 13; i++) ground(-3.07 + i * 0.48, -6.32, 0.26, 0.82, "#fff7db");
  for (let i = 0; i < 2; i++) {
    const z = -9 + i * 0.51;
    face("#fff8d6", [
      [-0.75, z, 0],
      [0, z + 0.42, 0],
      [0.75, z, 0],
      [0.75, z + 0.23, 0],
      [0, z + 0.65, 0],
      [-0.75, z + 0.23, 0],
    ]);
  }
  for (const [l, n, h, f, y] of cover) {
    const dx = y * 0.7,
      dz = y * 0.4;
    face("#21436677", [
      [l, n, 0],
      [h, n, 0],
      [h + dx, n + dz, 0],
      [h + dx, f + dz, 0],
      [l + dx, f + dz, 0],
      [l, f, 0],
    ]);
    ground(l - 0.13, n - 0.13, h - l + 0.26, f - n + 0.26, "#253c56aa");
  }
  ground(-1.3, -0.3, 2.6, 2.6, "#155a65");
  ground(-1.18, -0.18, 2.36, 2.36, "#24aa91");
  ground(-0.25, 0.22, 0.5, 1.58, "white");
  ground(-0.8, 0.75, 1.6, 0.5, "white");
}
function background(c, p) {
  const cam = camera(p, c);
  skyline(c, p);
  rect(c, 0, horizon, W, H - horizon, "#a1b8b9");
  crane(plane(cam, -13, 25, 1, 0));
  crane(plane(cam, 22, 12, 0, -1));
  crane(plane(cam, -23, -7, 0, 1));
  crane(plane(cam, -12, -24, 1, 0));
  deck(cam);
  dock(cam, -14, 14, 1, 0, true);
  dock(cam, 14, -14, -1, 0, false);
  dock(cam, -14, -14, 0, 1, false);
  dock(cam, 14, 14, 0, -1, true);
  const dist = ([l, n, h, f]) => Math.hypot(p.x - clamp(p.x, l, h), p.z - clamp(p.z, n, f));
  for (const box of [...cover].sort((a, b) => dist(b) - dist(a))) cargo(cam, p, box);
}
function drone(c, x, y, size, d, time) {
  c.save();
  c.translate(x, y + Math.sin(time * 3.7 + d.id * 2) * size * 0.055);
  c.scale(size / 100, size / 100);
  const alert = d.lock,
    phaseColor = d.phase === "cyan" ? "#28d5e7" : "#ffb34e",
    t = alert ? "#ff442b" : phaseColor;
  const white = d.flash ? "#ffef8c" : "#fff8e9";
  c.rotate(Math.sin(time * 2 + d.id) * 0.06);
  for (const dir of [-1, 1]) {
    c.save();
    c.scale(dir, 1);
    path(
      c,
      [
        [16, 12],
        [56, -13],
        [64, -29],
        [82, -29],
        [80, -8],
        [47, 21],
      ],
      dark,
    );
    path(
      c,
      [
        [18, 4],
        [60, -15],
        [71, -15],
        [49, 7],
      ],
      "#556477",
    );
    path(
      c,
      [
        [43, -34],
        [85, -34],
        [94, -23],
        [80, 4],
        [51, 3],
        [41, -9],
      ],
      dark,
    );
    path(
      c,
      [
        [42, -33],
        [82, -33],
        [89, -24],
        [78, -9],
        [49, -10],
        [41, -17],
      ],
      white,
    );
    path(
      c,
      [
        [69, -32],
        [82, -32],
        [89, -24],
        [77, -9],
        [67, -9],
        [74, -23],
      ],
      t,
    );
    path(
      c,
      [
        [37, -19],
        [56, -19],
        [51, 2],
        [39, 11],
        [27, 11],
      ],
      dark,
    );
    rect(c, 48, -14, 16, 5, "#445474");
    rect(c, 57, 2, 20, 8, dark);
    rect(c, 59, 8, 15, 4, aqua);
    path(
      c,
      [
        [60, 14],
        [73, 14],
        [67, 38],
      ],
      "#82ffffab",
    );
    rect(c, 60, -42, 12, 11, dark);
    oval(c, 65, -43, 38, 6, "#23354bc9");
    oval(c, 65, -43, 31, 2, "#cfeef4");
    rect(c, 62, -49, 6, 6, dark);
    path(
      c,
      [
        [27, 10],
        [35, 18],
        [38, 37],
        [24, 40],
        [16, 29],
      ],
      dark,
    );
    rect(c, 28, 30, 6, 5, t);
    c.restore();
  }
  path(
    c,
    [
      [-39, -12],
      [-24, -33],
      [24, -33],
      [39, -12],
      [39, 18],
      [20, 39],
      [-20, 39],
      [-39, 18],
    ],
    dark,
  );
  path(
    c,
    [
      [-40, -10],
      [-26, -30],
      [26, -30],
      [40, -10],
      [23, -2],
      [-23, -2],
    ],
    white,
  );
  path(
    c,
    [
      [-26, -30],
      [-13, -30],
      [-6, -9],
      [-19, -9],
    ],
    t,
  );
  path(
    c,
    [
      [-36, 11],
      [-18, 24],
      [18, 24],
      [36, 11],
      [21, 34],
      [-22, 34],
    ],
    "#9db7c2",
  );
  oval(c, 0, 0, 24, 24, dark);
  oval(c, 0, 0, 20, 20, "#4f5c69");
  oval(c, 0, 0, 17, 17, "#221629");
  c.shadowColor = alert ? "#ff1900" : phaseColor;
  c.shadowBlur = 15;
  oval(c, 0, 0, 13, 13, alert ? "#ff351f" : phaseColor);
  oval(c, -2, -2, 8, 8, alert ? "#ffac49" : "#fff4d7");
  oval(c, -3, -2, 5, 5, "#fff");
  c.restore();
  if (d.hp === 1 || alert) {
    const width = clamp(size * 1.1, 45, 135);
    rect(c, x - width / 2, y - size * 0.66 - 5, width, 7, dark);
    rect(
      c,
      x - width / 2,
      y - size * 0.66 - 5,
      width * (alert ? 1 - d.charge / 1.25 : 0.5),
      7,
      alert ? "#ff503b" : amber,
    );
  }
}
function rifle(c, s) {
  const kick = s.burst * 155;
  c.save();
  c.translate(
    Math.sin(s.steps) * 7 + kick,
    Math.sin(s.steps * 2) * 4 + kick + Math.sin((s.reload / 1.3) * Math.PI) * 118,
  );
  if (s.burst) {
    const glow = c.createRadialGradient(666, 427, 10, 666, 427, 104);
    glow.addColorStop(0, "#fffffd");
    glow.addColorStop(0.32, "#ffe650bf");
    glow.addColorStop(1, "#ff7c0000");
    oval(c, 666, 427, 104, 104, glow);
    path(
      c,
      [
        [673, 445],
        [602, 372],
        [659, 396],
        [641, 354],
        [687, 405],
        [709, 395],
        [676, 438],
      ],
      "white",
    );
  }
  // Buttstock, sleeve and left support glove.
  path(
    c,
    [
      [370, 748],
      [652, 555],
      [735, 566],
      [854, 733],
    ],
    dark,
  );
  path(
    c,
    [
      [415, 741],
      [580, 610],
      [695, 663],
      [685, 755],
    ],
    "#155968",
  );
  path(
    c,
    [
      [440, 730],
      [582, 608],
      [603, 617],
      [477, 729],
    ],
    "#34a9aa",
  );
  path(
    c,
    [
      [494, 686],
      [528, 664],
      [609, 729],
      [550, 724],
    ],
    "#ff7331",
  );
  path(
    c,
    [
      [553, 619],
      [583, 594],
      [607, 560],
      [641, 548],
      [661, 524],
      [702, 513],
      [745, 575],
      [764, 659],
      [681, 731],
    ],
    "#1d283b",
  );
  for (let j = 0; j < 3; j++) {
    const x = 603 + j * 20,
      y = 575 - j * 20;
    path(
      c,
      [
        [x - 6, y + 24],
        [x, y + 2],
        [x + 34, y - 14],
        [x + 45, y + 2],
        [x + 29, y + 28],
        [x + 15, y + 28],
      ],
      "#415366",
    );
    path(
      c,
      [
        [x + 2, y + 2],
        [x + 31, y - 13],
        [x + 35, y - 8],
        [x + 3, y + 9],
      ],
      "#93a5a8",
    );
  }
  // Muzzle, heat shroud, slotted lower rail.
  path(
    c,
    [
      [647, 442],
      [674, 414],
      [713, 417],
      [763, 456],
      [747, 524],
      [688, 506],
      [650, 481],
    ],
    dark,
  );
  path(
    c,
    [
      [657, 437],
      [675, 418],
      [710, 424],
      [735, 444],
      [692, 449],
    ],
    "#6c8997",
  );
  path(
    c,
    [
      [677, 451],
      [695, 436],
      [746, 438],
      [780, 461],
      [735, 487],
      [682, 477],
    ],
    "#fb7735",
  );
  path(
    c,
    [
      [674, 461],
      [701, 448],
      [778, 457],
      [974, 650],
      [901, 735],
      [696, 540],
      [671, 506],
    ],
    dark,
  );
  path(
    c,
    [
      [673, 460],
      [692, 454],
      [803, 500],
      [826, 561],
      [727, 556],
      [671, 505],
    ],
    "#409699",
  );
  path(
    c,
    [
      [673, 460],
      [703, 443],
      [774, 455],
      [837, 504],
      [757, 510],
    ],
    "#f8f4df",
  );
  path(
    c,
    [
      [676, 464],
      [714, 478],
      [782, 516],
      [773, 555],
      [718, 536],
      [676, 499],
    ],
    "#b7cfce",
  );
  for (let j = 0; j < 5; j++) {
    const x = 683 + j * 16,
      y = 475 + j * 8;
    path(
      c,
      [
        [x, y],
        [x + 11, y + 5],
        [x + 9, y + 24],
        [x, y + 18],
      ],
      dark,
    );
  }
  for (let j = 0; j < 5; j++) {
    const x = 701 + j * 21,
      y = 438 + j * 6;
    path(
      c,
      [
        [x, y],
        [x + 9, y - 7],
        [x + 31, y],
        [x + 31, y + 11],
        [x + 7, y + 7],
      ],
      dark,
    );
    path(
      c,
      [
        [x, y],
        [x + 9, y - 7],
        [x + 31, y],
        [x + 24, y + 5],
      ],
      "#7995a2",
    );
  }
  // White composite receiver and its inset orange service panel.
  path(
    c,
    [
      [731, 497],
      [776, 463],
      [918, 476],
      [1155, 626],
      [1240, 769],
      [861, 755],
      [723, 577],
    ],
    dark,
  );
  path(
    c,
    [
      [739, 498],
      [766, 480],
      [908, 494],
      [1116, 612],
      [971, 655],
    ],
    "#faf5df",
  );
  path(
    c,
    [
      [740, 504],
      [835, 551],
      [865, 616],
      [862, 662],
      [738, 556],
    ],
    "#de5c28",
  );
  path(
    c,
    [
      [740, 504],
      [830, 548],
      [848, 586],
      [742, 530],
    ],
    "#ff9540",
  );
  path(
    c,
    [
      [747, 495],
      [776, 470],
      [842, 492],
      [811, 528],
    ],
    "#ffd586",
  );
  path(
    c,
    [
      [737, 560],
      [837, 628],
      [852, 671],
      [763, 608],
    ],
    "#466271",
  );
  path(
    c,
    [
      [815, 585],
      [888, 559],
      [987, 609],
      [1088, 735],
      [878, 729],
      [814, 660],
    ],
    "#132335",
  );
  path(
    c,
    [
      [833, 590],
      [885, 578],
      [974, 615],
      [1005, 681],
      [912, 678],
    ],
    "#355368",
  );
  path(
    c,
    [
      [831, 607],
      [858, 620],
      [951, 737],
      [897, 729],
      [832, 654],
    ],
    "#0ea39f",
  );
  path(
    c,
    [
      [848, 626],
      [864, 640],
      [917, 714],
      [897, 702],
    ],
    aqua,
  );
  path(
    c,
    [
      [902, 562],
      [997, 557],
      [1165, 653],
      [1217, 731],
      [1031, 736],
      [952, 662],
    ],
    "#77929e",
  );
  path(
    c,
    [
      [902, 562],
      [997, 557],
      [1165, 653],
      [1043, 655],
    ],
    "#d2dfdd",
  );
  path(
    c,
    [
      [972, 603],
      [1075, 660],
      [1115, 732],
      [1052, 737],
    ],
    "#fc7631",
  );
  for (const [x, y] of [
    [750, 517],
    [802, 551],
    [856, 608],
    [1023, 604],
    [1067, 623],
    [1159, 695],
  ]) {
    oval(c, x, y, 5, 5, dark);
    oval(c, x - 1, y - 1, 2, 2, "#99afb9");
  }
  // Reflex sight, glass and luminous ammo display.
  path(
    c,
    [
      [777, 503],
      [782, 441],
      [814, 405],
      [898, 401],
      [940, 437],
      [955, 544],
      [914, 586],
      [812, 554],
    ],
    dark,
  );
  path(
    c,
    [
      [781, 444],
      [815, 408],
      [898, 405],
      [917, 424],
      [827, 431],
      [795, 467],
    ],
    "#8ba8ab",
  );
  path(
    c,
    [
      [782, 451],
      [801, 439],
      [815, 543],
      [785, 501],
    ],
    "#41566a",
  );
  path(
    c,
    [
      [815, 448],
      [832, 426],
      [905, 423],
      [933, 447],
      [944, 525],
      [824, 521],
    ],
    "#4c6471",
  );
  path(
    c,
    [
      [824, 449],
      [838, 435],
      [902, 432],
      [921, 449],
      [933, 506],
      [833, 507],
    ],
    "#101e30",
  );
  path(
    c,
    [
      [835, 453],
      [844, 444],
      [898, 442],
      [912, 453],
      [921, 495],
      [842, 495],
    ],
    "#227587",
  );
  path(
    c,
    [
      [835, 453],
      [844, 444],
      [893, 442],
      [843, 481],
    ],
    "#69d9d5",
  );
  oval(c, 875, 472, 4, 4, "#8bfff3");
  path(
    c,
    [
      [828, 523],
      [934, 523],
      [939, 562],
      [841, 562],
    ],
    "#0a1f27",
  );
  label(c, String(s.ammo).padStart(2, "0"), 884, 553, 32, s.ammo < 3 ? "#ff994a" : aqua);
  label(c, s.phase === "cyan" ? "青相位" : "琥珀相位", 884, 512, 18,
    s.phase === "cyan" ? "#38e3ee" : "#ffc26b");
  c.restore();
}
function radar(c, s) {
  c.save();
  c.translate(106, 105);
  oval(c, 0, 0, 82, 82, "#102339dd");
  oval(c, 0, 0, 78, 78, "#43596e");
  oval(c, 0, 0, 76, 76, "#102435");
  c.beginPath();
  c.arc(0, 0, 76, 0, tau);
  c.clip();
  c.scale(4.15, -4.15);
  const p = s.player;
  for (const [l, n, h, f] of cover) rect(c, l, n, h - l, f - n, "#7899a9");
  if (s.repair) {
    rect(c, -0.42, -0.18, 0.84, 2.36, aqua);
    rect(c, -1.18, 0.58, 2.36, 0.84, aqua);
  }
  c.save();
  c.translate(p.x, p.z);
  c.rotate(-p.angle);
  path(
    c,
    [
      [0, 0],
      [-13, 14],
      [13, 14],
    ],
    "#97ede433",
  );
  path(
    c,
    [
      [0, 2],
      [-1.35, -1],
      [0, -0.46],
      [1.35, -1],
    ],
    "white",
  );
  c.restore();
  for (const d of s.drones) {
    oval(c, d.x, d.z, d.lock ? 1.6 : 1.25, d.lock ? 1.6 : 1.25, d.lock ? "#ff3826" : "#ff803e");
    oval(c, d.x, d.z, 0.37, 0.37, "white");
  }
  c.restore();
}
function hud(c, s) {
  const warning = s.drones.some((d) => d.lock && distance(d.lock, s.player) < 1.05 && visible(s.player, d));
  if (s.damage || s.heal) {
    const edge = c.createRadialGradient(600, 360, 150, 600, 360, 650);
    edge.addColorStop(0, "transparent");
    edge.addColorStop(1, s.damage ? "#ff3813da" : "#00ffafbc");
    rect(c, 0, 0, W, H, edge);
  }
  radar(c, s);
  // Threat arrows help players on narrow screens locate flanking drones.
  const sides = new Map();
  for (const d of s.drones) {
    const angle = bearing(s.player, d) - s.player.angle;
    if (Math.cos(angle) > 0.74 || !visible(s.player, d)) continue;
    const dir = Math.sin(angle) > 0 ? 1 : -1;
    sides.set(dir, d.lock || sides.get(dir));
  }
  for (const [dir, alert] of sides) {
    c.save();
    c.translate(600 + dir * 582, horizon);
    c.scale(-dir, 1);
    path(
      c,
      [
        [0, 0],
        [35, -31],
        [35, 31],
      ],
      dark,
    );
    path(
      c,
      [
        [7, 0],
        [30, -21],
        [30, 21],
      ],
      alert ? "#ff463c" : amber,
    );
    c.restore();
  }
  path(
    c,
    [
      [965, 26],
      [1173, 26],
      [1173, 91],
      [940, 91],
    ],
    "#102337de",
  );
  path(
    c,
    [
      [965, 26],
      [973, 26],
      [948, 91],
      [940, 91],
    ],
    amber,
  );
  label(c, "WAVE  0" + s.wave + " / 03", 1062, 70, 28, "white");
  path(
    c,
    [
      [26, 614],
      [267, 614],
      [238, 690],
      [26, 690],
    ],
    "#102337de",
  );
  rect(c, 49, 640, 32, 10, aqua);
  rect(c, 60, 629, 10, 32, aqua);
  label(c, s.hp, 97, 661, 43, "white", "left");
  for (let i = 0; i < 10; i++)
    rect(c, 45 + i * 18, 670, 15, 9, s.hp > i * 10 ? (s.hp < 35 ? "#ff7243" : aqua) : "#556b79");
  const focus = aimed(s),
    spread = s.burst * 70;
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(600, horizon);
    c.rotate((i * Math.PI) / 2 + (s.hit ? Math.PI / 4 : 0));
    rect(c, 10 + spread, -3, 16, 6, dark);
    rect(c, 11 + spread, -2, 14, 4, s.hit ? amber : "white");
    c.restore();
  }
  oval(c, 600, horizon, 3, 3, focus ? amber : "white");
  let msg = "";
  if (s.status === "running") {
    if (s.noticeTime > 0) msg = s.notice;
    else if (warning) msg = "已锁定 · 横移闪避";
    else if (s.between) msg = "区域安全  /  准备下一波";
    else if (s.heal) msg = "已修复装甲";
  }
  if (msg) {
    rect(c, 416, 30, 368, 52, warning ? "#a4261cdd" : "#12364adc");
    label(c, msg, 600, 67, 28, "white");
  }
  if (s.reload) {
    rect(c, 487, 526, 226, 62, "#122b3de8");
    label(c, "换弹中", 600, 563, 27, "white");
    rect(c, 492, 575, (1 - s.reload / 1.3) * 216, 8, aqua);
  }
}
export function renderer(canvas) {
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d", { alpha: false });
  const backdrop = document.createElement("canvas");
  backdrop.width = W;
  backdrop.height = H;
  const scenery = backdrop.getContext("2d", { alpha: false });
  let previous = "";
  return (s) => {
    const p = s.player,
      key = [p.x, p.z, p.angle].join();
    if (key !== previous) {
      background(scenery, p);
      previous = key;
    }
    c.drawImage(backdrop, 0, 0);
    const cam = camera(p, c);
    const targets = [...s.drones];
    if (s.repair) targets.push(pad);
    for (const d of targets.sort((a, b) => distance(p, b) - distance(p, a))) {
      if (cam.depth(d.x, d.z) < 0.35 || !visible(p, d)) continue;
      const [x, y, k] = cam.project(d.x, d.z, eye);
      const [, floor] = cam.project(d.x, d.z, 0);
      if (d === pad) {
        const [, top] = cam.project(d.x, d.z, 0.84);
        oval(c, x, floor, k, k * 0.17, "#8cffff77");
        rect(c, x - k * 0.3, top - k * 0.3, k * 0.6, k * 0.6, "#104345");
        rect(c, x - k * 0.21, top - k * 0.07, k * 0.42, k * 0.14, aqua);
        rect(c, x - k * 0.07, top - k * 0.21, k * 0.14, k * 0.42, aqua);
      } else {
        if (d.lock) {
          const [tx, ty] =
            cam.depth(d.lock.x, d.lock.z) > 0.45 ? cam.project(d.lock.x, d.lock.z, 0) : [600, H];
          path(
            c,
            [
              [x, y],
              [tx, ty],
            ],
            "#ff341cc9",
            6,
          );
          path(
            c,
            [
              [x, y],
              [tx, ty],
            ],
            "#fff5a9",
            1.5,
          );
        }
        oval(c, x, floor, k * 0.83, k * 0.16, "#10274568");
        drone(c, x, y, Math.min(315, k), d, s.time);
      }
    }
    for (const e of s.effects) {
      if (cam.depth(e.x, e.z) < 0.2 || !visible(e, p)) continue;
      const [x, y] = cam.project(e.x, e.z, eye);
      if (e.type === "bolt") {
        const to = cam.depth(e.to.x, e.to.z) > 0.2 ? cam.project(e.to.x, e.to.z, 0) : [600, H];
        path(c, [[x, y], to], "#ff391d", 21 * e.life);
      } else {
        for (let j = 0; j < 28; j++) {
          const a = j * 43.7,
            r = (0.56 - e.life) * (140 + (j % 9) * 18);
          const size = e.life * ((j % 7) + 4);
          rect(
            c,
            x + r * Math.cos(a),
            y + r * Math.sin(a) + r * r * 0.004,
            size,
            size,
            j % 2 ? amber : "white",
          );
        }
      }
    }
    rifle(c, s);
    hud(c, s);
  };
}
