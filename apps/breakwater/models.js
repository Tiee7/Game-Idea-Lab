// Local +Z is the bow, Y=0 the waterline. Each rigid part shares one painted
// mesh, one optional unlit mesh and, for the cores, a soft pool of light.
import * as T from "../vendor/three.module.min.js";

const tau = 2 * Math.PI;
const black = 0x08121f,
  rubber = 0x192733,
  navy = 0x1a344a,
  steel = 0x516a78;
const nickel = 0x94a5a8,
  ivory = 0xfff6df,
  white = 0xebefe4,
  yellow = 0xffb217;
const glass = 0x135069,
  red = 0xe22225,
  wine = 0x851d29;
const lit = (color) => ({ color });
const ice = lit(0x4af8ff),
  hot = lit(0xff2724),
  lamp = lit(0xffefd2);

function texture(size, sample) {
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) pixels.set(sample(i % size, Math.floor(i / size)), i * 4);
  const t = new T.DataTexture(pixels, size, size);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// Fine salt pitting and short scrub marks on the paint. Deterministic so all
// instances share a finish without loading a texture or needing a DOM canvas.
let seed = 289;
const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
const paint = texture(128, (x, y) => {
  const p = rand();
  const scratch = (x + y * 3) % 91 === 11 && y % 47 < 10;
  const v = scratch ? 112 : p < 0.013 ? 76 : 217 + 38 * p;
  return [v, v, v, 255];
});
const bloom = texture(64, (x, y) => {
  const d = Math.hypot(x - 31.5, y - 31.5) / 31.5;
  return [255, 255, 255, 190 * Math.pow(Math.max(0, 1 - d), 2)];
});
const materials = [
  new T.MeshPhongMaterial({ vertexColors: true, map: paint, shininess: 32, specular: 0x323c44 }),
  new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  new T.MeshBasicMaterial({
    vertexColors: true,
    map: bloom,
    toneMapped: false,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  }),
];

