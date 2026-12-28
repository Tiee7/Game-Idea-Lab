import * as T from "../vendor/three.module.min.js";
import { batch, texture, halo } from "../three-shapes.js";
import { colors, position } from "./game.js";
const PI = Math.PI,
  tau = 2 * PI;
const steel = new T.MeshStandardMaterial({ metalness: 0.31, roughness: 0.57 }),
  light = new T.MeshBasicMaterial();
const disc = new T.CylinderGeometry(0.5, 0.5, 1, 32),
  belt = new T.TorusGeometry(0.5, 0.095, 8, 32);
const black = 0x111b27,
  gray = 0x6a8295,
  orange = 0xf48122,
  blue = 0x5cebf5,
  ivory = 0xe3e8db;
const spot = halo();
function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function brushed() {
  return texture(384, 384, (c, w, h) => {
    const rand = rng(9382);
    c.fillStyle = "#f0f2f5";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 29000; i++) {
      const x = w * rand(),
        y = h * rand();
      c.fillStyle = i % 3 ? "#050f2616" : "#ffffff41";
      c.fillRect(x, y, rand() * 3 + 0.6, rand() * 2 + 0.7);
    }
    for (let i = 0; i < 500; i++) {
      c.strokeStyle = "#98abba38";
      c.beginPath();
      c.moveTo(w * rand(), h * rand());
      c.lineTo(180 + 18 * rand(), 0);
      c.stroke();
    }
  });
}
const panel = new T.MeshStandardMaterial({ map: brushed(), metalness: 0.24, roughness: 0.53 });
const spacing = (n) => 11.15 / n;
function at(i, n) {
  const d = spacing(n);
  return [d * ((i % n) - n * 0.5 + 0.5), d * (Math.floor(i / n) - n * 0.5 + 0.5)];
}
function floor(root, n) {
  const b = batch(root),
    d = spacing(n),
    rand = rng(882);
  const box = (...a) => b.box(steel, ...a);
  const drum = (m, c, x, y, z, w, h) => b.add(disc, m, c, [x, y, z], [w, h, w]);
  box(black, 0, -0.66, 0, 20, 0.36, 17);
  for (let i = 0; i < n * n; i++) {
    const [x, z] = at(i, n);
    box(black, x, -0.25, z, d * 0.995, 0.52, d * 0.995);
    b.box(panel, 0x3c5366, x, 0.017, z, d * 0.942, 0.081, d * 0.942);
    b.box(panel, 0x26394b, x, 0.081, z, d * 0.848, 0.051, d * 0.848);
    for (const a of [-1, 1])
      for (const q of [-1, 1]) {
        const p = x + a * d * 0.405,
          r = z + q * d * 0.405;
        drum(steel, gray, p, 0.119, r, 0.083, 0.029);
        box(0x2e414e, p, 0.142, r, 0.064, 0.021, 0.022, [0, 0.71, 0]);
      }
    for (const side of [-1, 1]) {
      box(0x152333, x, 0.117, z + side * d * 0.386, d * 0.55, 0.015, 0.021);
      b.box(light, i % 3 ? 0x81acca : 0xa4d2e2, x, 0.125, z + side * d * 0.387, d * 0.099, 0.009, 0.021);
    }
    for (let k = 0; k < 5; k++) {
      const x1 = x - d * 0.295 + k * 0.081;
      box(0x344d66, x1, 0.119, z + d * 0.26, 0.031, 0.016, 0.154, [0, 0.43, 0]);
    }
  }
  function turbine(x, z, side) {
    drum(steel, black, x, 0.083, z, 2.27, 0.51);
    drum(steel, gray, x, 0.37, z, 2.16, 0.16);
    drum(steel, black, x, 0.47, z, 2, 0.09);
    drum(light, side > 0 ? 0x076588 : 0x923417, x, 0.53, z, 1.83, 0.11);
    for (let k = 0; k < 14; k++) {
      const t = (k * tau) / 14;
      b.box(panel, 0x38526d, x + Math.sin(t) * 0.57, 0.65, z + Math.cos(t) * 0.57, 0.23, 0.052, 0.68, [
        0.12,
        t + 0.49,
        0.28,
      ]);
      box(black, x + Math.sin(t) * 1.06, 0.46, z + Math.cos(t) * 1.06, 0.13, 0.13, 0.16, [0, t, 0]);
    }
    drum(steel, black, x, 0.77, z, 0.59, 0.21);
    drum(steel, gray, x, 0.87, z, 0.4, 0.09);
    drum(light, side > 0 ? blue : orange, x, 0.94, z, 0.18, 0.052);
    b.add(belt, light, side > 0 ? blue : 0xffac67, [x, 0.63, z], [1.97, 1.97, 0.16], [PI / 2, 0, 0]);
    for (const q of [-1, 1])
      b.rod(steel, night, [x + q * 0.69, 0.82, z - 0.7], [x - q * 0.69, 0.82, z + 0.7], 0.053, true);
  }
  const night = 0x162435;
  for (const side of [-1, 1]) {
    const x = 7.44 * side;
    b.box(panel, 0x384556, x, -0.23, 0, 3.32, 0.45, 16);
    box(black, side * 5.81, 0.032, 0, 0.39, 0.52, 14);
    b.box(light, side === 1 ? blue : 0xff8d32, side * 5.79, 0.314, 0, 0.085, 0.042, 11.21);
    for (const q of [-1, 1]) {
      const v = q * 4.26;
      turbine(x, v, side);
      for (let j = 0; j < 8; j++) {
        const r = j * 0.34;
        box(j % 2 ? orange : black, x - 1.16 + r, 0.22, q * 5.91, 0.21, 0.093, 0.47, [0, -0.4, 0]);
      }
      for (let k = 0; k < 3; k++) {
        const a = x + (k - 1) * 0.47;
        b.rod(steel, k === 0 ? orange : gray, [a, 0.186, q * 1.34], [a, 0.186, q * 3.23], 0.21, true);
        for (let j = 0; j < 5; j++) box(black, a, 0.19, q * (1.63 + j * 0.32), 0.27, 0.27, 0.057);
      }
      b.box(panel, 0x556778, 0, -0.11, q * 6.23, 11.54, 0.4, 1.03);
      box(black, 0, 0.12, q * 6.23, 10.7, 0.11, 0.52);
      for (let k = 0; k < 29; k++)
        box(k % 5 ? 0x546b7a : orange, -5.1 + k * 0.36, 0.21, q * 6.23, 0.18, 0.047, 0.47, [0, -0.42, 0]);
    }
    box(black, x, 0.13, 0, 2.52, 0.42, 2.81);
    box(gray, x, 0.41, 0, 2.42, 0.19, 2.61);
    box(black, x, 0.54, 0, 2.28, 0.12, 2.43);
    for (let k = 0; k < 21; k++) {
      const t = k * 0.11 - 1.03;
      box(0x385066, x, 0.623, t, 2.13, 0.052, 0.061);
      b.box(light, k % 4 === 0 ? 0xffb064 : blue, x - 0.91, 0.67, t, 0.18, 0.013, 0.039);
    }
    for (let k = -6; k <= 6; k++) {
      const a = side * 8.92;
      b.box(panel, rand() > 0.5 ? orange : 0x576474, a, 0.32, k, 0.52, 0.55, 0.87);
      b.box(light, 0xdeeef3, a, 0.61, k, 0.26, 0.046, 0.15);
    }
  }
  b.finish();
}
function bike() {
  const g = new T.Group(),
    b = batch(g);
  const box = (...a) => b.box(steel, ...a);
  box(black, 0, 0.34, 0, 0.49, 0.24, 1.33);
  box(0xdb4815, 0, 0.49, -0.15, 0.51, 0.18, 1.1, [-0.13, 0, 0]);
  box(0x163044, 0, 0.61, 0.043, 0.34, 0.17, 0.63, [-0.22, 0, 0]);
  b.box(light, blue, 0, 0.603, -0.29, 0.33, 0.043, 0.093);
  b.box(light, ivory, 0, 0.44, -0.705, 0.36, 0.12, 0.067);
  for (const side of [-1, 1]) {
    box(black, side * 0.36, 0.39, 0.06, 0.17, 0.27, 1.29, [0, side * 0.13, 0]);
    box(0xff772f, side * 0.387, 0.561, 0.085, 0.182, 0.14, 1.1, [0.14, side * 0.13, 0]);
    box(ivory, side * 0.41, 0.63, 0.21, 0.135, 0.065, 0.19, [0.14, side * 0.13, 0]);
    box(0xcfd6d7, side * 0.33, 0.67, 0.52, 0.081, 0.24, 0.37, [0.24, side * 0.16, side * 0.43]);
    b.box(light, 0xffc33a, side * 0.35, 0.38, 0.74, 0.19, 0.134, 0.21);
    const lightTrail = new T.Sprite(
      new T.SpriteMaterial({ map: spot, color: 0xff6816, blending: T.AdditiveBlending, depthWrite: false }),
    );
    lightTrail.scale.set(0.64, 0.99, 1);
    lightTrail.position.set(side * 0.34, 0.49, 0.91);
    g.add(lightTrail);
  }
  b.finish();
  return g;
}
function wires(group, s) {
  const b = batch(group);
  s.wires.forEach((line, id) => {
    for (let j = 1; j < line.length; j++) {
      const [a, k] = at(line[j - 1], s.n),
        [x, z] = at(line[j], s.n);
      b.rod(steel, black, [a, 0.18, k], [x, 0.18, z], 0.32);
      b.rod(light, colors[id], [a, 0.34, k], [x, 0.34, z], 0.109);
      b.add(disc, light, colors[id], [x, 0.361, z], [0.17, 0.09, 0.17]);
    }
  });
  s.terminals.forEach((endpoints, id) =>
    endpoints.forEach((k) => {
      const [x, z] = at(k, s.n);
      b.add(disc, steel, black, [x, 0.22, z], [1.29, 0.24, 1.29]);
      b.add(belt, light, colors[id], [x, 0.32, z], [1.06, 1.06, 0.45], [PI / 2, 0, 0]);
      b.add(disc, steel, 0x0f2432, [x, 0.38, z], [0.89, 0.17, 0.89]);
    }),
  );
  b.finish();
}
export function factory(canvas) {
  const camera = new T.OrthographicCamera(-9, 9, 5.81, -5.81, 0.1, 100);
  camera.position.set(0, 24, 15);
  camera.lookAt(0, 0.24, 0);
  camera.updateMatrixWorld();
  const project = (i, n) => {
    const [x, z] = at(i, n),
      v = new T.Vector3(x, 0.37, z).project(camera);
    return [50 + 50 * v.x, 50 - 50 * v.y];
  };
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) {
    canvas.dataset.renderer = "canvas";
    return { project, render: chart(canvas, project) };
  }
  canvas.dataset.renderer = "three";
  const scene = new T.Scene(),
    deck = new T.Group(),
    paths = new T.Group(),
    car = bike();
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
  renderer.setSize(1060, 684, false);
  const sun = new T.DirectionalLight(0xffeedb, 2.41);
  sun.position.set(-4, 9, -6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(768, 768);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, bottom: -11, top: 11, far: 34 });
  sun.shadow.normalBias = 0.017;
  sun.shadow.bias = -0.00024;
  renderer.shadowMap.enabled = true;
  scene.add(new T.HemisphereLight(0xc6e4ff, 0x8f8aba, 1.67), sun, car, deck, paths);
  const port = new T.PointLight(0xff521c, 31, 8);
  port.position.set(-6, 2.4, 0.4);
  const star = new T.PointLight(0x0cbdeb, 36, 8);
  star.position.set(6, 2.4, -0.6);
  scene.add(port, star);
  canvas.addEventListener("webglcontextrestored", () => renderer.render(scene, camera));
  function clear(root) {
    for (const m of root.children) m.dispose();
    root.clear();
  }
  let n = 0,
    last = "";
  function render(s) {
    const key = JSON.stringify([s.zone, s.seed, s.wires]);
    if (last === key) return;
    if (n !== s.n) {
      n = s.n;
      clear(deck);
      floor(deck, n);
    }
    clear(paths);
    wires(paths, s);
    last = key;
    const [x, z] = at(position(s), n),
      prev = s.wires.at(-1).at(-2);
    car.position.set(x, 0.24, z);
    if (prev !== undefined) {
      const [a, k] = at(prev, n);
      car.rotation.y = Math.atan2(a - x, k - z);
    } else car.rotation.y = 0;
    car.scale.setScalar(n === 6 ? 0.87 : 1);
    renderer.render(scene, camera);
  }
  return { project, render };
}
function chart(canvas, project) {
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  return (s) => {
    c.fillStyle = "#0d1924";
    c.fillRect(0, 0, w, h);
    const d = (0.61 * w) / s.n;
    for (let i = 0; i < s.n * s.n; i++) {
      const [x, y] = project(i, s.n);
      c.fillStyle = "#263e51";
      c.fillRect((x * w) / 100 - d * 0.47, (y * h) / 100 - d * 0.4, d * 0.94, d * 0.8);
    }
    s.wires.forEach((line, j) => {
      c.beginPath();
      line.forEach((k) => {
        const [x, y] = project(k, s.n);
        c.lineTo((x * w) / 100, (y * h) / 100);
      });
      c.strokeStyle = colors[j];
      c.lineWidth = 8;
      c.stroke();
    });
    const [x, y] = project(position(s), s.n);
    c.fillStyle = "#ff892e";
    c.fillRect((x * w) / 100 - 16, (y * h) / 100 - 28, 32, 56);
  };
}
