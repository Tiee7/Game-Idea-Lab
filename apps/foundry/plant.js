import * as THREE from "../vendor/three.module.min.js";
import { texture, batch } from "../three-shapes.js";

export const steel = new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.32 });
export const neon = new THREE.MeshBasicMaterial();
const cyl = new THREE.CylinderGeometry(1, 1, 1, 16),
  facet = new THREE.CylinderGeometry(1, 1, 1, 8);
const hoop = new THREE.TorusGeometry(1, 0.069, 5, 32);
const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const gold = 0xf3a650,
  carbon = 0x131c26,
  mid = 0x415066,
  rim = 0x71899a,
  cream = 0xbfcdbf;
export const stride = 1.48;
export function gear(root) {
  const item = batch(root, neon);
  const box = (color, x, y, z, w, h, d, r) => item.box(steel, color, x, y, z, w, h, d, r);
  const strip = (color, x, y, z, w, h, d, r) => item.box(neon, color, x, y, z, w, h, d, r);
  const col = (color, x, y, z, w, h, emissive = false, oct = false, rot = [0, 0, 0]) =>
    item.add(oct ? facet : cyl, emissive ? neon : steel, color, [x, y, z], [w, h, w], rot);
  const ring = (color, x, y, z, w, glow = true) =>
    item.add(hoop, glow ? neon : steel, color, [x, y, z], [w, w, w], [-Math.PI / 2, 0, 0]);
  const rod = (color, a, b, w) => item.rod(steel, color, a, b, w, true);
  const tile = (mat, x, y, z, w, h) => item.add(flat, mat, 0xffffff, [x, y, z], [w, 1, h]);
  return { box, strip, col, ring, rod, tile, finish: item.finish };
}
function decking() {
  const tile = texture(512, 512, (c, w, h) => {
    const g = c.createLinearGradient(28, 0, 369, 512);
    g.addColorStop(0, "#506576");
    g.addColorStop(1, "#253645");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    let seed = 17;
    const rnd = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    for (let j = 0; j < 13861; j++) {
      c.fillStyle = rnd() < 0.5 ? "#dde4e70b" : "#0a102214";
      c.fillRect(rnd() * w, rnd() * h, rnd() ** 4 * 10 + 1, rnd() * 2);
    }
    c.translate(256, 256);
    for (let n = 0; n < 4; n++) {
      c.strokeStyle = "#18202b";
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(-206, -247);
      c.lineTo(206, -247);
      c.lineTo(247, -206);
      c.stroke();
      c.fillStyle = "#82949d";
      c.fillRect(-186, -240, 378, 3);
      c.fillStyle = "#111d2c";
      c.beginPath();
      c.arc(211, -211, 10, 0, 2 * Math.PI);
      c.fill();
      c.fillStyle = "#7d8591";
      c.beginPath();
      c.arc(211, -211, 7, 0, 2 * Math.PI);
      c.fill();
      c.fillStyle = "#1a2838";
      c.fillRect(205, -213, 13, 4);
      c.fillRect(-71, -234, 142, 14);
      c.fillStyle = "#8ba5a8";
      c.fillRect(-67, -232, 134, 5);
      c.fillStyle = "#13223457";
      c.fillRect(-205, -189, 405, 3);
      c.fillStyle = "#c7d1db5c";
      c.fillRect(-142, -182, 284, 1);
      for (let j = 0; j < 5; j++) c.fillRect(87 + j * 15, -166, 7, 14);
      c.rotate(Math.PI / 2);
    }
    c.fillStyle = "#d5e3db6f";
    c.fillRect(-29, -2, 58, 4);
    c.fillRect(-2, -29, 4, 58);
  });
  return new THREE.MeshBasicMaterial({ map: tile });
}
const deck = decking();
function hazardLabels() {
  const tape = texture(512, 64, (c) => {
    c.fillStyle = "#e89d31";
    c.fillRect(0, 0, 512, 64);
    c.fillStyle = "#202028";
    for (let j = -1; j < 8; j++) {
      c.beginPath();
      c.moveTo(j * 64, 0);
      c.lineTo(j * 64 + 31, 0);
      c.lineTo(j * 64 + 68, 64);
      c.lineTo(j * 64 + 37, 64);
      c.fill();
    }
  });
  return new THREE.MeshBasicMaterial({ map: tape });
}
const hazard = hazardLabels();
const ringLabel = new THREE.MeshBasicMaterial({
  map: texture(256, 256, (c) => {
    c.fillStyle = "#092835";
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = "#43fbe2";
    for (const y of [45, 119]) {
      c.beginPath();
      c.moveTo(46, y);
      c.lineTo(128, y + 40);
      c.lineTo(210, y);
      c.lineTo(210, y + 36);
      c.lineTo(128, y + 76);
      c.lineTo(46, y + 36);
      c.fill();
    }
  }),
});

