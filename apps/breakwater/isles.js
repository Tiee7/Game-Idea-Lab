import * as T from "../vendor/three.module.min.js";

// Geometry is baked in world space once. The shoreline follows the same
// irregular contour as the rock face, including the submerged outer shelf.
const V = T.Vector3;
const tau = Math.PI * 2;
const hull = 0x344956,
  iron = 0x1b2a34,
  trim = 0x99a9ac,
  chalk = 0xe7dfc7;
const rust = 0xa34b25,
  oxide = 0xd65426,
  amber = 0xffa42b,
  paint = 0xf5c147;
const light = 0xffe1a1,
  windowBlue = 0x163442,
  glass = 0x60959b;
const axis = new V(0, 1, 0);
const cube = new T.BoxGeometry();
const pipe = new T.CylinderGeometry(1, 1, 1, 14);
const spar = new T.CylinderGeometry(1, 1, 1, 6);
const cone = new T.ConeGeometry(1, 1, 7);
const chunk = new T.DodecahedronGeometry(1);
const slab = new T.IcosahedronGeometry(1);
const taper = new T.CylinderGeometry(0.69, 1, 1, 14);
const dish = new T.SphereGeometry(1, 12, 4, 0, tau, Math.PI * 0.62, Math.PI * 0.38);
// The receiving surface faces into the bowl.
const lining = dish.clone();
for (let i = 0; i < lining.index.count; i += 3) {
  const indices = lining.index.array;
  [indices[i], indices[i + 2]] = [indices[i + 2], indices[i]];
}

