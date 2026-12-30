import { PI, cos, sin, clamp } from "./armor.js";
export const ink = "#0c1426",
  ice = "#73fff6",
  fire = "#ff4c54",
  sun = "#ffda60",
  milk = "#fffde7";
export const grain = (n) => {
  let a = sin(n * 97.53 + 5.7) * 8965;
  return a - Math.floor(a);
};

// Compose a scene using perspective ground coordinates. Figures use an
// isotropic local basis so castles and characters keep their proportions.
export function atelier(g, w, h) {
  g.scale(w / 1000, h / 600);
  g.lineJoin = "round";
  g.lineCap = "round";
  const ratio = (w / h) * 0.6;
  function shape(c, path, weight = 0, stroke = ink) {
    g.beginPath();
    g.moveTo(path[0], path[1]);
    for (let n = 2; n < path.length; n += 2) g.lineTo(path[n], path[n + 1]);
    if (c) {
      g.closePath();
      g.fillStyle = c;
      g.fill();
    }
    if (weight) {
      g.strokeStyle = stroke;
      g.lineWidth = weight;
      g.stroke();
    }
  }
  function line(c, n, ...path) {
    shape(null, path, n, c);
  }
  function box(c, x, y, a, b) {
    g.fillStyle = c;
    g.fillRect(x, y, a, b);
  }
  function oval(c, x, y, rx, ry = rx, edge = 0, col = ink) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, PI * 2);
    g.fill();
    if (edge) {
      g.strokeStyle = col;
      g.lineWidth = edge;
      g.stroke();
    }
  }
  function fade(a, b, c, d, e = 0, f = 600) {
    const grad = g.createLinearGradient(0, e, 0, f);
    [a, b, c, d].forEach((col, j) => grad.addColorStop(j / 3, col));
    box(grad, 0, e, 1000, f - e);
  }
  function local(x, y, k, fn, rot = 0) {
    g.save();
    g.translate(x, y);
    const u = Math.min(1.25, 1 / ratio);
    g.scale(k * u, k * u * ratio);
    g.rotate(rot);
    fn();
    g.restore();
  }
  function glow(x, y, r, color) {
    const a = g.createRadialGradient(x, y, 0, x, y, r);
    a.addColorStop(0, color + "d0");
    a.addColorStop(1, color + "00");
    box(a, x - r, y - r, r * 2, r * 2);
  }
  function bar(x, y, value, width = 110, color = fire) {
    box("#070c1cbc", x - width / 2 - 3, y - 3, width + 6, 12);
    box(color, x - width / 2, y, width * clamp(value, 0, 1), 6);
  }
  function gem(x, y, r, c) {
    shape(c, [x, y - r * 1.3, x + r, y, x, y + r * 1.3, x - r, y], 2);
    shape(milk, [x, y - r, x + r * 0.48, y, x, y + r * 0.26, x - r * 0.4, y]);
  }
  function ridge(y, h, col, seed = 1, k = 60) {
    const path = [0, y + 80];
    for (let x = 0; x < 1000 + k; x += k) path.push(x, y - h * grain(x + seed));
    shape(col, [...path, 1020, y + 80]);
  }
  function warning(x, y, r, frac, c = fire) {
    const f = clamp(frac, 0, 1);
    oval(c + "45", x, y, r, r * 0.27, 3, c);
    oval(c + "a0", x, y, r * f, r * 0.27 * f);
    line(milk, 2, x - r, y, x - 10, y);
    line(milk, 2, x + r, y, x + 10, y);
  }
  function burst(x, y, r, c) {
    const path = [];
    for (let j = 0; j < 16; j++) {
      const k = (j % 2 ? 0.27 : j % 4 ? 0.65 : 1) * r;
      path.push(x + k * sin((j * PI) / 8), y + k * cos((j * PI) / 8));
    }
    shape(c, path);
    oval(milk, x, y, r * 0.17);
  }
  return {
    unitX: Math.min(1.25, 1 / ratio),
    unitY: Math.min(1.25 * ratio, 1),
    g,
    box,
    shape,
    line,
    oval,
    local,
    glow,
    fade,
    bar,
    ridge,
    gem,
    warning,
    burst,
  };
}