function forge(root, model, x, z, w) {
  const { box, strip, ring, col, rod } = model;
  const base = 0x352730,
    rail = 0x915443;
  col(base, x, -0.864, z, 1.19, 0.45, false, true);
  col(rail, x, -0.56, z, 1.017, 0.65, false, true);
  col(carbon, x, -0.398, z, 0.964, 0.86, false, true);
  for (let k = 0; k < 5; k++) ring(k % 2 ? base : rail, x, -0.681 + k * 0.181, z, 0.946, false);
  col(0xff6921, x, 0.124, z, 0.732, 0.149, true);
  ring(0xffcf65, x, 0.219, z, 0.633);
  ring(0xffab44, x, 0.248, z, 0.457);
  col(0xffdd84, x, 0.226, z, 0.318, 0.073, true);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      sx = x + Math.sin(a) * 0.936,
      sz = z + Math.cos(a) * 0.936;
    box(i % 3 ? base : rail, sx, 0.147, sz, 0.395, 0.37, 0.32, [0, a, 0]);
    strip(0xff8925, sx, 0.346, sz, 0.172, 0.033, 0.094, [0, a, 0]);
  }
  for (let sign of [-1, 1]) {
    const v = z + sign * 0.976;
    col(base, x, 0.229, v, 0.116, 1.179);
    col(cream, x, 0.796, v, 0.131, 0.176);
    col(0xff803e, x, 0.97, v, 0.092, 0.176, true);
    rod(rail, [x, 0.284, v], [x + 0.726, 0.287, v + sign * 0.526], 0.112);
  }
  const lamp = new THREE.PointLight(0xff5722, 12.2, 4.7, 2);
  lamp.position.set(x, 1.79, z);
  root.add(lamp);
  return lamp;
}

function station(m, x, z) {
  const { box, ring, strip, col, tile } = m;
  box(carbon, x, 0.099, z, 1.268, 0.171, 1.192);
  for (let n = -2; n <= 2; n++) {
    col(mid, x, 0.196, z + n * 0.204, 0.075, 1.099, false, false, [0, 0, Math.PI / 2]);
  }
  tile(ringLabel, x, 0.286, z, 0.754, 0.824);
  for (const sign of [-1, 1]) {
    box(0x216169, x + sign * 0.58, 0.191, z, 0.124, 0.32, 1.298);
    strip(0x52f5dc, x + sign * 0.58, 0.366, z, 0.067, 0.046, 1.093);
    strip(0x48edee, x, 0.289, z + sign * 0.531, 0.94, 0.039, 0.045);
  }
}
function bumper(m, x, z) {
  const { box, col, tile } = m;
  box(carbon, x, 0.23, z, 1.373, 0.46, 1.364);
  box(0x66727a, x, 0.421, z, 1.224, 0.567, 1.201);
  box(0x283540, x, 0.707, z, 1.062, 0.034, 0.96);
  for (let i = 0; i < 6; i++) box(0x45525f, x, 0.738, z - 0.349 + i * 0.133, 0.843, 0.03, 0.066);
  for (const s of [-1, 1]) {
    tile(hazard, x, 0.789, z + s * 0.541, 1.088, 0.144);
    box(mid, x + s * 0.601, 0.413, z, 0.139, 0.702, 0.862);
    for (const f of [-1, 1]) col(rim, x + s * 0.607, 0.713, z + f * 0.446, 0.057, 0.116);
  }
}

function slag(m, x, z) {
  const { box, strip } = m;
  box(0x431d28, x, 0.091, z, 1.33, 0.128, 1.39);
  for (let n = 0; n < 7; n++) strip(0x9a1c28, x, 0.154, z + 0.533 - 0.168 * n, 1.166, 0.044, 0.077);
  for (const s of [-1, 1]) {
    strip(0xff4340, x, 0.191, z, 1.14, 0.064, 0.121, [0, s * 0.7854, 0]);
    strip(0xff413f, x + s * 0.639, 0.19, z, 0.041, 0.033, 1.272);
    strip(0xff413f, x, 0.19, z + s * 0.639, 1.301, 0.033, 0.041);
  }
}

