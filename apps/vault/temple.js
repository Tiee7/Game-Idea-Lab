import * as T from "../vendor/three.module.min.js";
import { batch, halo, texture } from "../three-shapes.js";
import { timing, recovery } from "./game.js";

const { sin, cos, PI } = Math,
  tau = PI * 2;
const stone = 0x404254,
  dark = 0x181b32,
  bronze = 0xb17136,
  gold = 0xf1b353,
  pearl = 0xffdd94,
  white = 0xfff6cf;
const tints = [0x40edfa, 0xff8653, 0xbb92ff];
const places = [
  [-4.62, -1.79, -9],
  [0, -2.17, -8.15],
  [4.62, -1.79, -9],
];
const crystal = new T.OctahedronGeometry(1),
  block = new T.DodecahedronGeometry(1),
  column = new T.CylinderGeometry(1, 1, 1, 10),
  spire = new T.ConeGeometry(1, 1, 7);
const ring = new T.TorusGeometry(1, 0.023, 5, 56),
  thick = new T.TorusGeometry(1, 0.09, 7, 32);
const basic = new T.MeshBasicMaterial();
const iron = new T.MeshPhongMaterial({ specular: 0x837979, shininess: 34, flatShading: true });
const ash = new T.MeshLambertMaterial();
const aura = halo();
function random(seed) {
  let v = seed;
  return () => (v = (Math.imul(v, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function kit(root) {
  const b = batch(root, basic);
  return {
    ...b,
    gem: (mat, c, x, y, z, w, h, d, r) => b.add(crystal, mat, c, [x, y, z], [w, h, d], r),
    shaft: (mat, c, x, y, z, w, h, shape = column) => b.add(shape, mat, c, [x, y, z], [w, h, w]),
    hoop: (c, x, y, z, d, rot) => b.add(ring, basic, c, [x, y, z], [d, d, d], rot),
  };
}
function glow(root, color, x, y, z, span, alpha = 0.7) {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: aura,
      color,
      transparent: true,
      opacity: alpha,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  sprite.position.set(x, y, z);
  sprite.scale.setScalar(span);
  root.add(sprite);
  return sprite;
}
function stars(index) {
  return texture(1280, 824, (c, w, h) => {
    const rng = random(7192);
    const palette = [
      ["#060d2c", "#155578", "#81b8cb", "#254b80"],
      ["#190e2b", "#982f2b", "#feb764", "#6b2144"],
      ["#0a0924", "#53438a", "#cca0d8", "#493468"],
    ][index];
    const g = c.createLinearGradient(0, 0, 0, h);
    for (const [j, t] of [0, 0.44, 0.69, 0.94].entries()) g.addColorStop(t, palette[j]);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    function cloud(x, y, r, col, a) {
      c.save();
      c.translate(x, y);
      c.scale(1, a);
      const f = c.createRadialGradient(0, 0, 1, 0, 0, r);
      f.addColorStop(0, col);
      f.addColorStop(1, col.slice(0, 7) + "00");
      c.fillStyle = f;
      c.fillRect(-r, -r, 2 * r, 2 * r);
      c.restore();
    }
    for (let i = 0; i < 510; i++) {
      const x = rng() * w,
        y = (0.17 + sin(x * 0.007) * 0.15 + 0.7 * rng()) * h;
      cloud(x, y, 25 + rng() * 147, rng() < 0.54 ? "#0a0f3241" : palette[2] + "42", 0.1 + rng() * 0.56);
    }
    for (let i = 0; i < 4100; i++) {
      const x = rng() * w,
        y = rng() * h,
        d = 0.5 + rng() * 1.6;
      c.fillStyle = i % 4 ? "#e0ffff99" : "#ffe594ce";
      c.fillRect(x, y, d, d);
      if (i % 109 === 0) {
        cloud(x, y, 22, "#c5cefd77", 1);
        c.fillRect(x - 5, y, 11, 1);
        c.fillRect(x, y - 6, 1, 14);
      }
    }
    cloud(w / 2, h * 0.325, 360, palette[2] + "89", 1);
    for (let i = 0; i < 65; i++) {
      const x = rng() * w,
        y = 480 + rng() * 310,
        b = 8 + rng() * 42;
      c.fillStyle = "#14264361";
      c.beginPath();
      c.moveTo(x - b, y);
      c.lineTo(x, y + 1.8 * b);
      c.lineTo(x + b, y);
      c.fill();
      c.beginPath();
      c.moveTo(x - 0.4 * b, y);
      c.lineTo(x, y - b * (rng() * 4 + 1));
      c.lineTo(x + 0.4 * b, y);
      c.fill();
      c.fillStyle = "#ffe7ac77";
      c.fillRect(x, y - 7, 2, 4);
    }
  });
}
function weather(c, w, h) {
  const rng = random(512);
  c.fillStyle = "#9d9d9d";
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 3200; i++) {
    const x = rng() * w,
      y = rng() * h;
    c.fillStyle = i % 2 ? "#30263435" : "#fffddd3d";
    c.fillRect(x, y, 1 + 4 * rng(), rng() * 13);
  }
  for (let i = 0; i < 15; i++) {
    c.beginPath();
    const x = rng() * w,
      y = rng() * h;
    c.moveTo(x, y);
    c.lineTo(x + rng() * 12, y + 16);
    c.lineTo(x - 6, y + 23);
    c.strokeStyle = "#1e1f2b9e";
    c.stroke();
  }
}
const masonry = new T.MeshPhongMaterial({
  map: texture(192, 192, weather),
  shininess: 9,
  specular: 0x404158,
});
function hall(scene, index) {
  const { add, box, rod, shaft, hoop, gem, finish } = kit(scene),
    r = random(333);
  const accent = tints[index];
  scene.background = stars(index);
  scene.fog = new T.FogExp2([0x214363, 0x8a413b, 0x3e3564][index], 0.021);
  for (let n = 0; n < 47; n++) {
    const x = (r() - 0.5) * 61,
      y = -6 + r() * 8,
      z = -40 + r() * 13,
      L = 5 + r() * 14;
    if (Math.abs(x) < 4.8) continue;
    shaft(ash, dark, x, y - L / 2, z, 0.51 + r() * 1.36, L);
    shaft(masonry, stone, x, y, z, 1.6, 0.6);
    shaft(ash, dark, x, y + 2, z, 1.23, 4, spire);
    for (let j = 0; j < 3; j++) box(basic, pearl, x, y - j - 1, z + 1.51, 0.11, 0.34, 0.14);
  }
  for (const side of [-1, 1]) {
    for (let layer = 0; layer < 4; layer++) {
      const x = side * (7.75 + layer * 0.93),
        z = -10.4 - layer * 4.2;
      shaft(masonry, stone, x, 0, z, 0.83, 24);
      for (let j = 0; j < 7; j++) {
        const y = -5 + 2 * j;
        shaft(iron, bronze, x, y, z, 0.96, 0.13);
        shaft(masonry, stone, x, y - 0.16, z, 0.99, 0.23);
      }
      for (const t of [-1, 1]) shaft(iron, bronze, x + 0.42 * t, 0, z + 0.69, 0.06, 15);
      for (const j of [-3, -1, 1]) {
        gem(iron, gold, x, j, z + 0.85, 0.22, 0.49, 0.123);
        gem(basic, accent, x, j, z + 0.94, 0.112, 0.28, 0.13);
      }
      // Vaulted ceiling, ribs and pointed keystones.
      for (let j = 0; j < 11; j++) {
        const a = j * 0.115,
          b = a + 0.115;
        const point = (t, d) => [x * cos(t), 2.5 + sin(t) * (5.46 + layer * 0.73), z + d];
        rod(masonry, stone, point(a, 0), point(b, 0), 0.85);
        rod(iron, gold, point(a, 0.46), point(b, 0.46), 0.08, true);
      }
      if (!layer) continue;
      for (let j = 0; j < 8; j++) {
        const t = ((j + 0.5) * PI) / 8;
        box(masonry, stone, x - side * 0.9, j * 0.95 - 0.55, z - 2, 0.235, 0.968, 3.65);
        box(
          basic,
          j % 3 === 0 ? tints[(index + 2) % 3] : accent,
          x - side * 0.98,
          j * 0.95 - 0.51,
          z - 2,
          0.23,
          0.91,
          2.58 * sin(t),
        );
        for (const hand of [-1, 1]) {
          const dx = x - side * 1.115,
            q = j * 0.95 - 0.51;
          rod(
            iron,
            bronze,
            [dx, q - 0.45, z - 2 - hand * 0.86],
            [dx, q + 0.46, z - 2 + hand * 0.86],
            0.074,
            true,
          );
          box(masonry, dark, dx, q, z - 2 + hand * 0.88, 0.138, 0.95, 0.102);
        }
        gem(basic, pearl, x - side * 1.228, j * 0.95 - 0.51, z - 2, 0.073, 0.183, 0.12);
        box(iron, bronze, x - side * 1.03, j * 0.95 - 0.51, z - 2, 0.255, 1.01, 0.095);
      }
    }
    // Hanging bronze links carry votive lamps along the outer galleries.
    for (let i = 0; i < 3; i++) {
      const x = side * (6.4 - i * 0.72),
        z = -9.95 - i * 0.56,
        y = [-0.39, 2.17, 3.47][i];
      for (let k = 0; k < 24; k++)
        add(
          thick,
          iron,
          bronze,
          [x, y + 0.32 + 0.221 * k, z],
          [0.101, 0.163, 0.106],
          [0, k % 2 ? 0.93 : 0, 0],
        );
      shaft(iron, gold, x, y + 0.19, z, 0.225, 0.126);
      gem(basic, pearl, x, y - 0.137, z, 0.224, 0.472, 0.223);
      shaft(iron, bronze, x, y - 0.5, z, 0.17, 0.141);
      glow(scene, 0xff8b22, x, y - 0.15, z + 0.14, 2.84, 0.7);
    }
  }
  // Ancient aerial dial frames the warden.
  for (const radius of [4.65, 5.13, 6.42, 6.53, 7.05])
    hoop(radius > 6 ? bronze : pearl, 0, 3, -19.45, radius);
  for (let i = 0; i < 60; i++) {
    const a = (i * tau) / 60,
      rad = 5.72;
    box(
      basic,
      i % 5 ? gold : white,
      sin(a) * rad,
      3 + cos(a) * rad,
      -19,
      0.057,
      i % 5 ? 0.35 : 1.23,
      0.06,
      [0, 0, -a],
    );
  }
  for (let j = 0; j < 150; j++) {
    const x = (r() - 0.5) * 30,
      y = r() * 10 - 6,
      z = -11 - r() * 8;
    if (Math.abs(x) < 3) continue;
    const d = 0.026 + r() * 0.125;
    gem(iron, r() < 0.62 ? stone : bronze, x, y, z, d, d * 1.76, d, [0.25, r(), r()]);
  }
  for (let i = 0; i < 3; i++) {
    const [x, y, z] = places[i],
      color = tints[i];
    shaft(masonry, stone, x, y - 0.26, z, 1.325, 0.364);
    shaft(iron, bronze, x, y - 0.09, z, 1.36, 0.106);
    shaft(masonry, stone, x, y, z, 1.27, 0.144);
    for (let k = 0; k < 12; k++) {
      const a = (k * tau) / 12,
        u = x + sin(a) * 0.94,
        v = z + cos(a) * 0.94,
        h = 0.64 + r() * 1.73;
      gem(masonry, dark, u, y - h * 0.45, v, 0.361, h * 0.62, 0.356, [r() * 0.27, a, 0.07]);
      if (k % 3 === 0) gem(basic, color, u, y - 0.579, v, 0.042, 0.57, 0.04);
      if (k % 3) shaft(iron, bronze, u, y + 0.056, v, 0.081, 0.097);
    }
    hoop(color, x, y + 0.12, z, 1.205, [PI / 2, 0, 0]);
    for (let j = 0; j < 3; j++)
      shaft(
        j % 2 ? iron : masonry,
        j % 2 ? gold : stone,
        x,
        y + 0.092 + j * 0.095,
        z,
        0.806 - j * 0.129,
        0.104,
      );
    gem(basic, color, x, y + 0.601, z, 0.154, 0.26, 0.15);
    glow(scene, color, x, y + 0.5, z, 1.75);
    for (const hand of [-1, 1]) {
      const xx = x + 0.824 * hand;
      shaft(masonry, stone, xx, y + 0.431, z - 0.298, 0.14, 0.856);
      shaft(iron, gold, xx, y + 0.882, z - 0.298, 0.16, 0.062);
      shaft(iron, bronze, xx, y + 1.135, z - 0.298, 0.121, 0.486, spire);
    }
  }
  finish();
}

// Floating antagonist. Each set of tapered quills rotates as a group.
function warden(scene, index) {
  const actor = new T.Group();
  scene.add(actor);
  actor.position.set(0, 1.97, -12.6);
  const { add, rod, gem, hoop, finish } = kit(actor);
  const accent = tints[index];
  add(block, iron, dark, [0, 0.014, -0.21], [1.13, 1.472, 0.78]);
  gem(iron, bronze, 0, 0.167, 0.324, 0.994, 1.615, 0.44);
  gem(iron, dark, 0, -0.203, 0.54, 0.737, 1.255, 0.351);
  for (const side of [-1, 1]) {
    const angle = side * 0.33;
    gem(iron, 0xffdb91, 0.71 * side, 0.27, 0.534, 0.274, 0.995, 0.218, [0, 0, -angle]);
    gem(basic, white, 0.36 * side, 0.094, 0.838, 0.304, 0.093, 0.07, [0, 0, angle]);
    gem(iron, gold, 0.412 * side, 0.402, 0.797, 0.224, 0.721, 0.119, [0, 0, -side * 0.87]);
    rod(iron, gold, [0.127 * side, -1.15, 0.75], [0.622 * side, -0.41, 0.81], 0.068, true);
    rod(iron, pearl, [0.59 * side, -0.4, 0.81], [0.591 * side, 0.14, 0.78], 0.095, true);
    for (let i = 0; i < 3; i++) {
      const d = 0.2 * i + 0.5,
        u = side * d;
      gem(iron, i % 2 ? bronze : gold, u, 0.88 + 0.16 * i, 0.02, 0.214, 1.26 + i * 0.18, 0.17, [
        0,
        0,
        -side * (0.25 + i * 0.15),
      ]);
    }
    gem(iron, bronze, 1.29 * side, -0.45, 0, 0.364, 0.908, 0.25, [0, 0, -angle]);
    gem(basic, accent, 1.29 * side, -0.45, 0.24, 0.083, 0.52, 0.145, [0, 0, -angle]);
  }
  gem(iron, pearl, 0, -0.182, 0.887, 0.156, 1.14, 0.104);
  gem(basic, accent, 0, 0.865, 0.956, 0.152, 0.369, 0.13);
  gem(basic, accent, 0, -1.65, 0.32, 0.126, 0.379, 0.115);
  const wings = [];
  for (const side of [-1, 1]) {
    const wing = new T.Group();
    actor.add(wing);
    wings.push(wing);
    wing.position.set(side * 1.174, 0, -0.356);
    const parts = kit(wing);
    for (let j = 0; j < 7; j++) {
      const x = side * (1.731 + j * 0.102),
        y = 0.62 - j * 0.248;
      const a = side * (0.56 - j * 0.094);
      const size = 1.64 - j * 0.131;
      parts.gem(iron, j % 2 ? gold : bronze, x, y, -0.1 * j, size, 0.293, 0.198, [0, 0, a]);
      parts.gem(iron, dark, x, y + 0.01, -0.1 * j + 0.091, size * 0.899, 0.236, 0.15, [0, 0, a]);
      parts.gem(basic, j % 2 ? accent : pearl, x, y + 0.027, -0.1 * j + 0.223, size * 0.614, 0.027, 0.031, [
        0,
        0,
        a,
      ]);
    }
    parts.finish();
  }
  glow(actor, accent, 0, 0.85, 1.127, 1.45);
  hoop(gold, 0, 0.012, -0.43, 1.795);
  finish();
  return (t, recoil) => {
    actor.position.y = 1.97 + 0.15 * sin(t * PI) + 0.36 * recoil;
    actor.rotation.x = 0.107 * t - 0.332 * recoil;
    actor.rotation.y = 0.12 * sin(t * tau);
    wings[0].rotation.z = -0.22 * t + 0.16 * recoil;
    wings[1].rotation.z = 0.22 * t - 0.16 * recoil;
  };
}

function hands(scene) {
  const arm = new T.Group(),
    ward = new T.Group();
  scene.add(arm, ward);
  const { add, gem, rod, finish } = kit(arm);
  // Articulated metal plates over a dark palm. Fingers splay towards the spell.
  add(block, iron, dark, [0, 0, 0], [0.232, 0.262, 0.118]);
  add(block, iron, bronze, [-0.027, -0.012, 0.06], [0.19, 0.222, 0.111]);
  gem(iron, gold, -0.042, 0, 0.145, 0.112, 0.172, 0.05);
  gem(basic, tints[0], -0.042, 0, 0.189, 0.042, 0.084, 0.022);
  for (let j = 0; j < 5; j++) {
    const start = [(j - 2) * 0.076, j === 4 ? 0.01 : 0.152, 0.001];
    const length = [0.089, 0.121, 0.139, 0.12, 0.101][j];
    const dir = [-0.028, 0.013, 0.048, 0.069, 0.094][j];
    let prev = start;
    for (let k = 0; k < 3; k++) {
      const p = [
        prev[0] + dir * (1 - k * 0.145),
        prev[1] + length * (j === 4 ? 0.64 : 1),
        prev[2] - 0.056 * k,
      ];
      rod(iron, dark, prev, p, 0.067, true);
      const band = prev.map((v, i) => v * 0.18 + p[i] * 0.82);
      rod(iron, k === 2 ? gold : bronze, prev, band, 0.079, true);
      add(block, iron, pearl, [prev[0], prev[1], prev[2] + 0.026], [0.037, 0.022, 0.025]);
      add(
        block,
        basic,
        j % 2 ? pearl : tints[0],
        [prev[0], prev[1], prev[2] + 0.049],
        [0.011, 0.013, 0.005],
      );
      prev = p;
    }
  }
  rod(iron, stone, [-0.26, -0.604, 0.28], [0, -0.138, 0], 0.406, true);
  for (let i = 0; i < 4; i++) {
    const p = (u) => [-0.062 * u, -0.158 - 0.12 * u, 0.074 * u];
    rod(iron, i % 2 ? bronze : gold, p(i), p(i + 0.298), 0.481, true);
  }
  finish();
  const m = kit(ward);
  m.add(column, iron, dark, [0, 0, 0], [0.665, 0.09, 0.665], [PI / 2, 0, 0]);
  for (const d of [0.231, 0.506, 0.537, 0.665])
    m.add(thick, iron, d > 0.6 ? gold : bronze, [0, 0, 0.065], [d, d, d], [0, 0, 0]);
  for (let j = 0; j < 12; j++) {
    const a = (tau * j) / 12;
    m.gem(iron, j % 2 ? bronze : gold, 0.352 * sin(a), 0.352 * cos(a), 0.086, 0.094, 0.154, 0.066, [
      0,
      0,
      -a,
    ]);
    m.gem(basic, j % 2 ? pearl : tints[0], 0.574 * sin(a), 0.574 * cos(a), 0.12, 0.021, 0.042, 0.042, [
      0,
      0,
      -a,
    ]);
  }
  m.gem(iron, gold, 0, 0, 0.144, 0.23, 0.276, 0.096);
  m.gem(basic, tints[0], 0, 0, 0.22, 0.093, 0.176, 0.045);
  for (let j = 0; j < 48; j++) {
    const a = (tau * j) / 48;
    m.box(
      basic,
      j % 4 ? gold : pearl,
      0.643 * sin(a),
      0.643 * cos(a),
      0.127,
      0.007,
      j % 4 ? 0.026 : 0.061,
      0.01,
      [0, 0, -a],
    );
  }
  m.finish();
  return (t, guard) => {
    arm.position.set(-1.53 + 0.08 * t, -1.07 + 0.122 * t, -2.028);
    arm.rotation.set(-0.16 - 0.16 * t, -0.39, -0.36);
    ward.position.set(1.587 - 1.12 * guard, -1.036 + 0.741 * guard, -1.885 - 0.08 * guard);
    ward.rotation.set(0.066, -0.608 + 0.356 * guard, 0.24 + guard * 0.8);
  };
}
function lights(scene, staticScene = false) {
  const key = new T.DirectionalLight(0xffdeb4, 2.74);
  key.position.set(-4, 6, 2);
  if (staticScene) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { top: 11, bottom: -10, left: -12, right: 12, near: 0.5, far: 42 });
    key.shadow.bias = -0.001;
    key.shadow.normalBias = 0.014;
    key.target.position.set(0, -1, -12);
    scene.add(key.target);
  }
  const fill = new T.DirectionalLight(0x97d9ff, 1.92);
  fill.position.set(1.9, 1, -4);
  scene.add(key, fill, new T.HemisphereLight(0xa3cbff, 0xd8a19f, 1.28));
}
function software(canvas) {
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  const sky = stars(0);
  return (s) => {
    c.drawImage(sky.image, 0, 0, w, h);
    for (const [x, y, z] of places) {
      const u = w / 2 - (x * h * 0.866) / z,
        v = h / 2 + (y * h * 0.866) / z;
      c.beginPath();
      c.moveTo(u - 75, v);
      c.lineTo(u + 75, v);
      c.lineTo(u, v + 92);
      c.fillStyle = "#222a44";
      c.fill();
      c.beginPath();
      c.ellipse(u, v, 75, 23, 0, 0, tau);
      c.fillStyle = "#4f6888";
      c.fill();
    }
    c.fillStyle = "#111b36";
    c.strokeStyle = "#ffe191";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(w * 0.4, h * 0.207);
    c.lineTo(w * 0.6, h * 0.207);
    c.lineTo(w * 0.5, h * 0.48);
    c.closePath();
    c.fill();
    c.stroke();
    for (const side of [-1, 1]) {
      c.fillStyle = "#f4cd6e";
      c.beginPath();
      c.ellipse(w * (0.5 + 0.05 * side), h * 0.286, 19, 5, side * 0.3, 0, tau);
      c.fill();
    }
  };
}
export function view(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!gl) {
    canvas.dataset.renderer = "canvas";
    return software(canvas);
  }
  canvas.dataset.renderer = "three";
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: false });
  const cam = new T.PerspectiveCamera(60, 1.55, 0.06, 90);
  let scene, target, enemy, stance, chapter;
  // The cached architectural texture was stored on the lost GPU context.
  canvas.addEventListener("webglcontextrestored", () => {
    chapter = undefined;
  });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  function setup(index) {
    if (scene) {
      target.dispose();
      scene.traverse((q) => {
        if (q.isInstancedMesh) q.dispose();
        if (q.isSprite) q.material.dispose();
      });
    }
    chapter = index;
    const width = Math.round(
      Math.max(500, Math.min(1350, canvas.clientWidth * Math.min(devicePixelRatio, 1.5))),
    );
    renderer.setSize(width, Math.round(width / 1.55), false);
    // The first-person camera stays fixed. Cache its expensive architectural
    // layer, while still rendering the articulated enemy and weapons in 3D.
    target = new T.WebGLRenderTarget(canvas.width, canvas.height, { samples: 2 });
    const world = new T.Scene();
    hall(world, index);
    lights(world, true);
    renderer.shadowMap.enabled = true;
    renderer.setRenderTarget(target);
    renderer.render(world, cam);
    renderer.setRenderTarget(null);
    renderer.shadowMap.enabled = false;
    world.background.dispose();
    world.traverse((q) => {
      if (q.isLight) q.dispose();
      if (q.isInstancedMesh) q.dispose();
      if (q.isSprite) q.material.dispose();
    });
    scene = new T.Scene();
    scene.background = target.texture;
    lights(scene);
    enemy = warden(scene, index);
    stance = hands(scene);
  }
  return (s) => {
    if (gl.isContextLost()) return;
    if (Math.floor(s.index / 2) !== chapter) setup(Math.floor(s.index / 2));
    const t = s.phase === "attack" ? s.elapsed / timing(s).duration : 0;
    const recoil = s.phase === "return" ? sin((PI * s.elapsed) / recovery) : 0;
    const guard = s.verdict === "parry" ? recoil : 0;
    enemy(reduce.matches ? 0 : t, reduce.matches ? 0 : guard);
    stance(reduce.matches ? 0 : t, reduce.matches ? 0 : guard);
    renderer.render(scene, cam);
  };
}