export function pilot(b, s, i, accent, role) {
  const { g, shape, line, box, oval, local, glow, burst } = b;
  const wing = ["fly", "jet"].includes(role),
    cloth = ["ronin", "hunt"].includes(role);
  const scale = (s.y / 490) * 1.06;
  if (!wing) oval("#020a1d88", s.x, s.y + 57 * scale * b.unitY, 72 * scale * b.unitX, 10 * b.unitY);
  const dark = "#19263c",
    steel = "#56657c",
    silver = "#dae7ef",
    light = s.immune > 0 ? "#ff9271" : accent;
  local(
    s.x,
    s.y + (wing ? sin(s.t * 6) * 4 : 0),
    scale,
    () => {
      for (const a of [-1, 1]) {
        g.save();
        g.scale(a, 1);
        if (wing) {
          const flame = role === "fly" ? ice : sun;
          shape(dark, [10, -12, 96, -56, 70, -1, 35, 18], 4);
          shape(light, [20, -12, 90, -50, 65, -14, 42, -2]);
          shape(silver, [39, -14, 94, -58, 88, -45]);
          for (let j = 0; j < 3; j++) {
            shape(
              steel,
              [42 + j * 12, -5 - j * 5, 50 + j * 12, -6 - j * 5, 45 + j * 12, 16 - j * 5, 35 + j * 12, 20 - j * 5],
              2,
            );
            shape(flame, [
              40 + j * 12,
              17 - j * 5,
              45 + j * 12,
              15 - j * 5,
              37 + j * 12,
              34 + 8 * sin(s.t * 31 + j) - j * 5,
            ]);
          }
        }
        const run = wing ? 0 : sin(s.walk) * 11 * a,
          d = wing ? 28 : 13;
        line(ink, 19, 9, 15, d + run, 36, 18 + run, 53);
        line(steel, 12, 9, 15, d + run, 36, 18 + run, 53);
        shape(dark, [d + run - 8, 32, d + run + 9, 32, run + 30, 52, run + 12, 55], 2);
        line(light, 3, d + run - 5, 36, d + run + 7, 36);
        shape(
          ink,
          [8, 49, 26, 48, 32, 55, 32, 61, 10, 61].map((z, j) => (j % 2 ? z : z + run)),
        );
        shape(dark, [16, -25, 38, -16, 31, 12, 17, 9], 3);
        shape(light, [16, -27, 36, -28, 42, -12, 22, -9], 3);
        line(silver, 3, 23, -25, 34, -25, 37, -20);
        g.restore();
      }
      const reach = Math.atan2((s.aim[1] - s.y) * 1.5, s.aim[0] - s.x - 32);
      g.save();
      g.translate(34, -16);
      g.rotate(reach);
      const len = (role === "hunt" ? 31 : 45) - s.recoil * 9;
      box(ink, -9, -10, len + 8, 20);
      box(steel, 2, -6, len - 2, 11);
      box(accent, 8, -5, len - 12, 4);
      box(ink, len - 11, -12, 8, 24);
      if (s.recoil > 0.25) burst(len + 9, 0, 26 * s.recoil, sun);
      g.restore();
      shape(dark, [-21, -22, 21, -22, 17, 14, 9, 25, -9, 25, -17, 14], 3);
      shape(steel, [-19, -19, 20, -19, 8, 9, -8, 9]);
      for (let j = 0; j < 3; j++) line(light, 3, -10, 1 + j * 5, 0, 5 + j * 5, 10, 1 + j * 5);
      if (cloth) {
        shape(accent, [-14, -22, 12, -18, -3, 4, -25, 44, -61, 32 + 8 * sin(s.t * 10), -43, 33], 2);
        shape("#1f142e69", [-18, -18, -29, 33, -51, 36, -37, 28]);
      }
      shape(dark, [-17, -43, -10, -55, 10, -55, 17, -43, 14, -24, 0, -19, -14, -24], 3);
      shape(light, [-15, -45, -9, -54, 10, -54, 15, -45, 9, -36, -9, -36]);
      shape(silver, [-12, -44, -9, -52, 9, -52, 4, -49, -4, -49, -9, -41]);
      box(light, -8, -32, 16, 4);
      if (role === "ronin") {
        shape("#3e1e2d", [-39, -40, 0, -62, 39, -40, 0, -34], 3);
        line(sun, 2, -37, -40, 0, -36, 37, -40);
      } else if (role === "mag") {
        for (const x of [-23, 23]) {
          box(ink, x - 6, -42, 12, 46);
          box(ice, x - 3, -38, 6, 31);
        }
      } else if (role === "hunt") line(light, 3, -14, -35, -20, -62);
    },
    s.lean * 0.15,
  );
  for (const f of s.flashes) {
    line(f.c + "66", f.width * 2, ...f.from, ...f.to);
    line(f.c, f.width, ...f.from, ...f.to);
    line(milk, 1.6, ...f.from, ...f.to);
  }
  for (const p of s.chips) box(p.c, p.x, p.y, 3 + p.ttl * 10, 3 + p.ttl * 6);
  const [x, y] = s.aim;
  local(x, y, 1, () => {
    for (const c of [ink, milk]) {
      const d = c === ink ? 5 : 2;
      g.beginPath();
      g.arc(0, 0, 15 + s.recoil * 6, 0, 2 * PI);
      g.lineWidth = d;
      g.strokeStyle = c;
      g.stroke();
      for (const a of [-1, 1]) {
        line(c, d, a * 12, 0, a * 24, 0);
        line(c, d, 0, a * 12, 0, a * 24);
      }
    }
    oval(fire, 0, 0, 3, 3, 1, milk);
  });
}