const templates = new Map();
function part(name, draw) {
  if (templates.has(name)) return templates.get(name).clone();
  const root = new T.Group();
  root.name = name;
  const sets = materials.map(() => ({ pos: [], color: [], uv: [] }));
  const rgb = new T.Color(),
    a = new T.Vector3(),
    b = new T.Vector3(),
    n = new T.Vector3();

  function face(c, points, glow = false) {
    const set = sets[glow ? 2 : c.color ? 1 : 0];
    rgb.setHex(c.color || c);
    const [p, q, r] = points;
    a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    b.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]);
    n.crossVectors(a, b).normalize();
    const floor = Math.abs(n.y) > 0.62;
    const u = !floor && Math.abs(n.x) > 0.7 ? 2 : 0;
    const v = floor ? 2 : 1;
    const shade = c.color ? 1 : (n.y < -0.45 ? 0.6 : 1) * (0.93 + rand() * 0.09);
    for (let i = 2; i < points.length; i++) {
      for (const j of [0, i - 1, i]) {
        const xyz = points[j];
        set.pos.push(...xyz);
        set.color.push(rgb.r * shade, rgb.g * shade, rgb.b * shade);
        if (glow) set.uv.push(+(j >= 2), +(j === 1 || j === 2));
        else set.uv.push(xyz[u] * 1.8, xyz[v] * 1.8);
      }
    }
  }
  function skin(c, lower, upper) {
    for (let i = 0; i < lower.length; i++) {
      const j = (i + 1) % lower.length;
      face(c, [lower[i], lower[j], upper[j], upper[i]]);
    }
  }
  // XZ polygons wind clockwise. Lifting successive sections gives a sharp
  // chine or an inset bevel without a separate mesh for each strip of paint.
  function loft(outline, x, z, levels) {
    let prev;
    for (const [y, w, d, color, dx = 0, dz = 0] of levels) {
      const ring = outline.map(([px, pz]) => [x + px * w + dx, y, z + pz * d + dz]);
      if (prev) skin(color, prev, ring);
      else face(color, ring.slice().reverse());
      prev = ring;
    }
    face(levels.at(-1)[3], prev);
  }
  function plate(c, x, y, z, w, h, d, cut = 0, yaw = 0) {
    const l = -w / 2,
      t = -d / 2;
    const path = cut
      ? [
          [l, t + cut],
          [l, -t - cut],
          [l + cut, -t],
          [-l - cut, -t],
          [-l, -t - cut],
          [-l, t + cut],
          [-l - cut, t],
          [l + cut, t],
        ]
      : [
          [l, t],
          [l, -t],
          [-l, -t],
          [-l, t],
        ];
    const cs = Math.cos(yaw),
      sn = Math.sin(yaw);
    const ring = path.map(([u, v]) => [x + cs * u + sn * v, y - h / 2, z + cs * v - sn * u]);
    const top = ring.map(([u, v, w]) => [u, v + h, w]);
    skin(c, ring, top);
    face(c, top);
    face(c, ring.reverse());
  }
  function tube(c, start, end, r1, r2 = r1, segments = 8) {
    const axis = new T.Vector3().fromArray(end).sub(new T.Vector3().fromArray(start)).normalize();
    const u = new T.Vector3(1, 0, 0);
    if (Math.abs(axis.x) > 0.9) u.set(0, 0, 1);
    const v = new T.Vector3().crossVectors(axis, u).normalize();
    u.crossVectors(v, axis);
    const ring = (origin, radius) =>
      Array.from({ length: segments }, (_, i) => {
        const angle = (i * tau) / segments;
        return new T.Vector3()
          .fromArray(origin)
          .addScaledVector(u, Math.cos(angle) * radius)
          .addScaledVector(v, Math.sin(angle) * radius)
          .toArray();
      });
    const low = ring(start, r1),
      high = ring(end, r2);
    skin(c, low, high);
    face(c, high);
    face(c, low.reverse());
  }
  function disc(c, x, y, z, r, h, segments = 12) {
    tube(c, [x, y, z], [x, y + h, z], r, r, segments);
  }
  function rim(c, x, y, z, radius, width, height, from = 0, to = 24) {
    function p(i, r, dy) {
      const rad = (tau * i) / 24;
      return [x + Math.sin(rad) * r, y + dy, z + Math.cos(rad) * r];
    }
    const inside = radius - width;
    for (let i = from; i < to; i++) {
      const j = i + 1;
      face(c, [p(i, radius, 0), p(j, radius, 0), p(j, radius, height), p(i, radius, height)]);
      face(c, [p(i, inside, 0), p(i, inside, height), p(j, inside, height), p(j, inside, 0)]);
      face(c, [p(i, radius, height), p(j, radius, height), p(j, inside, height), p(i, inside, height)]);
    }
    if (to - from < 24) {
      face(c, [p(from, inside, 0), p(from, radius, 0), p(from, radius, height), p(from, inside, height)]);
      face(c, [p(to, radius, 0), p(to, inside, 0), p(to, inside, height), p(to, radius, height)]);
    }
  }
  function halo(c, x, y, z, w, d) {
    face(
      lit(c),
      [
        [x - w, y, z - d],
        [x - w, y, z + d],
        [x + w, y, z + d],
        [x + w, y, z - d],
      ],
      true,
    );
  }
  draw({ loft, plate, tube, disc, rim, halo });
  sets.forEach(({ pos, uv, color }, i) => {
    if (!pos.length) return;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(color, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    if (!i) geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, materials[i]);
    mesh.castShadow = mesh.receiveShadow = i === 0;
    root.add(mesh);
  });
  templates.set(name, root);
  return root.clone();
}

const pod = [
  [-0.8, -1],
  [-1, -0.74],
  [-1, 0.4],
  [-0.53, 0.87],
  [-0.24, 1],
  [0.24, 1],
  [0.53, 0.87],
  [1, 0.4],
  [1, -0.74],
  [0.8, -1],
];
const shell = [
  [-0.84, -1],
  [-1, -0.67],
  [-1, 0.52],
  [-0.65, 1],
  [0.65, 1],
  [1, 0.52],
  [1, -0.67],
  [0.84, -1],
];