export function plant(root, yard) {
  const rows = yard.layout.length,
    cols = yard.layout[0].length;
  const w = cols * stride * 0.5,
    h = rows * stride * 0.5;
  const point = (x, y) => [(x - (cols - 1) / 2) * stride, (y - (rows - 1) / 2) * stride];
  const m = gear(root),
    { box, strip, rod, tile, col } = m;
  box(0x0d141e, 0, -0.324, 0, 2 * w + 0.32, 0.583, 2 * h + 0.32);
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const [x, z] = point(j, i),
        kind = yard.layout[i][j];
      box(mid, x, -0.084, z, 1.449, 0.186, 1.449);
      tile(deck, x, 0.021, z, 1.398, 1.398);
      if (kind === "#") bumper(m, x, z);
      if (kind === "X") slag(m, x, z);
      if (kind === "B") station(m, x, z);
    }
  // The casting lanes run along both edges and merge at the crucible.
  const crucible = [w + 1.51, -0.486];
  for (let sign of [-1, 1]) {
    const edge = sign * (h + 0.224);
    box(0x151e27, 0, -0.028, edge, 2 * w + 0.63, 0.258, 0.34);
    for (let j = 0; j < cols; j++) {
      const [x] = point(j, 0);
      if (j === cols - 1 || j === 0) tile(hazard, x, 0.119, edge, 1.372, 0.218);
      else {
        box(mid, x, 0.123, edge, 1.37, 0.121, 0.22);
        strip(0xffc268, x, 0.193, edge, 0.907, 0.023, 0.044);
      }
    }
    for (const offset of [0.63, 1.27, 1.38]) {
      box(carbon, 0, -0.234, sign * (h + offset), 2 * w + 4.89, 0.165, 0.15);
      strip(
        offset > 0.98 ? 0xc6602f : 0x36d3c5,
        0,
        -0.137,
        sign * (h + offset),
        2 * w + 4.82,
        0.046,
        0.029,
      );
    }
    for (let i = 0; i < 44; i++) {
      const x = (i * (2 * w + 4.84)) / 44 - w - 2.33;
      col(i % 4 ? 0x384354 : 0x727177, x, -0.208, sign * (h + 0.95), 0.097, 0.547, false, false, [
        Math.PI / 2,
        0,
        0,
      ]);
    }
    const x = sign * (w + 0.198);
    box(mid, x, -0.025, 0, 0.281, 0.261, 2 * h + 0.266);
    for (let i = 0; i < rows; i++) {
      const z = point(0, i)[1];
      box(carbon, x, 0.152, z, 0.31, 0.182, 1.286);
      strip(0xffab41, x, 0.241, z, 0.081, 0.021, 0.504);
      for (let f of [-1, 1]) col(rim, x, 0.24, z + f * 0.504, 0.054, 0.029);
    }
    for (let k = 0; k < 4; k++) {
      const x = sign * (w + 2.83 + k * 0.43);
      rod(k % 2 ? 0x7f473b : mid, [x, -0.783, -h - 5], [x, -0.783, h + 5], 0.31);
      for (let j = -4; j <= 4; j++)
        rod(carbon, [x, -0.783, j * 1.97 - 0.056], [x, -0.783, j * 1.97 + 0.056], 0.41);
    }
    for (const d of [-1, 1]) {
      const cx = sign * (w + 1.43),
        cz = d * (h + 0.02);
      box(mid, cx, -0.873, cz, 1.87, 0.631, 1.32);
      col(0x222837, cx, 0.12, cz, 0.64, 1.27, false, true);
      col(rim, cx, 0.863, cz, 0.45, 0.26);
      col(carbon, cx, 0.95, cz, 0.313, 0.326);
      col(0xff891e, cx, 1.118, cz, 0.208, 0.069, true);
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4;
        box(0x92613f, cx + 0.551 * Math.sin(a), 0.022, cz + 0.551 * Math.cos(a), 0.221, 1.314, 0.199, [
          0,
          a,
          0,
        ]);
      }
    }
    for (let i = 0; i < 21; i++) {
      const x = -8 + i * 0.75,
        z = sign * (h + 1.67);
      box(mid, x, -0.946, z, 0.636, 0.544, 0.72);
      strip(i % 5 ? 0xa6401a : 0xffffb0, x, -0.631, z, 0.576, 0.033, 0.077);
      rod(0x394454, [x, -0.837, z], [x - 0.44, -1.419, z + sign * 2], 0.3);
    }
  }
  box(carbon, 0, -2.23, 0, 40, 0.265, 40);
  for (let k = 0; k < 11; k++) {
    const x = -8.91 + k * 1.712;
    box(0x362634, x, -1.933, 0, 1.66, 0.254, 24);
    strip(k % 2 ? 0xf55814 : 0xfb9d31, x + 0.758, -1.764, 0, 0.058, 0.018, 24);
  }
  const lamp = forge(root, m, ...crucible, w);
  m.finish();
  return { w, h, point, crucible, lamp };
}

