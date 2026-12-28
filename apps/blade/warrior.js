// The fighters share articulated joints and a silhouette language, with separate
// garments and headgear. Each rigid part is a single vertex-coloured draw call.
import * as T from "../vendor/three.module.min.js";
import { danger } from "./game.js";
import { texture } from "./court.js";

const { PI, sin, cos } = Math;
const tau = PI * 2,
  ink = 0x151520,
  gold = 0xf2b666,
  cord = 0x87362d,
  rim = 0xaa7549;
const clamp = (x) => Math.min(1, Math.max(0, x));
const pulse = (t) => sin(PI * clamp(t));
const ease = (t) => (1 - cos(PI * clamp(t))) * 0.5;
const up = new T.Vector3(0, 1, 0),
  down = new T.Vector3(0, -1, 0);

function weave() {
  const map = texture(128, 128, (c) => {
    c.fillStyle = "#ececec";
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = "#d4d4d4";
    for (let y = 0; y <= 176; y += 32) {
      for (let x = -64; x <= 192; x += 64) {
        for (let j = 1; j <= 4; j++) {
          c.beginPath();
          c.arc(x + (y % 64 ? 32 : 0), y, j * 8, PI, tau);
          c.stroke();
        }
      }
    }
    for (let j = 0; j < 128; j += 2) {
      c.fillStyle = j % 4 ? "#ffffff28" : "#70675f2d";
      c.fillRect(j, 0, 1, 128);
      c.fillRect(0, j, 128, 1);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 2;
  return map;
}

function joint(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// Lathe sections have a height, transverse and sagittal radii, then optional
// offsets and pleat depth. Alternate pleats give folds a sharp, woven edge.
function sculpt(parent, material, build) {
  const pos = [],
    tint = [];
  const c = new T.Color();
  function face(color, a, b, d, e, shade = 1) {
    c.setHex(color).multiplyScalar(shade);
    pos.push(...a, ...b, ...d, ...d, ...e, ...a);
    for (let j = 0; j < 6; j++) tint.push(c.r, c.g, c.b);
  }
  function cloth(color, rows, n = 20, start = 0, arc = tau) {
    const path = rows.map(([y, rx, rz = rx, x = 0, z = 0, flute = 0]) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = start + (arc * i) / n,
          p = i % 2 ? flute : 0;
        return [x + (rx + p) * sin(a), y, z - (rz + p) * cos(a)];
      }),
    );
    for (let k = 1; k < path.length; k++)
      for (let i = 0; i < n; i++) {
        const p = path[k - 1],
          q = path[k];
        face(color, p[i], q[i], q[i + 1], p[i + 1], i % 2 ? 1 : 0.84);
      }
  }
  function rod(color, p, q, r = 0.008, end = r, n = 6) {
    const a = new T.Vector3(...p),
      b = new T.Vector3(...q);
    const d = b.clone().sub(a).normalize();
    const u = d
        .clone()
        .cross(Math.abs(d.y) > 0.95 ? new T.Vector3(1, 0, 0) : up)
        .normalize(),
      v = d.clone().cross(u);
    function ring(o, size, i) {
      const phi = (i * tau) / n;
      return o
        .clone()
        .addScaledVector(u, cos(phi) * size)
        .addScaledVector(v, sin(phi) * size)
        .toArray();
    }
    for (let i = 0; i < n; i++)
      face(color, ring(a, r, i), ring(a, r, i + 1), ring(b, end, i + 1), ring(b, end, i));
  }
  build(cloth, rod, face);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  if (material.map) {
    const uv = [];
    for (let i = 0; i < pos.length; i += 3) uv.push((pos[i] + 0.57 * pos[i + 2]) * 5.7, pos[i + 1] * 5.7);
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  }
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

function blade(hand) {
  const sword = joint(hand),
    metal = new T.MeshPhongMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      specular: 0xffffff,
      shininess: 24,
    });
  sculpt(sword, metal, (cloth, rod, face) => {
    cloth(
      ink,
      [
        [-0.26, 0.02],
        [0.1, 0.021],
      ],
      10,
    );
    for (let i = 0; i < 12; i++) {
      const y = -0.25 + i * 0.03;
      cloth(
        i === 0 ? gold : rim,
        [
          [y, 0.022],
          [y + 0.009, 0.022],
        ],
        10,
      );
    }
    cloth(
      gold,
      [
        [0.088, 0.02],
        [0.092, 0.077],
        [0.11, 0.077],
        [0.113, 0.023],
      ],
      16,
    );
    cloth(
      ink,
      [
        [0.096, 0.079],
        [0.104, 0.079],
      ],
      16,
    );
    cloth(
      gold,
      [
        [0.115, 0.023],
        [0.165, 0.021],
      ],
      8,
    );
    for (let k = 0; k < 14; k++) {
      function vertex(i, x, z) {
        const h = i / 14,
          w = i === 14 ? 0 : 0.98 - h * 0.18;
        return [x * w + 0.09 * h * h, 0.162 + h * 1.07, z * w];
      }
      face(
        0x90cce3,
        vertex(k, -0.024, 0),
        vertex(k + 1, -0.024, 0),
        vertex(k + 1, 0.01, 0.01),
        vertex(k, 0.01, 0.01),
      );
      face(
        0xeeffff,
        vertex(k, 0.01, 0.01),
        vertex(k + 1, 0.01, 0.01),
        vertex(k + 1, 0.02, 0),
        vertex(k, 0.02, 0),
      );
      face(
        0xffffff,
        vertex(k, -0.024, 0),
        vertex(k + 1, -0.024, 0),
        vertex(k + 1, 0.02, 0),
        vertex(k, 0.02, 0),
      );
    }
  });
  return { sword, metal };
}

export function warrior(scene, hero) {
  const fabric = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    specular: 0x454354,
    shininess: 22,
    map: weave(),
  });
  const coat = hero ? 0x167e91 : 0xc92a34,
    lining = hero ? 0x12404f : 0x4d1e2e;
  const plate = hero ? 0x252d3b : 0x391d2b,
    accent = hero ? 0x62d6d0 : 0xf36b42;
  const root = joint(scene),
    hips = joint(root),
    torso = joint(hips),
    neck = joint(torso, 0, 0.52);
  neck.scale.setScalar(0.94);
  sculpt(torso, fabric, (cloth, rod, face) => {
    // Robe, crossed collar and leather sash.
    cloth(
      coat,
      [
        [0, 0.142, 0.115],
        [0.15, 0.154, 0.124],
        [0.39, 0.241, 0.15],
        [0.48, 0.19, 0.12],
        [0.545, 0.088, 0.083],
      ],
      28,
    );
    for (const i of [-1, 1]) {
      face(
        ink,
        [i * 0.082, 0.52, -0.078],
        [i * 0.153, 0.47, -0.108],
        [-i * 0.084, 0.18, -0.15],
        [-i * 0.126, 0.2, -0.13],
      );
      rod(gold, [i * 0.146, 0.475, -0.106], [-i * 0.098, 0.2, -0.154], 0.006);
      rod(lining, [i * 0.204, 0.445, 0], [i * 0.127, 0.1, 0.092], 0.027);
    }
    cloth(
      ink,
      [
        [-0.01, 0.182, 0.14],
        [0.09, 0.178, 0.153],
        [0.126, 0.18, 0.145],
      ],
      24,
    );
    for (let k = 0; k < 4; k++) {
      const y = 0.011 + k * 0.036;
      cloth(
        k === 1 ? gold : rim,
        [
          [y, 0.185, 0.153],
          [y + 0.008, 0.185, 0.154],
        ],
        24,
      );
    }
    rod(gold, [0, 0.01, 0.16], [0, 0.107, 0.16], 0.027);
    // Three-petal crest on the shoulder blades.
    const pos = (a, r) => [r * sin(a), 0.329 + r * cos(a), 0.159];
    for (let k = 0; k < 30; k++)
      rod(0xf7d884, pos((k * tau) / 30, 0.082), pos(((k + 1) * tau) / 30, 0.082), 0.004);
    for (let k = 0; k < 3; k++) {
      const a = (k * tau) / 3;
      face(0xffe9aa, pos(a, 0.01), pos(a - 0.58, 0.047), pos(a, 0.073), pos(a + 0.58, 0.047));
    }
    // Layered waist protection.
    cloth(
      lining,
      [
        [-0.26, 0.259, 0.2, 0, 0.06, 0.027],
        [-0.08, 0.201, 0.163, 0, 0.02, 0.013],
        [0.02, 0.17, 0.14],
      ],
      28,
    );
    for (let j = 0; j < 5; j++) {
      const y = -0.21 + 0.045 * j,
        x = 0.258 - 0.014 * j;
      for (const sign of [-1, 1])
        cloth(
          j % 2 ? ink : plate,
          [
            [y, x, 0.22, 0, 0.036],
            [y + 0.039, x - 0.006, 0.22, 0, 0.036],
          ],
          8,
          sign * 1.58 - 0.52,
          1.04,
        );
    }
    // Lacquered scabbard slung at the hip.
    rod(ink, [-0.235, 0.08, -0.5], [-0.362, -0.275, 1.03], 0.029, 0.024, 10);
    for (const f of [0, 0.12, 0.24, 0.25, 0.42, 0.96, 0.99]) {
      const p = (t) => [-0.235 - 0.127 * t, 0.08 - 0.355 * t, -0.5 + 1.53 * t];
      rod(f === 0.12 ? cord : gold, p(f), p(f + 0.015), 0.031);
    }
  });
  const skirt = joint(hips);
  sculpt(skirt, fabric, (cloth) => {
    for (const dir of [-1, 1]) {
      const start = dir < 0 ? 1.18 : 3.3;
      cloth(
        coat,
        [
          [-0.58, 0.377, 0.37, 0, 0.19, 0.027],
          [-0.34, 0.29, 0.28, 0, 0.122, 0.015],
          [-0.138, 0.236, 0.18, 0, 0.08, 0.019],
          [0.02, 0.148, 0.13],
        ],
        16,
        start,
        1.78,
      );
      for (let n = 0; n < 2; n++) {
        const y = -0.56 + n * 0.032;
        cloth(
          n ? accent : gold,
          [
            [y, 0.38, 0.37, 0, 0.196, 0.027],
            [y + 0.012, 0.378, 0.37, 0, 0.193, 0.027],
          ],
          16,
          start,
          1.78,
        );
      }
      for (let j = 0; j < 4; j++) {
        const a = start + 0.48 + j * 0.28;
        cloth(
          gold,
          [
            [-0.475, 0.359, 0.348, 0, 0.183],
            [-0.433, 0.35, 0.338, 0, 0.175],
          ],
          2,
          a,
          0.085,
        );
      }
    }
  });
  sculpt(neck, fabric, (cloth, rod) => {
    cloth(ink, [
      [-0.015, 0.068],
      [0.033, 0.098, 0.101],
      [0.115, 0.13, 0.134],
      [0.23, 0.12],
      [0.29, 0.024],
    ]);
    cloth(
      hero ? 0xa87453 : 0xdf9a77,
      [
        [0.068, 0.105, 0.135],
        [0.144, 0.118, 0.147],
      ],
      18,
    );
    cloth(
      ink,
      [
        [0.006, 0.068, 0.128],
        [0.086, 0.115, 0.159],
        [0.115, 0.114, 0.142],
      ],
      20,
    );
    for (const side of [-1, 1]) {
      rod(ink, [0.015 * side, 0.121, -0.144], [0.088 * side, 0.137, -0.107], 0.014, 0.017);
      rod(
        hero ? accent : 0xff932c,
        [0.021 * side, 0.119, -0.152],
        [0.066 * side, 0.127, -0.135],
        0.006,
        0.004,
      );
    }
    // Scarf folds.
    for (let k = 0; k < 3; k++) {
      const y = -0.065 + 0.033 * k;
      cloth(k === 2 ? coat : lining, [
        [y, 0.169, 0.15],
        [y + 0.044, 0.144, 0.14],
        [y + 0.049, 0.103, 0.111],
      ]);
    }
    if (hero) {
      // Bamboo ribs, binding and straw fibres of the broad travelling hat.
      cloth(
        0xae7740,
        [
          [0.119, 0.374],
          [0.133, 0.368],
          [0.208, 0.243],
          [0.31, 0.064],
          [0.321, 0.001],
        ],
        54,
      );
      for (let i = 0; i < 95; i++) {
        const a = (tau * i) / 95;
        rod(
          i % 5 ? 0xd3954f : 0x593121,
          [0.058 * cos(a), 0.314, 0.058 * sin(a)],
          [0.381 * cos(a), 0.124, 0.381 * sin(a)],
          i % 5 ? 0.002 : 0.005,
          0.004,
          3,
        );
      }
      for (let k = 0; k < 4; k++) {
        const y = 0.127 + k * 0.046,
          x = 0.382 - k * 0.08;
        cloth(
          k === 0 ? ink : rim,
          [
            [y, x],
            [y + 0.008, x - 0.012],
          ],
          44,
        );
      }
      cloth(
        ink,
        [
          [0.298, 0.093],
          [0.314, 0.075],
          [0.333, 0.003],
        ],
        24,
      );
      cloth(
        gold,
        [
          [0.296, 0.093],
          [0.301, 0.091],
        ],
        24,
      );
    } else {
      cloth(
        plate,
        [
          [0.157, 0.151, 0.176],
          [0.232, 0.156, 0.157],
          [0.32, 0.098],
          [0.33, 0.002],
        ],
        20,
      );
      for (let k = 0; k < 4; k++) {
        const y = k * 0.05 - 0.009,
          x = 0.211 - k * 0.011;
        cloth(
          k % 2 ? plate : cord,
          [
            [y, x],
            [y + 0.055, x - 0.021],
          ],
          20,
          0.71,
          tau - 1.42,
        );
      }
      for (const i of [-1, 1]) {
        rod(gold, [0, 0.152, -0.207], [i * 0.212, 0.259, -0.196], 0.037, 0.028);
        rod(gold, [i * 0.212, 0.259, -0.196], [i * 0.27, 0.442, -0.17], 0.028, 0.002);
        rod(0xf2bc78, [i * 0.05, 0.016, -0.14], [i * 0.067, 0.095, -0.174], 0.014, 0.001);
      }
      cloth(
        gold,
        [
          [0.316, 0.09],
          [0.348, 0.012],
        ],
        12,
      );
    }
  });
  // Nested scarf links flex independently instead of stretching the head mesh.
  const scarf = [];
  for (let i = 0; i < 6; i++) {
    const link = joint(i ? scarf.at(-1) : neck, i ? -0.135 : 0, i ? 0 : -0.01, i ? 0 : 0.12);
    sculpt(link, fabric, (_, __, face) => {
      face(
        hero ? 0xd35032 : 0xf39647,
        [0, 0.04, 0],
        [0, -0.04, 0],
        [-0.139, -0.04, 0],
        [-0.139, i === 5 ? -0.025 : 0.04, 0],
      );
      face(gold, [0, -0.026, 0.003], [0, -0.033, 0.003], [-0.139, -0.033, 0.003], [-0.139, -0.026, 0.003]);
    });
    scarf.push(link);
  }

  const limbs = [];
  for (const sign of [-1, 1]) {
    const thigh = joint(hips, 0.096 * sign, -0.02);
    const shin = joint(thigh, 0, -0.407),
      foot = joint(shin, 0, -0.368);
    sculpt(thigh, fabric, (cloth) => {
      cloth(
        ink,
        [
          [-0.464, 0.086, 0.088],
          [-0.346, 0.131, 0.137, 0, 0, 0.015],
          [-0.213, 0.102, 0.122],
          [-0.09, 0.116, 0.117],
          [0.03, 0.09, 0.09],
        ],
        16,
      );
      cloth(
        plate,
        [
          [-0.438, 0.121, 0.119],
          [-0.381, 0.128, 0.153],
        ],
        16,
      );
    });
    sculpt(shin, fabric, (cloth) => {
      cloth(
        plate,
        [
          [-0.373, 0.058, 0.064],
          [-0.225, 0.082, 0.078],
          [-0.113, 0.107, 0.092],
          [0.035, 0.089, 0.09],
        ],
        16,
      );
      for (let k = 0; k < 5; k++) {
        const y = -0.309 + 0.047 * k,
          r = 0.076 + k * 0.009;
        cloth(
          k % 2 ? lining : rim,
          [
            [y, r, r],
            [y + 0.018, r + 0.005, r],
          ],
          12,
        );
      }
    });
    sculpt(foot, fabric, (cloth) => {
      cloth(
        ink,
        [
          [-0.104, 0.081, 0.18, 0, -0.068],
          [-0.044, 0.083, 0.185, 0, -0.075],
          [0.017, 0.063, 0.077],
        ],
        14,
      );
      cloth(
        rim,
        [
          [-0.09, 0.084, 0.185, 0, -0.068],
          [-0.072, 0.084, 0.187, 0, -0.068],
        ],
        14,
      );
      cloth(
        plate,
        [
          [-0.039, 0.077, 0.169, 0, -0.066],
          [0.008, 0.073, 0.133, 0, -0.03],
        ],
        14,
      );
    });
    const arm = joint(torso, 0.221 * sign, 0.419),
      fore = joint(arm, 0, -0.302);
    sculpt(arm, fabric, (cloth) => {
      cloth(
        coat,
        [
          [-0.34, 0.09],
          [-0.263, 0.118, 0.129],
          [-0.2, 0.114, 0.105],
          [-0.1, 0.101, 0.096],
          [0.004, 0.109, 0.111],
          [0.073, 0.028, 0.034],
        ],
        16,
      );
      for (let k = 0; k < 4; k++) {
        const y = -0.176 + k * 0.064,
          r = 0.142 - k * 0.008;
        cloth(
          k % 2 ? plate : lining,
          [
            [y, r, r],
            [y + 0.057, r - 0.009, r - 0.009],
          ],
          14,
          sign > 0 ? -0.31 : PI - 0.31,
          PI + 0.62,
        );
        cloth(
          k === 0 ? gold : rim,
          [
            [y, r + 0.002],
            [y + 0.011, r + 0.002],
          ],
          14,
          sign > 0 ? -0.31 : PI - 0.31,
          PI + 0.62,
        );
      }
    });
    sculpt(fore, fabric, (cloth) => {
      cloth(
        ink,
        [
          [-0.368, 0.008],
          [-0.327, 0.061],
          [-0.255, 0.052],
          [-0.12, 0.072],
          [0, 0.09],
        ],
        12,
      );
      for (let k = 0; k < 6; k++) {
        const y = -0.25 + k * 0.034,
          x = 0.058 + 0.006 * k;
        cloth(
          k === 4 ? gold : lining,
          [
            [y, x, x],
            [y + 0.025, x + 0.006, x + 0.006],
          ],
          14,
        );
      }
      for (let k = 0; k < 4; k++) {
        const y = -0.339 + k * 0.018;
        cloth(
          plate,
          [
            [y, 0.063],
            [y + 0.011, 0.068],
          ],
          12,
        );
      }
    });
    limbs.push({ sign, arm, fore, thigh, shin, foot });
  }
  const hand = joint(limbs[1].fore, 0, -0.298);
  const { sword, metal } = blade(hand);
  const tip = new T.Vector3(),
    grip = new T.Vector3(),
    desired = new T.Vector3();
  const rotation = new T.Quaternion();
  const axis = new T.Vector3(),
    bend = new T.Vector3(),
    knee = new T.Vector3(),
    ankle = new T.Vector3();
  function leg({ sign, thigh, shin, foot }, stride, loft, width) {
    // Two-link IK keeps the sole on the stone plane as the torso crouches.
    ankle.set(
      width * sign,
      0.124 - hips.position.y + loft,
      -0.03 - 0.2 * sign - 0.24 * stride - hips.position.z,
    );
    ankle.clampLength(0.16, 0.774);
    const length = ankle.length();
    const along = (length * length + 0.407 * 0.407 - 0.368 * 0.368) / (2 * length);
    axis.copy(ankle).normalize();
    bend.set(0, 0, -1).addScaledVector(axis, axis.z).normalize();
    knee
      .copy(axis)
      .multiplyScalar(along)
      .addScaledVector(bend, Math.sqrt(0.407 * 0.407 - along * along));
    ankle.sub(knee).normalize();
    thigh.quaternion.setFromUnitVectors(down, knee.normalize());
    rotation.setFromUnitVectors(down, ankle);
    shin.quaternion.copy(thigh.quaternion).invert().multiply(rotation);
    foot.quaternion.copy(rotation).invert();
    foot.rotateY(-sign * 0.28);
  }
  function pose(s, moving, heading) {
    const f = s.foe,
      actor = hero ? s.hero : f;
    const t = s.clock,
      p = hero && s.action ? 1 - s.remaining / s.duration : 0;
    const slash = hero && s.action === "slash",
      parry = hero && s.action === "parry";
    const dodge = hero && s.action === "dodge" ? pulse(p) : 0;
    const stagger = !hero && f.phase === "stunned" ? ease(f.timer / 0.4) : 0;
    const fall = !hero && f.phase === "defeated" ? ease((f.duration - f.timer) / 0.52) : 0;
    const prep = !hero && f.phase === "windup" ? 1 - f.timer / f.duration : 0;
    const wind = ease(prep * 1.75);
    const swing = slash
      ? ease((p - 0.04) * 2.26)
      : !hero && f.phase === "rest"
        ? ease((f.duration - f.timer) * 4.5)
        : 0;
    const end = slash ? ease((1 - p) * 2.7) : !hero && f.phase === "rest" ? ease(f.timer * 3.2) : 0;
    const repel = parry ? ease(p * 6) * ease((1 - p) * 2.6) : 0;
    const hurt = s.flash > 0 && (hero ? s.effect === "hurt" : s.effect === "hit") ? s.flash / 0.32 : 0;
    const breath = sin(t * 3.25);
    const stride = moving ? sin(t * (hero ? 11.5 : 8.8)) : 0;
    root.position.set(actor.x, 0, -actor.z);
    root.rotation.y = -heading;
    hips.position.y =
      0.836 +
      0.006 * breath -
      0.025 * Math.abs(stride) -
      0.17 * dodge -
      0.08 * wind -
      0.084 * end -
      0.18 * stagger -
      0.44 * fall;
    hips.position.z = 0.04 * breath - 0.176 * end + 0.105 * hurt;
    torso.rotation.set(
      -0.16 - 0.39 * dodge - 0.29 * stagger + 0.3 * hurt - 0.62 * fall,
      -0.24 + wind * 0.57 + end * (0.93 - swing * 1.82) - 0.33 * repel,
      -0.18 * dodge - 0.13 * stagger,
    );
    neck.rotation.set(0.052 + 0.12 * wind - 0.22 * stagger, -torso.rotation.y * 0.72, 0.047 * breath);
    skirt.rotation.set(
      -0.17 - 0.053 * breath - 0.49 * dodge - (moving ? 0.17 : 0),
      torso.rotation.y * 0.44,
      0.056 * sin(t * 5),
    );
    scarf.forEach((g, i) => {
      g.rotation.y = i === 0 ? 0.77 : 0.068 * cos(t * 4 - i * 0.74);
      g.rotation.z = i === 0 ? 0.14 : 0.105 * sin(t * 5 - i * 1.15);
    });
    for (const limb of limbs) {
      const { sign: a, arm, fore } = limb;
      const walk = stride * a;
      const swingFoot = moving ? Math.max(0, cos(t * (hero ? 11.5 : 8.8)) * a) * 0.14 : 0;
      leg(limb, walk, swingFoot, 0.155 + 0.22 * dodge + 0.035 * wind);
      const swingArm = a > 0;
      arm.rotation.set(
        0.36 +
          0.17 * a +
          0.14 * wind +
          0.06 * walk +
          (swingArm
            ? 1.15 * wind + 0.78 * end + 0.28 * repel - 0.63 * stagger
            : -0.66 * end - 0.24 * dodge + 0.63 * repel),
        swingArm ? -0.23 + 0.81 * swing * end + 0.79 * repel : 0,
        a * (0.21 + 0.22 * wind + 0.33 * dodge + 0.47 * stagger),
      );
      fore.rotation.x = 0.78 - 0.15 * a + 0.57 * repel + 0.66 * wind - 0.52 * end;
    }
    desired.set(hero ? 0.98 : 0.18, hero ? 0.25 : 0.48, -1.25);
    if (repel) desired.set(0.52, 1.04, -0.25);
    if (slash) {
      const a = (1.51 - swing * 3.08) * (s.swing ? 1 : -1);
      desired.set(sin(a), sin(a) * 0.45 + 0.11, -cos(a));
    }
    if (wind) desired.set(0.85 - wind * 0.45, 0.18 + wind, wind * 2.1 - 1);
    if (!hero && end) desired.set(0.3 - 1.29 * swing, 1.42 - 1.95 * swing, -0.88);
    if (stagger || fall) desired.set(0.77, -0.55, 0.22);
    desired.normalize();
    hand.getWorldQuaternion(rotation);
    desired.applyAxisAngle(up, -heading).applyQuaternion(rotation.invert());
    sword.quaternion.setFromUnitVectors(up, desired);
    sword.rotateY(0.57);
    sword.localToWorld(grip.set(0, 0.16, 0));
    sword.localToWorld(tip.set(0.08, 1.24, 0));
    if (!hero) fabric.color.setHex([0xffffff, 0xb4a9ff, 0xffecd1][s.round]);
    const hot = !hero && f.phase === "windup" && f.timer <= danger;
    fabric.emissive.setHex(hot ? 0x813600 : repel ? 0x0d616c : 0x000000);
    if (hurt) fabric.emissive.setRGB(0.57 * hurt, 0.09 * hurt, 0.031 * hurt);
    metal.emissive.setHex(hot ? 0xffac28 : wind ? 0x91210e : repel || slash ? 0x44d4ff : 0x425972);
  }
  return { root, pose, tip, grip, feet: limbs.map((limb) => limb.foot) };
}