export function vessel(index = 0) {
  const stripe = index ? 0x17cde4 : 0xff8410;
  const root = part(index ? "escort-02" : "escort-01", ({ loft, plate, tube, disc }) => {
    loft(pod, 0, -0.07, [
      [-0.09, 0.42, 1, black],
      [0.19, 0.595, 1.27, navy],
      [0.29, 0.56, 1.29, steel],
      [0.34, 0.55, 1.28, ivory],
      [0.36, 0.5, 1.23, rubber],
    ]);
    // Twin wave-piercing sponsons, offset inward at the bows.
    for (const s of [-1, 1]) {
      const x = 0.53 * s;
      const side = pod.map(([u, z]) => [u - s * 0.9 * Math.max(0, z - 0.26), z]);
      loft(side, x, 0.055, [
        [-0.18, 0.128, 1.32, black],
        [0.04, 0.242, 1.49, navy],
        [0.13, 0.249, 1.5, stripe],
        [0.205, 0.248, 1.51, black],
        [0.32, 0.215, 1.49, ivory],
        [0.349, 0.18, 1.465, white],
      ]);
      // Nose armor follows the swept deck edge.
      plate(stripe, 0.46 * s, 0.365, 0.84, 0.3, 0.036, 0.62, 0.048, -s * 0.19);
      plate(navy, 0.414 * s, 0.37, 1.065, 0.26, 0.043, 0.065, 0, -s * 0.19);
      plate(white, 0.44 * s, 0.386, 0.954, 0.25, 0.009, 0.049, 0, -s * 0.19);
      for (const worn of [-1, 1]) {
        // Bare-metal scuffs along the outer edges of the raised fairings.
        plate(nickel, s * (0.46 + 0.117 * worn), 0.386, 0.84, 0.017, 0.009, 0.23, 0, -s * 0.19);
        disc(steel, s * (0.491 + 0.105 * worn), 0.381, 0.635, 0.018, 0.009, 6);
      }
      plate(black, x, 0.366, -0.86, 0.3, 0.038, 0.82, 0.062);
      for (let i = 0; i < 5; i++) plate(steel, x, 0.4, -0.59 - i * 0.115, 0.237, 0.04, 0.058);
      plate(stripe, x, 0.4, -1.22, 0.29, 0.076, 0.18, 0.04);
      tube(steel, [x, 0.14, -1.32], [x, 0.14, -1.49], 0.17, 0.155);
      tube(black, [x, 0.14, -1.49], [x, 0.14, -1.535], 0.124);
      tube(ice, [x, 0.14, -1.536], [x, 0.14, -1.541], 0.084);
      plate(ice, x, 0.349, -1.35, 0.21, 0.03, 0.052);
      plate(navy, s * 0.69, 0.363, -0.01, 0.054, 0.07, 0.78);
      plate(s > 0 ? hot : lit(0x27ffad), s * 0.69, 0.411, 0.265, 0.055, 0.044, 0.156);
      for (const z of [-0.31, -0.02, 0.4]) plate(rubber, x, 0.367, z, 0.166, 0.038, 0.049, 0, 0.32 * s);
    }
    plate(navy, 0, 0.392, -1.06, 0.655, 0.073, 0.43, 0.058);
    for (const x of [-0.2, 0, 0.2]) plate(nickel, x, 0.45, -1.11, 0.11, 0.094, 0.2, 0.02);
    // Faceted wheelhouse, sloping smoked glass and a high visibility roof.
    loft(shell, 0, -0.345, [
      [0.34, 0.44, 0.592, black],
      [0.53, 0.412, 0.538, white],
      [0.588, 0.398, 0.52, navy],
      [0.787, 0.323, 0.351, glass, 0, -0.065],
      [0.829, 0.35, 0.374, black, 0, -0.068],
      [0.89, 0.29, 0.308, ivory, 0, -0.08],
    ]);
    for (const s of [-1, 1]) {
      tube(steel, [s * 0.25, 0.565, 0.15], [s * 0.197, 0.819, -0.055], 0.021, 0.022, 5);
      plate(ice, 0.328 * s, 0.563, 0.143, 0.11, 0.037, 0.047, 0, -s * 0.33);
      plate(white, 0.425 * s, 0.523, -0.334, 0.083, 0.208, 0.58, 0.022);
    }
    plate(stripe, 0, 0.897, -0.421, 0.456, 0.029, 0.57, 0.082);
    // Deck designation, read looking forward from the stern.
    const mark = (x, z, w, d) => plate(navy, -x, 0.916, -0.84 - z, w, 0.009, d);
    for (const x of [-0.154, -0.042]) mark(x, -0.42, 0.044, 0.23);
    for (const z of [-0.54, -0.3]) mark(-0.098, z, 0.15, 0.041);
    if (index) {
      for (const z of [-0.54, -0.42, -0.3]) mark(0.1, z, 0.15, 0.042);
      mark(0.157, -0.48, 0.045, 0.095);
      mark(0.046, -0.36, 0.045, 0.095);
    } else mark(0.111, -0.42, 0.06, 0.275);
    plate(steel, 0, 0.584, -0.816, 0.27, 0.399, 0.15);
    tube(black, [0, 0.747, -0.81], [0, 1.08, -0.84], 0.052, 0.036);
    plate(ivory, 0, 1.063, -0.84, 0.56, 0.076, 0.114, 0.023, 0.16);
    tube(navy, [-0.22, 0.44, -0.98], [-0.22, 1.219, -1.065], 0.018, 0.009, 5);
    disc(lamp, -0.22, 1.19, -1.065, 0.019, 0.045, 6);
    disc(black, 0, 0.35, 0.52, 0.396, 0.084);
    disc(nickel, 0, 0.433, 0.52, 0.34, 0.038);
  });

  const turret = part(index ? "battery-02" : "battery-01", ({ loft, plate, tube, disc }) => {
    // Traverse over the wheelhouse lifts this sleeve out of a fixed socket.
    disc(steel, 0, -0.42, 0, 0.168, 0.411);
    disc(rubber, 0, -0.241, 0, 0.186, 0.063);
    disc(nickel, 0, -0.154, 0, 0.196, 0.099);
    disc(stripe, 0, -0.056, 0, 0.213, 0.054);
    disc(navy, 0, -0.012, 0, 0.294, 0.079);
    loft(shell, 0, -0.048, [
      [0.034, 0.325, 0.29, rubber],
      [0.176, 0.316, 0.281, navy],
      [0.262, 0.241, 0.217, ivory],
    ]);
    plate(stripe, 0, 0.267, -0.04, 0.195, 0.02, 0.39, 0.026);
    plate(black, 0, 0.273, -0.155, 0.338, 0.077, 0.101, 0.025);
    plate(ice, 0, 0.295, -0.098, 0.24, 0.035, 0.021);
    for (const s of [-1, 1]) {
      const barrel = (c, z, tip, r, w = r) => tube(c, [s * 0.099, 0.161, z], [s * 0.099, 0.161, tip], r, w);
      barrel(steel, 0.132, 0.428, 0.092, 0.07);
      barrel(black, 0.425, 0.743, 0.056);
      barrel(nickel, 0.663, 0.734, 0.065);
      barrel(rubber, 0.733, 0.86, 0.084, 0.077);
      barrel(lamp, 0.86, 0.865, 0.049);
    }
  });
  turret.position.set(0, 0.46, 0.52);
  root.add(turret);
  root.userData.turret = turret;
  return root;
}