export function vehicle(root) {
  const truck = new THREE.Group(),
    m = gear(truck);
  const { box, strip, rod, col } = m;
  box(carbon, 0, 0.293, 0, 0.972, 0.293, 1.012);
  box(0xe79829, 0, 0.493, -0.029, 0.827, 0.316, 0.921);
  box(mid, 0, 0.66, 0.114, 0.493, 0.19, 0.451);
  box(0x0e2130, 0, 0.73, 0.143, 0.427, 0.227, 0.374);
  box(0xffb32e, 0, 0.864, 0.136, 0.536, 0.087, 0.47);
  strip(0x74e5fd, 0, 0.74, -0.063, 0.387, 0.066, 0.046);
  strip(0x70fbff, 0, 0.922, 0.119, 0.309, 0.043, 0.074);
  for (const sign of [-1, 1]) {
    box(carbon, 0.474 * sign, 0.279, 0, 0.182, 0.394, 0.971);
    for (let i = 0; i < 7; i++)
      box(i % 2 ? mid : 0x36414e, 0.486 * sign, 0.441, -0.426 + i * 0.141, 0.227, 0.089, 0.089);
    for (const z of [-0.323, 0.036, 0.329]) {
      col(carbon, 0.465 * sign, 0.252, z, 0.182, 0.221, false, false, [0, 0, Math.PI / 2]);
      col(0xffb048, 0.598 * sign, 0.252, z, 0.084, 0.061, false, false, [0, 0, Math.PI / 2]);
    }
    box(gold, 0.381 * sign, 0.527, -0.142, 0.13, 0.272, 0.636);
    box(0x26313a, 0.27 * sign, 0.21, -0.567, 0.123, 0.125, 0.524);
    strip(0x94fcff, 0.303 * sign, 0.478, -0.519, 0.114, 0.117, 0.067);
    strip(0xe43414, 0.314 * sign, 0.447, 0.459, 0.121, 0.112, 0.081);
    rod(0xd6b262, [0.286 * sign, 0.48, -0.505], [0.286 * sign, 0.797, -0.384], 0.053);
  }
  box(carbon, 0, 0.653, -0.28, 0.583, 0.112, 0.303);
  for (let j = 0; j < 5; j++) box(rim, -0.208 + j * 0.104, 0.713, -0.289, 0.062, 0.041, 0.235);
  m.finish();
  root.add(truck);
  return truck;
}

export function core(root) {
  const group = new THREE.Group(),
    m = gear(group),
    { col, box, strip, ring } = m;
  col(carbon, 0, 0.097, 0, 0.451, 0.13, false, true);
  col(0xefa526, 0, 0.211, 0, 0.353, 0.192, false, true);
  col(0xff7521, 0, 0.439, 0, 0.283, 0.443, true, true);
  col(gold, 0, 0.717, 0, 0.326, 0.12, false, true);
  col(0xfff2a7, 0, 0.807, 0, 0.188, 0.067, true, true);
  ring(0xffbe56, 0, 0.13, 0, 0.5);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    box(0x763526, 0.301 * Math.sin(a), 0.457, 0.301 * Math.cos(a), 0.083, 0.549, 0.079);
  }
  ring(0xffef7f, 0, 0.519, 0, 0.275);
  m.finish();
  root.add(group);
  return group;
}
