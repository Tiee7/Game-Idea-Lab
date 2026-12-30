import * as T from "../vendor/three.module.min.js";
import { batch, texture } from "../three-shapes.js";
import { ports } from "./game.js";
const PI = Math.PI,
  tau = 2 * PI;
const at = (k) => (k - 3.5) * 1.36,
  depth = (r) => (r - 1) * 4.03;
const alloys = new T.MeshStandardMaterial({ roughness: 0.71, metalness: 0.18 }),
  lit = new T.MeshBasicMaterial();
const cyl = new T.CylinderGeometry(0.5, 0.5, 1, 14),
  torus = new T.TorusGeometry(0.5, 0.125, 8, 24),
  rock = new T.DodecahedronGeometry();
const black = 0x112936,
  white = 0xf2efdb,
  bright = 0xffb124,
  red = 0xed3e21,
  seaGreen = 0x0a766f;
const paint = [0x039a9f, 0xe55e2a, 0x3466a4];
function rng(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
function surface(port) {
  const random = rng(4538 + port);
  return texture(1600, 1600, (c, w, h) => {
    const g = c.createLinearGradient(0, h, w, 0);
    [
      ["#11616f", "#088986", "#52d3ba"],
      ["#183c60", "#10769a", "#68eae7"],
      ["#2f2658", "#3c6397", "#e69080"],
    ][port].forEach((v, i) => g.addColorStop(i * 0.5, v));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      const x = random() * w,
        y = random() * h,
        scale = random();
      c.fillStyle = i % 2 ? "#0347591a" : "#bcffff0f";
      c.beginPath();
      c.ellipse(x, y, 50 * scale, 19 * scale, -0.4, 0, tau);
      c.fill();
    }
    for (let j = 0; j < 43000; j++) {
      const x = random() * w,
        y = random() * h,
        p = Math.sin(x * 0.019 + y * 0.006) + Math.cos(y * 0.13 + x * 0.03);
      const light = 1 - Math.abs(w - x - y * 0.7) / 240;
      c.strokeStyle =
        light > 0.34 && p > 0.44 ? "#f4fff9ae" : p > 1.3 ? "#edfffdaa" : p > 0 ? "#feffff2c" : "#0028432e";
      c.lineWidth = 0.4 + random() * 1.8;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 6, y - 4, x + 12 * random() + 2, y - 2);
      c.stroke();
    }
    for (let r = 0; r < 3; r++) {
      const y = 800 + depth(r) * 80;
      for (let k = 0; k < 1800; k++) {
        const x = 800 + (random() - 0.5) * 890,
          v = y + (random() < 0.5 ? -1 : 1) * (70 + random() ** 3 * 45);
        c.fillStyle = k % 3 ? "#c7fffd5e" : "#ffffffe5";
        c.fillRect(x, v, random() * 6 + 1, random() * 2 + 1);
      }
    }
  });
}
function equipment(scene, port) {
  const b = batch(scene),
    m = alloys;
  const box = (...a) => b.box(m, ...a),
    rod = (...a) => b.rod(m, ...a);
  const barrel = (color, x, y, z, d, h) => b.add(cyl, m, color, [x, y, z], [d, h, d]);
  const rand = rng(3947);
  // Three independent pontoon islands, with exposed chain return rails.
  for (let r = 0; r < 3; r++) {
    const z = depth(r),
      [crane, fault] = ports[port].tracks[r];
    box(black, 0, 0.19, z, 11.44, 0.43, 2.02);
    box(0x4b7380, 0, 0.43, z, 11.35, 0.2, 2);
    box(white, 0, 0.54, z, 11.27, 0.064, 1.94);
    for (const side of [-1, 1]) {
      box(black, 0, 0.58, z + side * 0.59, 11.3, 0.09, 0.19);
      box(0x96aaab, 0, 0.63, z + side * 0.59, 11.32, 0.09, 0.072);
      box(black, 0, 0.56, z + side * 0.92, 11.4, 0.07, 0.06);
      for (let j = -5.45; j <= 5.52; j += 0.39)
        box(j > 0 ? bright : red, j, 0.584, z + side * 0.81, 0.19, 0.03, 0.12, [0, -0.42, 0]);
      for (let k = -5; k <= 5; k += 1) {
        box(seaGreen, k, 0.29, z + side * 1.02, 0.55, 0.13, 0.095);
        b.add(torus, m, black, [k + 0.27, 0.29, z + side * 1.055], [0.32, 0.32, 0.28]);
      }
      for (const q of [-1, 1]) {
        const x = q * 5.6;
        barrel(black, x, 0.5, z + side * 0.82, 0.26, 0.27);
        barrel(white, x, 0.66, z + side * 0.82, 0.24, 0.13);
        barrel(red, x, 0.75, z + side * 0.82, 0.09, 0.08);
      }
    }
    for (let j = 0; j < 8; j++) {
      const x = at(j),
        col = j === fault ? red : j === crane ? bright : 0x6f8b8b;
      box(col, x, 0.586, z, 1.3, 0.08, 1.07);
      box(black, x, 0.641, z, 1.22, 0.026, 0.96);
      for (let i = 0; i < 6; i++)
        box(j === fault ? 0x690f22 : 0x324756, x - 0.49 + i * 0.195, 0.672, z, 0.135, 0.053, 0.8);
      for (const s of [-1, 1]) box(col, x + s * 0.61, 0.667, z, 0.052, 0.063, 0.99);
      if (j === fault) {
        for (const s of [-1, 1]) b.box(lit, 0xff4f3f, x, 0.72, z, 1.23, 0.083, 0.16, [0, s * 0.73, 0]);
        for (const s of [-1, 1]) b.box(lit, 0xfd473e, x, 0.74, z + s * 0.56, 1.13, 0.12, 0.09);
      }
    }
    const x = at(crane);
    for (const side of [-1, 1]) {
      const a = x + side * 0.68;
      for (const q of [-1, 1]) {
        box(bright, a, 1.35, z + q * 0.8, 0.133, 1.62, 0.135);
        box(black, a, 0.84, z + q * 0.8, 0.15, 0.42, 0.16);
        box(white, a, 1.98, z + q * 0.8, 0.15, 0.16, 0.15);
      }
      rod(bright, [a, 0.89, z - 0.8], [a, 2, z + 0.8], 0.073);
      rod(bright, [a, 0.89, z + 0.8], [a, 2, z - 0.8], 0.073);
      box(bright, a, 2.18, z, 0.155, 0.165, 2.11);
      box(black, x, 2.1, z + side * 0.83, 1.51, 0.17, 0.142);
      box(bright, x, 2.09, z + side * 0.83, 1.45, 0.104, 0.15);
    }
    box(bright, x, 2.27, z, 1.8, 0.18, 0.32);
    box(black, x, 2.28, z, 0.39, 0.29, 0.38);
    for (const q of [-1, 1]) rod(black, [x + q * 0.16, 2.22, z], [x, 1.72, z], 0.026);
    b.add(torus, m, bright, [x, 1.69, z], [0.19, 0.23, 0.21]);
    for (const s of [-1, 1])
      b.box(lit, 0xffce4a, x, 0.718, z + s * 0.29, 0.7, 0.05, 0.11, [0, s * 0.55, 0]);
  }
  // The coast is physically separate from the playable rails.
  function quay(x, z, w, d) {
    for (let j = 0; j < 37; j++) {
      const t = rand() * tau,
        s = 0.25 + rand() * 0.5;
      b.add(
        rock,
        m,
        j % 2 ? 0x47707b : 0x284659,
        [x + Math.cos(t) * w * 0.51, 0, z + Math.sin(t) * d * 0.5],
        [s, s * 0.59, s],
        [rand(), rand(), rand()],
      );
    }
    box(black, x, 0.23, z, w, 0.5, d);
    box(0xcac4ad, x, 0.49, z, w, 0.14, d);
    box(0x70858a, x, 0.58, z, w - 0.14, 0.06, d - 0.2);
  }
  function tanks(x, z, rows) {
    for (let i = 0; i < rows; i++) {
      const a = x + i * 1.03;
      barrel(white, a, 1.07, z, 0.91, 1);
      barrel(seaGreen, a, 0.97, z, 0.93, 0.21);
      barrel(black, a, 1.59, z, 0.95, 0.08);
      barrel(white, a, 1.66, z, 0.82, 0.06);
      barrel(seaGreen, a, 1.7, z, 0.3, 0.05);
      for (let j = 0; j < 4; j++) box(bright, a, 1.08 + j * 0.16, z + 0.46, 0.26, 0.026, 0.06);
      rod(0x557883, [a, 1.65, z], [a, 0.71, z + 1.4], 0.085, true);
    }
  }
  function depot(x, z, h) {
    box(white, x, 0.6 + h / 2, z, 1.7, h, 1.46);
    box(black, x, 0.63 + h, z, 1.87, 0.15, 1.58);
    box(0x768797, x, 0.71 + h, z, 1.73, 0.11, 1.46);
    for (let i = 0; i < 5; i++) box(black, x - 0.61 + i * 0.302, 0.18 + h, z + 0.74, 0.25, 0.37, 0.064);
    for (let i = 0; i < 3; i++) box(white, x - 0.38 + i * 0.36, 0.87 + h, z, 0.31, 0.24, 0.38);
    rod(black, [x + 0.66, 0.6 + h, z], [x + 0.66, h + 1.71, z], 0.043);
    barrel(red, x + 0.66, h + 1.73, z, 0.13, 0.12);
  }
  function crane(x, z) {
    barrel(bright, x, 1.38, z, 0.49, 1.72);
    barrel(black, x, 2.15, z, 0.64, 0.28);
    box(bright, x, 2.39, z, 0.73, 0.25, 0.65);
    for (const s of [-1, 1]) {
      rod(bright, [x, 2.39, z + s * 0.27], [x + 2.5, 4, z + s * 0.13], 0.104);
      rod(black, [x - 0.64, 2.97, z + s * 0.16], [x + 2.5, 4, z + s * 0.13], 0.03);
      rod(bright, [x - 0.64, 2.97, z + s * 0.16], [x + 0.15, 2.3, z + s * 0.16], 0.13);
    }
    box(black, x - 0.51, 2.36, z, 0.4, 0.57, 0.63);
    rod(black, [x + 2.5, 4, z], [x + 2.5, 1.96, z], 0.034);
    barrel(bright, x + 2.5, 1.96, z, 0.18, 0.18);
  }
  quay(-3.3, -7.81, 10, 2.26);
  depot(-4, -7.8, 1.15);
  depot(-6.15, -7.83, 1.77);
  tanks(-2.33, -7.74, 4);
  quay(6.94, -6.42, 3.04, 4);
  depot(6.61, -7.27, 1.93);
  tanks(6.36, -5.64, 2);
  quay(-7.76, -1.42, 1.67, 3.3);
  tanks(-7.9, -2.1, 1);
  crane(-7.77, -0.89);
  quay(-5.9, 6.94, 5.8, 1.56);
  depot(-6.56, 6.91, 0.93);
  crane(-5.3, 8.75);
  quay(6.44, 7.69, 6.07, 2.49);
  tanks(4.13, 7.36, 3);
  depot(7.32, 7.53, 1.6);
  for (const [x, z] of [
    [-6.8, 2.2],
    [2.8, -6.4],
    [7.43, 2.55],
    [1.6, 6.24],
  ]) {
    barrel(black, x, 0.13, z, 0.4, 0.27);
    barrel(red, x, 0.33, z, 0.27, 0.2);
    barrel(white, x, 0.5, z, 0.18, 0.16);
    rod(black, [x, 0.46, z], [x, 0.84, z], 0.04);
    b.add(torus, m, white, [x, 0.022, z], [0.52, 0.54, 0.09], [PI / 2, 0, 0]);
  }
  for (const [x, z, side] of [
    [-3, -2.5, 1],
    [4.7, 1.99, -1],
    [-1.43, 5.8, -1],
    [3.21, -7.2, 1],
  ]) {
    box(black, x, 0.15, z, 1.34, 0.27, 0.61);
    box(red, x, 0.31, z, 1.3, 0.06, 0.58);
    for (const q of [-1, 1])
      box(white, x + 0.56 * side, 0.25, z + q * 0.16, 0.47, 0.15, 0.34, [0, q * 0.39 * side, 0]);
    box(white, x, 0.48, z, 0.56, 0.34, 0.39);
    box(black, x, 0.51, z, 0.57, 0.15, 0.414);
    box(white, x, 0.67, z, 0.65, 0.07, 0.46);
    barrel(black, x - 0.38 * side, 0.54, z, 0.13, 0.51);
    rod(black, [x, 0.6, z], [x, 1.03, z], 0.026);
    for (let j = 0; j < 32; j++)
      box(
        0xb9fff0,
        x - (0.76 + rand() * 1.2) * side,
        0.024,
        z + (rand() - 0.5) * 0.47,
        rand() * 0.49,
        0.012,
        0.034,
      );
  }
  b.finish();
}
function freight(scene, row) {
  const root = new T.Group(),
    b = batch(root),
    m = alloys,
    col = paint[row];
  b.box(m, col, 0, 0.36, 0, 1.04, 0.71, 0.88);
  for (let i = -4; i <= 4; i++) {
    b.box(m, col, i * 0.109, 0.73, 0, 0.043, 0.047, 0.84);
    b.box(m, col, i * 0.109, 0.37, 0.45, 0.044, 0.56, 0.061);
  }
  for (const q of [-1, 1]) {
    b.box(m, white, q * 0.43, 0.745, 0, 0.06, 0.04, 0.65);
    b.box(m, black, q * 0.53, 0.37, 0, 0.035, 0.55, 0.77);
    b.box(m, white, q * 0.56, 0.37, 0, 0.047, 0.53, 0.036);
  }
  b.box(m, white, 0.23, 0.47, 0.49, 0.32, 0.17, 0.03);
  b.finish();
  scene.add(root);
  return root;
}
export function harbor(canvas) {
  const camera = new T.OrthographicCamera(-8.1, 8.1, 5.23, -5.23, 0.1, 100);
  camera.position.set(3.8, 25, 21);
  camera.lookAt(0, 0.64, 0);
  camera.updateMatrixWorld();
  function project(r, x) {
    const p = new T.Vector3(x, 0.62, depth(r)).project(camera);
    return [(1 + p.x) * 0.5, (1 - p.y) * 0.5];
  }
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) {
    canvas.dataset.renderer = "canvas";
    return { project, render: plan(canvas, project) };
  }
  canvas.dataset.renderer = "three";
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
  const width = Math.min(1350, Math.max(720, Math.round(canvas.clientWidth * 1.48)));
  renderer.setSize(width, Math.round(width / 1.55), false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    water = new T.Mesh(new T.PlaneGeometry(20, 20), new T.MeshBasicMaterial());
  water.rotation.x = -PI / 2;
  scene.add(water);
  const sky = new T.HemisphereLight(0xfffdf5, 0x81b7d1, 1.58);
  const sun = new T.DirectionalLight(0xffe6c3, 2.39);
  sun.position.set(6, 10, -3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 0.3, far: 31 });
  sun.shadow.normalBias = 0.013;
  sun.shadow.bias = -0.0002;
  scene.add(sun, sky);
  const yard = new T.Group();
  scene.add(yard);
  const containers = Array.from({ length: 3 }, (_, i) =>
    Array.from({ length: 4 }, () => freight(scene, i)),
  );
  const shields = Array.from({ length: 3 }, () => {
    const q = new T.Mesh(
      new T.BoxGeometry(1.31, 0.13, 1.19),
      new T.MeshStandardMaterial({ color: 0x37ffd6, emissive: 0x22b879 }),
    );
    scene.add(q);
    return q;
  });
  let port = -1;
  canvas.addEventListener("webglcontextrestored", () => renderer.render(scene, camera));
  function render(s, offsets = s.slots) {
    if (s.port !== port) {
      port = s.port;
      water.material.map?.dispose();
      water.material.map = surface(port);
      for (const item of yard.children) item.dispose();
      yard.clear();
      equipment(yard, port);
    }
    for (let r = 0; r < 3; r++) {
      const q = shields[r];
      q.visible = s.shield;
      q.position.set(at(ports[port].tracks[r][1]), 0.81, depth(r));
      containers[r].forEach((box, i) => {
        const k = offsets[r][i];
        box.visible = k !== undefined;
        if (box.visible) {
          box.position.set(at(k), 0.74, depth(r));
          box.scale.setScalar(Math.min(1, Math.max(0.02, 2 * Math.min(k + 0.5, 7.5 - k))));
        }
      });
    }
    renderer.render(scene, camera);
  }
  return { render, project };
}
function plan(canvas, project) {
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  return (s, slots = s.slots) => {
    c.fillStyle = "#00596b";
    c.fillRect(0, 0, w, h);
    for (let r = 0; r < 3; r++) {
      const [dock, hole] = ports[s.port].tracks[r];
      c.fillStyle = "#122d3b";
      for (let k = 0; k < 8; k++) {
        let [x, y] = project(r, at(k));
        x *= w;
        y *= h;
        c.fillStyle = k === dock ? "#ffd14c" : k === hole ? (s.shield ? "#63e5bf" : "#f2362a") : "#426173";
        c.fillRect(x - 37, y - 36, 74, 72);
        c.fillStyle = "#122d3b";
        c.font = "bold 36px system-ui";
        c.textAlign = "center";
        c.fillText(k === dock ? "↓" : k === hole ? "×" : "", x, y + 12);
      }
      for (const k of slots[r]) {
        const [x, y] = project(r, at(k));
        c.fillStyle = "#f4fbff";
        c.fillRect(x * w - 27, y * h - 31, 54, 50);
        c.fillStyle = "#24526e";
        for (let i = -2; i <= 2; i++) c.fillRect(x * w + 9 * i - 2, y * h - 25, 4, 38);
      }
    }
  };
}