export function drone() {
  const body = part("gunship", ({ loft, plate, tube, disc, rim, halo }) => {
    // Carbon fan housings with red armored cowls and a lit inside lip.
    for (const s of [-1, 1]) {
      const x = 0.642 * s;
      plate(rubber, x / 2, -0.08, -0.048, 0.71, 0.14, 0.18, 0.038);
      rim(black, x, -0.145, -0.05, 0.423, 0.074, 0.192);
      rim(wine, x, 0.043, -0.05, 0.433, 0.084, 0.073);
      rim(hot, x, 0.11, -0.05, 0.371, 0.026, 0.016);
      for (const i of [1, 13]) rim(red, x, 0.115, -0.05, 0.435, 0.067, 0.041, i, i + 10);
      for (const i of [5, 17]) rim(nickel, x, 0.156, -0.05, 0.429, 0.054, 0.007, i, i + 1);
      disc(steel, x, -0.135, -0.05, 0.081, 0.163);
      // Swept stabilizers and tapered underwing cannons.
      tube(wine, [s * 0.115, 0.046, -0.3], [s * 0.394, 0.21, -0.71], 0.105, 0.046, 5);
      plate(hot, s * 0.354, 0.215, -0.649, 0.055, 0.024, 0.16, 0, -s * 0.62);
      tube(black, [s * 0.217, -0.092, 0.118], [s * 0.294, -0.123, 0.523], 0.083, 0.061);
      tube(hot, [s * 0.294, -0.123, 0.524], [s * 0.294, -0.123, 0.555], 0.042);
    }
    loft(pod, 0, 0, [
      [-0.237, 0.13, 0.455, black],
      [-0.11, 0.264, 0.638, rubber],
      [0.101, 0.29, 0.633, wine],
      [0.171, 0.248, 0.576, red],
      [0.269, 0.146, 0.372, rubber, 0, -0.1],
    ]);
    plate(steel, 0, 0.274, -0.21, 0.188, 0.027, 0.379, 0.037);
    for (const z of [-0.31, -0.2, -0.09]) plate(black, 0, 0.298, z, 0.165, 0.032, 0.047);
    plate(black, 0, 0.158, 0.355, 0.392, 0.146, 0.265, 0.087);
    disc(hot, 0, 0.211, 0.358, 0.13, 0.049);
    disc(lamp, 0, 0.26, 0.358, 0.055, 0.008);
    plate(hot, 0, 0.106, 0.511, 0.221, 0.071, 0.101, 0.038);
    halo(0xff2309, 0, 0.288, 0.36, 0.497, 0.423);
  });
  body.userData.rotors = [-1, 1].map((s) => {
    const fan = part("rotor", ({ plate, disc }) => {
      for (let j = 0; j < 3; j++) {
        const angle = (j * tau) / 3;
        const blade = (color, r, h, w, d) =>
          plate(color, Math.sin(angle) * r, h, Math.cos(angle) * r, w, 0.033, d, 0, angle + 0.22);
        blade(steel, 0.19, 0, 0.08, 0.258);
        blade(ivory, 0.29, 0.018, 0.076, 0.056);
      }
      disc(black, 0, -0.026, 0, 0.101, 0.088, 8);
      disc(red, 0, 0.062, 0, 0.077, 0.042, 8);
    });
    fan.position.set(0.642 * s, 0.021, -0.05);
    body.add(fan);
    return fan;
  });
  return body;
}