function seeded(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Fine grains, weathered patches and occasional pale streaks. World-projected
// UVs give concrete, roofing and rock chips the same physical texel density.
function weathering() {
  const rnd = seeded(691),
    pixels = new Uint8Array(128 * 128 * 4);
  const noise = Array.from({ length: 128 * 128 }, rnd);
  function value(x, y, s) {
    const u = Math.floor(x / s),
      v = Math.floor(y / s),
      m = 128 / s;
    const get = (i, j) => noise[(i % m) + (j % m) * 128];
    const lerp = T.MathUtils.lerp;
    return lerp(
      lerp(get(u, v), get(u + 1, v), x / s - u),
      lerp(get(u, v + 1), get(u + 1, v + 1), x / s - u),
      y / s - v,
    );
  }
  for (let y = 0; y < 128; y++) {
    const streak = rnd() < 0.04 ? 24 : 0;
    for (let x = 0; x < 128; x++) {
      const i = 128 * y + x;
      const v = Math.min(
        255,
        147 + 40 * noise[i] + 48 * value(x, y, 8) + 37 * value(x, y, 32) + streak - (rnd() < 0.04 ? 62 : 0),
      );
      pixels.set([v, v, v, 255], i * 4);
    }
  }
  const tex = new T.DataTexture(pixels, 128, 128);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = tex.needsUpdate = true;
  return tex;
}

export function isles(rocks) {
  const group = new T.Group();
  group.name = "Breakwater · refinery islands";
  const random = seeded(90241);
  const pick = (a) => a[Math.floor(random() * a.length)];
  const mat = new T.MeshPhongMaterial({
    map: weathering(),
    vertexColors: true,
    shininess: 7,
    specular: 0x121b20,
  });
  const surf = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });
  surf.forceSinglePass = true;
  const glow = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const bins = [mat, surf, glow].map((material) => ({ material, xyz: [], rgb: [], uv: [] }));
  const paints = new Map();
  let transform = new T.Matrix4();
  function color(c) {
    if (!paints.has(c)) paints.set(c, new T.Color(c));
    return paints.get(c);
  }
  function placement(x, y, z, w, h, d, rotation) {
    let q = rotation || new T.Quaternion();
    if (Array.isArray(q)) q = new T.Quaternion().setFromEuler(new T.Euler(...q));
    return new T.Matrix4().multiplyMatrices(
      transform,
      new T.Matrix4().compose(new V(x, y, z), q, new V(w, h, d)),
    );
  }
  function local(x, y, z, s, yaw, build) {
    const prev = transform;
    transform = placement(x, y, z, s, s, s, [0, yaw, 0]);
    build();
    transform = prev;
  }
  const normal = new V(),
    tangent = new V();
  function triangle(a, b, c, ink, bin = 0, alpha = null) {
    const pool = bins[bin],
      col = color(ink);
    normal.subVectors(b, a).cross(tangent.subVectors(c, a));
    const x = Math.abs(normal.x),
      y = Math.abs(normal.y),
      z = Math.abs(normal.z);
    const floor = y >= Math.max(x, z);
    let i = 0;
    for (const p of [a, b, c]) {
      pool.xyz.push(p.x, p.y, p.z);
      pool.rgb.push(col.r, col.g, col.b);
      if (bin === 1) pool.rgb.push(alpha[i++]);
      if (bin === 0) {
        pool.uv.push((!floor && x > z ? p.z : p.x) * 0.54, (floor ? p.z : p.y) * 0.54);
      }
    }
  }
  function part(g, c, x, y, z, w, h, d, rot, bin = 0) {
    const world = placement(x, y, z, w, h, d, rot);
    const pos = g.attributes.position;
    const verts = [];
    for (let i = 0; i < pos.count; i++) {
      verts.push(new V().fromBufferAttribute(pos, i).applyMatrix4(world));
    }
    const idx = g.index?.array;
    for (let i = 0; i < (idx ? idx.length : pos.count); i += 3) {
      if (idx) triangle(verts[idx[i]], verts[idx[i + 1]], verts[idx[i + 2]], c, bin);
      else triangle(verts[i], verts[i + 1], verts[i + 2], c, bin);
    }
  }
  const box = (c, ...args) => part(cube, c, ...args);
  const cyl = (c, x, y, z, r, h, bin) => part(pipe, c, x, y, z, r, h, r, null, bin);
  function rod(c, a, b, w, round = false) {
    const from = new V(...a),
      delta = new V(...b).sub(from);
    const mid = from.addScaledVector(delta, 0.5);
    const len = delta.length();
    part(
      round ? spar : cube,
      c,
      mid.x,
      mid.y,
      mid.z,
      w,
      len,
      w,
      new T.Quaternion().setFromUnitVectors(axis, delta.normalize()),
    );
  }

  function shore() {
    const n = 24;
    const bearings = Array.from({ length: n }, (_, i) => {
      const a = ((i + random() * 0.38) * tau) / n;
      const radius = 1.91 + random() * 0.29;
      return [Math.cos(a) * radius, Math.sin(a) * radius];
    });
    const ring = (s, y, jitter, dy = 0) =>
      bearings.map(([x, z]) => {
        const k = s + random() * jitter;
        return new V(x * k, y + random() * dy, z * k).applyMatrix4(transform);
      });
    const deep = ring(1.01, -0.22, 0.045);
    const wet = ring(0.99, 0.07, 0.03, 0.055);
    const ledge = ring(0.92, 0.21, 0.075, 0.19);
    const rim = ring(0.84, 0.49, 0.08, 0.17);
    const turf = ring(0.76, 0.61, 0.09, 0.05);
    const center = new V(0, 0.66, 0).applyMatrix4(transform);
    const strata = [
      [deep, wet, [0x172e38, 0x213c41]],
      [wet, ledge, [0x384747, 0x394c50, 0x384752]],
      [ledge, rim, [0x6f7068, 0x4d5a5a, 0x556366, 0x8e826e]],
      [rim, turf, [0x988f76, 0xb7a98b, 0x75834f, 0x8e8a63]],
    ];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      for (const [lo, hi, colors] of strata) {
        triangle(lo[i], hi[i], hi[j], pick(colors));
        triangle(lo[i], hi[j], lo[j], pick(colors));
      }
      triangle(center, turf[j], turf[i], pick([0x86904b, 0x727b47, 0x859350]));
    }
    function apron(a, b, tint, near, far, gaps) {
      for (let i = 0; i < n; i++) {
        if (random() < gaps) continue;
        const j = (i + 1) % n;
        triangle(a[i], b[i], b[j], tint, 1, [near, far, far]);
        triangle(a[i], b[j], a[j], tint, 1, [near, far, near]);
      }
    }
    apron(ring(0.95, 0.014, 0), ring(1.14, 0.014, 0.24), 0x43cec4, 0.72, 0, 0);
    apron(ring(0.96, 0.021, 0.03), ring(1.06, 0.021, 0.08), 0xd5f6eb, 0.95, 0.12, 0.04);
    apron(ring(1.105, 0.023, 0.04), ring(1.155, 0.023, 0.04), 0xb1ede4, 0.54, 0, 0.4);
    for (let i = 0; i < 18; i++) {
      const a = random() * tau,
        b = random() * 0.22 + 0.08;
      const r = 2.04 - b * 0.35;
      part(
        slab,
        pick([0x454f52, 0x5d605a, 0x9b907f]),
        Math.cos(a) * r,
        0.23,
        Math.sin(a) * r,
        b,
        b * 1.5,
        b * 1.7,
        [random(), -a, random() * 0.67],
      );
    }
  }

  function pine(x, z, s) {
    local(x, 0.52, z, s, random() * tau, () => {
      box(0x4c3c2c, 0, 0.26, 0, 0.09, 0.52, 0.09);
      const tier = (y, r, c) => part(cone, c, 0, y, 0, r, 0.56, r);
      tier(0.52, 0.32, 0x1f4338);
      tier(0.75, 0.26, 0x326147);
      tier(0.938, 0.17, 0x62834b);
    });
  }
  function hedge(x, z, s) {
    const c = pick([0x505e39, 0x426043, 0x76893d, 0x97a450]);
    part(slab, c, x, 0.62, z, s, s * 0.78, s * 0.82, [0.15, random() * tau, 0.41]);
  }
  function outcrop(x, z, s) {
    part(chunk, pick([0x988c71, 0xb7ad96, 0x767575]), x, 0.57, z, s, 0.69 * s, 0.81 * s, [
      0.1,
      random() * tau,
      0.3,
    ]);
  }
  function foliage(start, end, count) {
    for (let j = 0; j < count; j++) {
      const a = start + ((end - start) * (j + 0.4 * random())) / count;
      const r = 1.38 + random() * 0.35,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (j % 3 === 0) outcrop(x, z, 0.27 + random() * 0.36);
      else if (j % 2) hedge(x, z, 0.26 + random() * 0.26);
      else pine(x, z, 0.51 + random() * 0.48);
    }
  }

  function base(w, d) {
    box(hull, 0, -0.07, 0, w, 0.28, d);
    box(0x928e7c, 0, 0.075, 0, w + 0.1, 0.08, d + 0.1);
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) {
        box(iron, i * (w * 0.5 - 0.16), -0.21, j * (d * 0.5 - 0.13), 0.18, 0.7, 0.17);
      }
    }
    box(iron, 0, 0.015, d / 2 + 0.035, w, 0.13, 0.07);
    for (let x = -w / 2 + 0.12; x < w / 2 - 0.02; x += 0.29) {
      box(paint, x, 0.017, d / 2 + 0.075, 0.12, 0.125, 0.022, [0, 0, -0.4]);
    }
  }

  function stack(x, y, z, c) {
    box(c, x, y + 0.16, z, 0.98, 0.32, 0.4);
    for (let i = -3; i <= 3; i++) {
      box(c, x + i * 0.12, y + 0.32, z, 0.04, 0.028, 0.35);
      box(c, x + i * 0.12, y + 0.15, z + 0.198, 0.04, 0.25, 0.03);
    }
    for (const i of [-1, 1]) {
      box(iron, x + 0.47 * i, y + 0.16, z + 0.204, 0.026, 0.31, 0.022);
      box(trim, x + 0.49 * i, y + 0.16, z, 0.03, 0.3, 0.018);
    }
  }
  function hut(x, z, w, d) {
    box(0xcdc4a8, x, 0.48, z, w, 0.72, d);
    box(windowBlue, x, 0.59, z + d * 0.5, w * 0.9, 0.22, 0.036);
    for (const i of [-1, 1]) box(trim, x + w * i * 0.24, 0.59, z + d * 0.5, 0.035, 0.22, 0.05);
    box(iron, x, 0.82, z, w + 0.09, 0.095, d + 0.09);
    box(oxide, x, 0.9, z, w + 0.12, 0.08, d + 0.12);
    box(rust, x, 0.946, z, w + 0.06, 0.045, d * 0.13);
    cyl(hull, x - w * 0.32, 1.03, z - d * 0.31, 0.095, 0.18);
  }

  function crane() {
    base(2.75, 2.1);
    stack(-0.78, 0.12, -0.65, 0x267d8a);
    stack(-0.78, 0.12, -0.15, oxide);
    stack(-0.78, 0.44, -0.17, 0xdf7640);
    stack(0.68, 0.12, 0.69, 0x29667b);
    stack(-0.68, 0.12, 0.69, 0xb4462b);
    local(0.41, 0.12, -0.31, 1, 0.37, () => {
      for (const x of [-1, 1]) {
        for (const z of [-1, 1]) {
          rod(amber, [0.54 * x, 0, 0.52 * z], [0.31 * x, 1.18, 0.28 * z], 0.15);
          box(hull, x * 0.54, 0.1, z * 0.52, 0.28, 0.21, 0.29);
        }
      }
      cyl(iron, 0, 1.22, 0, 0.57, 0.18);
      box(amber, -0.14, 1.42, 0, 1.31, 0.25, 0.78);
      box(hull, -0.98, 1.58, 0, 0.69, 0.53, 0.66);
      box(amber, -0.98, 1.88, 0, 0.78, 0.1, 0.71);
      box(chalk, 0.31, 1.22, 0.46, 0.43, 0.58, 0.44);
      box(windowBlue, 0.31, 1.26, 0.46, 0.46, 0.29, 0.46);
      box(amber, 0.31, 1.56, 0.46, 0.53, 0.09, 0.51);
      for (const z of [-0.17, 0.17]) {
        rod(amber, [-0.36, 1.43, z], [0, 2.78, z], 0.095);
        rod(amber, [0.34, 1.43, z], [0, 2.78, z], 0.095);
        rod(iron, [-1.16, 1.93, z], [0, 2.78, z], 0.035);
        rod(iron, [0, 2.78, z], [2.05, 2.41, z], 0.033);
        rod(amber, [0.06, 1.45, z], [2.21, 2.16, z], 0.12);
        rod(amber, [0.06, 1.81, z], [2.21, 2.52, z], 0.11);
        for (let j = 0; j < 6; j++) {
          const x = 0.06 + j * 0.35,
            y = 1.45 + j * 0.118;
          rod(rust, [x, y + (j % 2) * 0.36, z], [x + 0.35, y + 0.118 + ((j + 1) % 2) * 0.36, z], 0.07);
        }
      }
      box(amber, 2.19, 2.36, 0, 0.18, 0.44, 0.46);
      rod(iron, [2.2, 2.36, 0], [2.2, 0.91, 0], 0.04);
      box(iron, 2.2, 0.91, 0, 0.19, 0.23, 0.23);
      box(paint, 2.2, 0.91, 0, 0.21, 0.09, 0.25);
    });
  }

  function lighthouse() {
    base(1.58, 1.5);
    hut(-0.76, 0.56, 0.79, 0.64);
    cyl(hull, 0, 0.25, 0, 0.73, 0.36);
    for (let i = 0; i < 3; i++) {
      const r = 0.58 - i * 0.084;
      part(taper, i === 1 ? oxide : chalk, 0, 0.65 + 0.51 * i, 0, r, 0.54, r);
      cyl(i === 1 ? rust : 0x928779, 0, 0.41 + i * 0.51, 0, r + 0.01, 0.056);
      box(iron, 0, 0.63 + i * 0.51, r * 0.82, 0.105, 0.21, 0.071);
    }
    cyl(iron, 0, 1.99, 0, 0.61, 0.13);
    cyl(oxide, 0, 2.095, 0, 0.62, 0.092);
    cyl(hull, 0, 2.25, 0, 0.35, 0.31);
    cyl(light, 0, 2.54, 0, 0.388, 0.47, 2);
    for (let j = 0; j < 8; j++) {
      const x = Math.cos((j * tau) / 8),
        z = Math.sin((j * tau) / 8);
      box(iron, x * 0.389, 2.54, z * 0.389, 0.036, 0.52, 0.036);
      box(iron, x * 0.567, 2.25, z * 0.567, 0.031, 0.26, 0.031);
    }
    part(cone, oxide, 0, 2.93, 0, 0.46, 0.33, 0.46);
    cyl(iron, 0, 3.23, 0, 0.027, 0.48);
    cyl(light, 0, 3.45, 0, 0.064, 0.075, 2);
  }

  function tank(x, z, r, h) {
    cyl(iron, x, 0.21, z, r + 0.05, 0.21);
    cyl(chalk, x, 0.22 + h * 0.5, z, r, h);
    cyl(oxide, x, 0.21 + h * 0.79, z, r + 0.013, h * 0.185);
    cyl(trim, x, 0.23 + h, z, r + 0.028, 0.079);
    cyl(chalk, x, 0.29 + h, z, r * 0.91, 0.073);
    cyl(hull, x, 0.34 + h, z, r * 0.22, 0.065);
    for (const sign of [-1, 1]) {
      box(hull, x + sign * 0.091, 0.36 + h * 0.5, z + r, 0.03, h + 0.26, 0.032);
    }
    for (let y = 0.31; y < 0.43 + h; y += 0.2) box(trim, x, y, z + r + 0.019, 0.22, 0.035, 0.04);
  }
  function depot() {
    base(2.74, 1.98);
    tank(-0.65, -0.25, 0.56, 1.45);
    tank(0.6, -0.18, 0.53, 1.13);
    for (const x of [-0.65, 0.6]) {
      rod(amber, [x + 0.32, 0.91, 0.04], [x + 0.32, 0.91, 0.76], 0.072, true);
      rod(amber, [x + 0.32, 0.91, 0.76], [x + 0.32, 0.34, 0.76], 0.072, true);
    }
    for (let i = 0; i < 2; i++) {
      const z = 0.72 + 0.18 * i;
      rod(i ? trim : amber, [-1.36, 0.33, z], [1.38, 0.33, z], 0.076, true);
      for (const x of [-1.13, 0.08, 1.16]) box(iron, x, 0.33, z, 0.082, 0.2, 0.2);
    }
  }
  function radar() {
    base(1.81, 1.21);
    box(hull, 0, 0.5, 0, 1.42, 0.74, 1.0);
    box(chalk, 0, 0.91, 0, 1.55, 0.125, 1.11);
    box(glass, 0, 0.63, 0.507, 1.21, 0.22, 0.023);
    cyl(iron, 0, 1.19, 0, 0.23, 0.52);
    const angle = 1.12;
    part(dish, hull, 0, 1.99, 0.31, 1.09, 0.75, 1.09, [angle, 0, 0]);
    part(lining, chalk, 0, 1.99, 0.31, 1.085, 0.734, 1.085, [angle, 0, 0]);
    for (const x of [-0.78, 0.78]) rod(iron, [x, 1.76, -0.06], [0, 2.14, 0.65], 0.043);
    box(amber, 0, 2.14, 0.65, 0.17, 0.19, 0.18);
    box(iron, 0.59, 1.73, 0, 0.051, 1.75, 0.051);
    cyl(light, 0.59, 2.64, 0, 0.075, 0.11, 2);
  }

  function island(x, z, r, kind, yaw) {
    local(x, 0, z, r / 2.18, yaw, () => {
      shore();
      if (kind === "headland") {
        foliage(0, tau, 20);
        for (let j = 0; j < 5; j++) {
          const a = j * 2.4;
          outcrop(0.85 * Math.cos(a), 0.75 * Math.sin(a), 0.7 + random() * 0.56);
          pine(0.8 * Math.cos(a + 0.6), 0.87 * Math.sin(a + 0.6), 0.95 + random() * 0.53);
        }
        return;
      }
      foliage(0.3, kind === 0 ? 4.75 : 5.9, kind === 0 ? 10 : 15);
      local(0, 0.65, 0, 1, 0, () => {
        if (kind === 0) crane();
        if (kind === 1) lighthouse();
        if (kind === 2) depot();
        if (kind === 3) radar();
        if (kind === 4) {
          base(1.98, 1.15);
          hut(0, 0, 1.87, 0.95);
          pine(0.85, -1.13, 1.12);
        }
      });
    });
  }

  rocks.forEach(({ x, z, r }, i) => island(x, z, r, i % 5, [-0.36, 0.28, -0.22, -0.86, 0.25][i % 5]));
  // Receding coastline. Keep gaps on all three berths' approach lines.
  island(-20.8, -15.53, 3.85, "headland", 0.26);
  island(-16.05, -15.12, 2.65, 2, 0.36);
  island(-21.11, 1.8, 2.24, "headland", 0.38);
  island(-20.79, 14.68, 3.21, 4, -0.54);
  island(-16.65, 15.83, 2.47, "headland", -0.1);
  island(20.9, -15.24, 3.77, 0, 0.66);
  island(21.52, -9.53, 2.57, "headland", 0.14);
  island(21.4, 9.78, 2.53, "headland", -0.64);
  island(20.1, 15.5, 3.64, 2, -0.51);
  island(15.4, 16.52, 2.12, "headland", 0.22);

  for (const { material, xyz, rgb, uv } of bins) {
    if (!xyz.length) continue;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(rgb, material === surf ? 4 : 3));
    if (uv.length) geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    if (material === mat) geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = material === mat;
    group.add(mesh);
  }
  return group;
}
