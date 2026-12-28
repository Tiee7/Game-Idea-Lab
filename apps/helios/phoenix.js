import * as THREE from "../vendor/three.module.min.js";
import { batch } from "../three-shapes.js";

const black = 0x100e23,
  blue = 0x272041,
  purple = 0x493266,
  rose = 0xa03662;
const pale = 0xffe4a4,
  gold = 0xe5a152,
  bronze = 0x975942,
  flame = 0xff7734;
const V = THREE.Vector3;
const oval = new THREE.SphereGeometry(1, 16, 9);
const gem = new THREE.OctahedronGeometry(1);
const hoop = new THREE.TorusGeometry(1, 0.05, 6, 48);
const armor = new THREE.MeshStandardMaterial({ metalness: 0.27, roughness: 0.47 });
const bright = new THREE.MeshBasicMaterial();
const hard = new THREE.MeshStandardMaterial({
  metalness: 0.12,
  roughness: 0.42,
  side: THREE.DoubleSide,
  vertexColors: true,
});

function facets(parent) {
  const pool = batch(parent, bright);
  const coord = [],
    colors = [];
  const palette = new Map();
  function face(c, a, b, d) {
    if (!palette.has(c)) palette.set(c, new THREE.Color(c).toArray());
    coord.push(...a, ...b, ...d);
    const col = palette.get(c);
    colors.push(...col, ...col, ...col);
  }
  function plate(c, a, b, d, e) {
    face(c, a, b, d);
    face(c, b, d, e);
  }
  function stone(c, pos, size, rot = [0, 0, 0], light = false) {
    pool.add(gem, light ? bright : armor, c, pos, size, rot);
  }
  function ellipsoid(c, pos, size, rot = [0, 0, 0], light = false) {
    pool.add(oval, light ? bright : armor, c, pos, size, rot);
  }
  function vein(c, a, b, r, lit = false) {
    pool.rod(lit ? bright : armor, c, a, b, r, true);
  }
  // A faceted, curved taper follows the trajectory of the talon or horn.
  function horn(points, radii, tones, sides = 8) {
    let previous;
    for (let i = 0; i < points.length; i++) {
      const from = new V(...points[Math.max(0, i - 1)]),
        to = new V(...points[Math.min(points.length - 1, i + 1)]);
      const tangent = to.sub(from).normalize(),
        side = tangent
          .clone()
          .cross(new V(0, 0, 1))
          .normalize();
      const up = tangent.clone().cross(side);
      const row = [];
      for (let j = 0; j < sides; j++) {
        const t = (j * Math.PI * 2) / sides;
        row.push(
          new V(...points[i])
            .addScaledVector(side, radii[i] * Math.cos(t))
            .addScaledVector(up, radii[i] * Math.sin(t))
            .toArray(),
        );
      }
      if (previous)
        for (let j = 0; j < sides; j++) {
          const n = (j + 1) % sides;
          plate(tones[i - 1], previous[j], previous[n], row[j], row[n]);
        }
      previous = row;
    }
  }
  function finish() {
    pool.finish();
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(coord, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    parent.add(new THREE.Mesh(g, hard));
  }
  return { face, plate, stone, ellipsoid, vein, horn, finish, pool };
}

function pinion(side) {
  const wing = new THREE.Group();
  const { face, plate, vein, horn, stone, ellipsoid, finish } = facets(wing);
  const p = (x, y, z) => [x * side, y, z];
  function feather(start, end, width, tint, metal, lit) {
    const [x, y, z] = start,
      [u, v, w] = end;
    const m = new V(u - x, v - y, 0).normalize();
    const at = (s, d, e) =>
      p(
        x + (u - x) * s - m.y * d * width,
        y + (v - y) * s + m.x * d * width + Math.sin(s * Math.PI) * width * 0.42,
        z + (w - z) * s + e,
      );
    const base = at(0, 0, 0),
      a = at(0.29, 1, 0.03),
      b = at(0.32, -0.85, 0);
    const mid = at(0.47, 0.08, 0.14),
      l = at(0.78, 0.52, 0.06),
      r = at(0.68, -0.69, 0.04),
      tip = at(1, 0, 0);
    face(tint, base, a, mid);
    face(blue, base, b, mid);
    face(tint, a, l, mid);
    face(black, b, r, mid);
    face(tint, l, mid, tip);
    face(blue, r, mid, tip);
    face(metal, l, tip, at(0.755, 0.31, 0.081));
    face(metal, r, tip, at(0.68, -0.53, 0.065));
    vein(metal, a, l, 0.023);
    vein(metal, l, tip, 0.019);
    vein(metal, base, mid, 0.025);
    if (lit) vein(flame, mid, at(0.875, 0.09, 0.076), 0.027, true);
  }
  // The primary feathers fan behind the two courses of shorter coverts.
  for (let i = 0; i < 10; i++) {
    const q = i / 9;
    const root = [0.16 + 0.97 * (1 - q), 0.45 - 0.55 * q, -0.31];
    const tip = [3.28 - 2.54 * q ** 1.77, 1.87 - 3.73 * q, -0.9 + 0.29 * Math.sin(q * 6)];
    feather(root, tip, 0.294 - i * 0.007, i % 2 ? purple : rose, i % 3 ? gold : bronze, i % 2 === 0);
  }
  for (let i = 0; i < 8; i++) {
    const q = i / 7;
    feather(
      [0.19 + 0.61 * (1 - q), 0.45 - 0.28 * q, -0.14],
      [2.92 - 2.21 * q ** 1.7, 1.74 - 3.12 * q, -0.39],
      0.251,
      i % 2 ? blue : purple,
      bronze,
      i % 2 === 0,
    );
  }
  for (let i = 0; i < 7; i++) {
    const q = i / 6;
    feather(
      [0.08, 0.22 - 0.18 * q, 0.04],
      [2.18 - 1.57 * q ** 1.65, 1.535 - 2.57 * q, -0.18],
      0.216,
      i % 2 ? purple : blue,
      gold,
      i === 2,
    );
  }
  horn(
    [
      p(0.12, -0.09, 0.054),
      p(0.48, 0.52, 0.027),
      p(1.08, 0.99, -0.021),
      p(1.69, 1.19, -0.054),
      p(2.63, 2.07, -0.35),
    ],
    [0.317, 0.317, 0.212, 0.14, 0.005],
    [blue, gold, bronze, gold],
  );
  horn(
    [
      p(0.08, 0.14, 0.194),
      p(0.49, 0.81, 0.13),
      p(0.87, 1.09, 0.014),
      p(1.44, 1.59, -0.015),
      p(1.65, 2.02, -0.06),
    ],
    [0.21, 0.238, 0.126, 0.096, 0.002],
    [gold, blue, gold, pale],
  );
  for (let i = 0; i < 5; i++) {
    stone(
      i % 2 ? bronze : gold,
      p(0.246 + i * 0.21, 0.16 + i * 0.18, 0.247),
      [0.149, 0.386, 0.133],
      [0.14, -0.12 * side, 0.58 * side],
    );
    stone(
      i % 2 ? rose : flame,
      p(0.246 + i * 0.21, 0.16 + i * 0.18, 0.381),
      [0.037, 0.126, 0.034],
      [0.14, -0.12 * side, 0.58 * side],
      true,
    );
  }
  ellipsoid(blue, p(0.204, 0.02, 0.18), [0.297, 0.4, 0.199], [0, 0, 0.161 * side]);
  finish();
  return wing;
}

function mask() {
  const head = new THREE.Group();
  const { horn, face, vein, ellipsoid, stone, finish } = facets(head);
  ellipsoid(black, [0, 0, 0], [0.785, 0.727, 0.57]);
  ellipsoid(blue, [0, -0.083, 0.159], [0.72, 0.662, 0.52]);
  for (const side of [-1, 1]) {
    const p = (x, y, z) => [x * side, y, z];
    // The forked sun crown is independent of the rising wing silhouette.
    horn(
      [
        p(0.49, 0.11, 0),
        p(0.778, 0.48, 0.017),
        p(0.976, 0.916, -0.06),
        p(0.997, 1.368, -0.19),
        p(0.832, 1.766, -0.26),
      ],
      [0.304, 0.201, 0.139, 0.071, 0.001],
      [bronze, blue, gold, pale],
    );
    horn(
      [p(0.67, 0.527, 0.061), p(1.053, 0.7, 0.13), p(1.28, 0.97, 0.06), p(1.37, 1.282, -0.072)],
      [0.16, 0.118, 0.087, 0.001],
      [gold, bronze, gold],
    );
    horn(
      [p(0.234, 0.31, 0.04), p(0.446, 0.714, 0.01), p(0.546, 1.26, -0.061)],
      [0.217, 0.144, 0.001],
      [gold, bronze],
    );
    // Recessed eyes, beaded brows and layered cheek armor.
    ellipsoid(black, p(0.357, 0.02, 0.504), [0.335, 0.21, 0.13], [0, -side * 0.31, 0.41 * side]);
    ellipsoid(
      flame,
      p(0.347, 0.052, 0.584),
      [0.229, 0.099, 0.056],
      [0, 0.178 * side, 0.453 * side],
      true,
    );
    ellipsoid(pale, p(0.314, 0.032, 0.641), [0.085, 0.072, 0.031], [], true);
    stone(black, p(0.309, 0.038, 0.675), [0.025, 0.097, 0.018]);
    const a = p(0.062, 0.087, 0.702),
      b = p(0.29, 0.356, 0.65),
      e = p(0.668, 0.416, 0.435),
      f = p(0.899, 0.676, 0.28);
    face(gold, a, b, e);
    face(pale, a, e, p(0.346, 0.18, 0.66));
    face(bronze, b, e, f);
    face(gold, p(0.37, 0.284, 0.59), p(0.815, 0.367, 0.41), f);
    vein(pale, a, e, 0.039);
    for (let i = 0; i < 4; i++) {
      const x = 0.19 + 0.117 * i;
      const tip = p(x + 0.38, -0.683 + i * 0.17, 0.156);
      const j = p(x, -0.186 + i * 0.053, 0.671 - 0.099 * i);
      face(i % 2 ? purple : gold, j, p(x + 0.16, -0.164 + i * 0.072, 0.504 - 0.089 * i), tip);
      face(i % 2 ? blue : bronze, j, p(x + 0.136, -0.412 + i * 0.141, 0.39), tip);
      vein(gold, j, tip, 0.013);
    }
    stone(gold, p(0.227, 0.487, 0.491), [0.153, 0.42, 0.117], [0.024, 0, -0.31 * side]);
    stone(gold, p(0.15, -0.22, 0.471), [0.069, 0.334, 0.089], [0, 0, 0.26 * side]);
  }
  horn(
    [
      [0, 0.062, 0.574],
      [0, -0.114, 0.824],
      [0, -0.349, 0.878],
      [0, -0.482, 0.792],
    ],
    [0.178, 0.147, 0.094, 0.002],
    [pale, gold, bronze],
    6,
  );
  stone(gold, [0, 0.585, 0.458], [0.229, 0.791, 0.179]);
  stone(black, [0, 0.525, 0.598], [0.146, 0.291, 0.056]);
  stone(flame, [0, 0.543, 0.646], [0.089, 0.212, 0.044], [], true);
  finish();
  return head;
}

export function phoenix(scene, glow) {
  const bird = new THREE.Group(),
    body = facets(bird);
  const { ellipsoid, stone, horn, pool } = body;
  ellipsoid(blue, [0, -0.393, 0], [0.749, 1.023, 0.59]);
  for (let i = 0; i < 7; i++) {
    const t = i - 3;
    stone(
      i % 2 ? purple : rose,
      [t * 0.207, -1.446 + 0.131 * Math.abs(t), -0.22],
      [0.179, 1.28 - 0.22 * Math.abs(t), 0.21],
      [0.53, 0, 0.166 * t],
    );
  }
  for (let side of [-1, 1]) {
    const p = (x, y, z) => [x * side, y, z];
    for (let j = 0; j < 4; j++) {
      stone(
        j % 2 ? gold : bronze,
        p(0.353, -0.97 + j * 0.193, 0.412),
        [0.236, 0.627, 0.124],
        [0.11, 0, -0.84 * side],
      );
      stone(
        j % 2 ? blue : purple,
        p(0.36, -0.93 + j * 0.196, 0.477),
        [0.233, 0.58, 0.129],
        [0.11, 0, -0.84 * side],
      );
    }
    ellipsoid(blue, p(0.419, -0.91, 0.186), [0.263, 0.351, 0.32]);
    horn(
      [p(0.4, -0.972, 0.19), p(0.61, -1.327, 0.449), p(0.584, -1.571, 0.517)],
      [0.129, 0.111, 0.101],
      [bronze, gold],
    );
    for (let j = 0; j < 3; j++) {
      const x = 0.457 + j * 0.133;
      horn(
        [p(0.584, -1.44, 0.509), p(x, -1.534, 0.672), p(x, -1.666, 0.773), p(x, -1.774, 0.701)],
        [0.061, 0.068, 0.039, 0.004],
        [gold, gold, pale],
        6,
      );
    }
  }
  pool.add(hoop, armor, gold, [0, -0.455, 0.574], [0.364, 0.473, 0.43]);
  stone(gold, [0, -0.47, 0.593], [0.281, 0.41, 0.206]);
  stone(flame, [0, -0.466, 0.701], [0.199, 0.324, 0.19], [], true);
  body.finish();
  const head = mask();
  const wings = [-1, 1].map((side) => {
    const wing = pinion(side);
    wing.position.set(0.394 * side, -0.133, 0.005);
    bird.add(wing);
    return wing;
  });
  head.position.set(0, 0.414, 0.341);
  bird.add(head);
  scene.add(bird);
  const lamp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glow,
      color: 0xff852b,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  lamp.scale.setScalar(1.94);
  lamp.position.set(0, -0.42, 0.929);
  bird.add(lamp);
  bird.position.set(0, 2.036, -0.28);
  return (s) => {
    const t = s.elapsed;
    const ret = s.status === "return" && s.hit ? Math.sin((s.left / 0.64) * Math.PI) : 0;
    bird.position.y = 2.036 + Math.sin(t * 2.4) * 0.073;
    bird.rotation.x = 0.158 + ret * 0.14;
    bird.scale.setScalar(s.status === "won" ? 0.58 : 0.91 - ret * 0.09);
    for (let i = 0; i < wings.length; i++) {
      const d = i ? 1 : -1;
      wings[i].rotation.set(
        0.053 * Math.sin(3 * t),
        0.18 * d * Math.sin(3 * t),
        d * (0.023 + 0.127 * Math.sin(t * 3.65) + ret * 0.19),
      );
    }
    lamp.material.opacity = 0.61 + Math.sin(9 * t) * 0.17;
    head.rotation.x = 0.157 + 0.078 * Math.sin(t * 2.2) + ret * 0.28;
    head.rotation.y = Math.sin(t * 1.61) * 0.136;
  };
}