export function freight() {
  return part("twin-reactor", ({ loft, plate, disc, rim, halo }) => {
    // A pair of separate barges connected by two hydraulic couplings.
    for (const t of [-1, 1]) {
      plate(black, 0, 0.151, 0.567 * t, 0.86, 0.243, 0.249, 0.05);
      plate(nickel, 0, 0.269, 0.567 * t, 0.68, 0.066, 0.135);
      plate(rubber, 0, 0.32, 0.567 * t, 0.151, 0.085, 0.244, 0.025);
    }
    for (const s of [-1, 1]) {
      const x = 0.957 * s;
      plate(navy, x, 0.017, 0, 1.65, 0.316, 2.07, 0.205);
      plate(rubber, x, 0.174, 0, 1.71, 0.109, 2.02, 0.186);
      plate(steel, x, 0.231, 0, 1.604, 0.053, 1.959, 0.143);
      plate(black, x, 0.272, 0, 1.424, 0.103, 1.822, 0.103);
      for (const t of [-1, 1]) {
        // Air chambers and sacrificial runners.
        plate(black, x + t * 0.741, 0.165, 0, 0.186, 0.289, 1.72, 0.043);
        plate(nickel, x + t * 0.732, 0.32, 0, 0.152, 0.043, 1.478, 0.043);
        for (const z of [-0.587, 0, 0.587]) plate(navy, x + t * 0.744, 0.319, z, 0.197, 0.088, 0.171);
        plate(ice, x, 0.27, t * 0.941, 0.466, 0.06, 0.084);
      }
      loft(shell, x, 0, [
        [0.31, 0.626, 0.834, navy],
        [0.411, 0.656, 0.862, yellow],
        [0.657, 0.65, 0.854, 0xe6880f],
        [0.761, 0.581, 0.786, 0xffc41e],
      ]);
      for (const t of [-1, 1]) {
        plate(yellow, x + t * 0.566, 0.611, 0, 0.137, 0.319, 0.903, 0.035);
        // Black/yellow warning bands and steel latch plates on both ends.
        plate(0xffae0b, x, 0.768, 0.62 * t, 0.933, 0.022, 0.215, 0.04);
        for (let i = -2; i <= 2; i++)
          plate(black, x + 0.172 * i, 0.785, 0.62 * t, 0.084, 0.023, 0.218, 0, -0.44);
        for (const h of [-1, 1]) {
          const dx = x + t * 0.515;
          plate(navy, dx, 0.593, 0.595 * h, 0.174, 0.387, 0.241, 0.032);
          plate(nickel, dx, 0.801, 0.595 * h, 0.124, 0.037, 0.132, 0.025);
          disc(black, dx, 0.82, 0.595 * h, 0.034, 0.011, 6);
        }
      }
      // The central cyan lens has a raised gasket and four breaks in the rim.
      disc(black, x, 0.747, 0, 0.49, 0.059, 12);
      disc(steel, x, 0.805, 0, 0.424, 0.043, 12);
      disc(0x053949, x, 0.846, 0, 0.364, 0.027, 12);
      for (let i = 0; i < 24; i += 6) rim(ice, x, 0.85, 0, 0.398, 0.061, 0.044, i, i + 5);
      disc(lit(0x0ce2ff), x, 0.87, 0, 0.24, 0.041, 8);
      disc(lit(0xd5ffff), x, 0.91, 0, 0.143, 0.016, 8);
      halo(0x08f6ff, x, 0.958, 0, 0.712, 0.712);
    }
  });
}
