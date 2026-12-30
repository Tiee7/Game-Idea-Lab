import * as T from "../vendor/three.module.min.js";
import { batch, texture } from "../three-shapes.js";
import { indices, neighbors, cases, label, lock, jump, blocked } from "./game.js";

// Orthographic projection keeps the machine sockets aligned with the keyboard
// grid. The top and left margins are engraved with the factory order totals.
const w = 7,
  h = 6.46,
  tilt = 0.912;
const x = (i) => ((i % 5) - 2) * 1.145 + 0.31;
const z = (i) => (Math.floor(i / 5) - 2) * 1.145 + 0.29;
export const position = (i) => [0.5 + x(i) / w, 0.5 + (z(i) * tilt) / h];
const black = 0x11181c,
  iron = 0x34414b,
  silver = 0xa7a9a2;
const brass = 0xc5813a,
  copper = 0xef8734,
  yellow = 0xffc858,
  red = 0xe5422f;
const glow = 0x72ffe3;
const pi = Math.PI;
const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 20);
const nut = new T.CylinderGeometry(0.5, 0.5, 1, 6);
const wheel = new T.TorusGeometry(0.5, 0.072, 6, 30);
const flat = new T.MeshBasicMaterial();

function scratched(c, w, h) {
  let n = 53111;
  const rand = () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
  const f = c.getImageData(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    const strip = rand() * 16;
    for (let x = 0; x < w; x++) {
      const offset = (y * w + x) * 4,
        b = 164 + rand() * 73 + strip;
      f.data.set([b, b, b, 255], offset);
    }
  }
  c.putImageData(f, 0, 0);
  for (let k = 0; k < 240; k++) {
    const a = rand() * w,
      b = rand() * h;
    c.strokeStyle = k % 2 ? "#ffffff77" : "#00000031";
    c.lineWidth = 0.23 + 0.64 * rand();
    c.beginPath();
    c.moveTo(a, b);
    c.lineTo(a + rand() * 51, b + rand() * 13);
    c.stroke();
  }
  c.strokeStyle = "#ffffffb5";
  c.lineWidth = 4;
  c.strokeRect(1, 1, w - 2, h - 2);
  c.strokeStyle = "#0e192777";
  c.lineWidth = 1;
  c.strokeRect(4, 4, w - 8, h - 8);
}

function factory(scene) {
  const worn = new T.MeshPhongMaterial({
    map: texture(256, 256, scratched),
    specular: 0x202226,
    shininess: 38,
  });
  const hard = new T.MeshPhongMaterial({ specular: 0x575153, shininess: 46 });
  function kit(group) {
    const { box, rod, add, finish } = batch(group, flat);
    const roller = (m, c, u, y, v, r, height, shape = cylinder) =>
      add(shape, m, c, [u, y, v], [r, height, r]);
    const torus = (m, c, u, y, v, r) => add(wheel, m, c, [u, y, v], [r, r, r], [-pi / 2, 0, 0]);
    return { box, rod, roller, torus, finish };
  }
  const { box, roller, torus, finish } = kit(scene);
  box(worn, black, 0, -0.58, 0, 7.4, 0.51, 7.8);
  box(worn, 0x394145, 0, -0.307, 0, 6.79, 0.15, 6.78);
  box(worn, 0x202528, 0, -0.195, 0, 6.65, 0.093, 6.64);
  for (const side of [-1, 1]) {
    box(hard, brass, 3.316 * side, -0.119, 0, 0.014, 0.025, 6.66);
    box(hard, brass, 0, -0.119, 3.32 * side, 6.625, 0.025, 0.017);
    for (let i = 0; i < 11; i++)
      for (const [a, b] of [
        [3.41 * side, -2.95 + i * 0.59],
        [-2.95 + i * 0.59, 3.453 * side],
      ]) {
        roller(hard, silver, a, -0.27, b, 0.075, 0.097, nut);
        box(worn, black, a, -0.22, b, 0.042, 0.012, 0.014, [0, i * 0.51, 0]);
      }
  }
  for (let j = 0; j < 15; j++) {
    box(worn, j % 2 ? 0x77828b : yellow, -3.16 + 0.039 * j, -0.13, -2.57, 0.025, 0.04, 0.112, [0, 0.22, 0]);
  }
  for (const i of indices) {
    const a = x(i),
      b = z(i);
    box(worn, 0x050c12, a, -0.093, b, 1.112, 0.103, 1.112);
    box(worn, 0x47525a, a, -0.036, b, 1.076, 0.079, 1.076);
    box(worn, 0x212d35, a, -0.005, b, 1.015, 0.044, 1.017);
    for (const dx of [-0.451, 0.451])
      for (const dz of [-0.451, 0.451]) {
        roller(hard, 0x0a1013, a + dx, 0.019, b + dz, 0.083, 0.015);
        roller(hard, 0x7a8180, a + dx, 0.036, b + dz, 0.054, 0.025, nut);
        box(hard, 0x212424, a + dx, 0.05, b + dz, 0.042, 0.001, 0.014, [0, i * 0.41, 0]);
      }
    roller(worn, iron, a, 0.022, b, 0.69, 0.023);
    roller(worn, 0x12191e, a, 0.036, b, 0.61, 0.029, nut);
    torus(hard, 0x55636a, a, 0.049, b, 0.483);
    for (let j = 0; j < 7; j++) {
      const v = 0.051 * (j - 3);
      box(hard, 0x29343d, a, 0.063, b + v, 0.36 - v * v * 4, 0.011, 0.016);
    }
    for (const d of [-1, 1])
      for (let j = 0; j < 5; j++) {
        box(hard, black, a + d * 0.395, 0.026, b + 0.057 * (j - 2), 0.029, 0.013, 0.03);
      }
  }
  finish();
  const parts = new T.Group();
  scene.add(parts);

  function next(s) {
    for (const mesh of [...parts.children]) {
      parts.remove(mesh);
      mesh.dispose();
    }
    const { box, rod, roller, torus, finish } = kit(parts);
    for (const i of indices) {
      const a = x(i),
        b = z(i);
      if (s.pipes.includes(i)) {
        // Raised pump housing, braced flanges and luminous pressure meter.
        const fixed = cases[s.index].fixed.includes(label(i));
        const housing = fixed ? 0xe3ccb0 : 0xb8c4bc;
        roller(hard, black, a, 0.066, b, 0.945, 0.056, nut);
        roller(worn, iron, a, 0.12, b, 0.923, 0.112, nut);
        roller(worn, housing, a, 0.228, b, 0.792, 0.167);
        torus(hard, brass, a, 0.296, b, 0.748);
        roller(hard, black, a, 0.319, b, 0.68, 0.056);
        torus(hard, fixed ? 0xe9ad55 : silver, a, 0.36, b, 0.588);
        roller(hard, 0x142931, a, 0.368, b, 0.45, 0.045);
        for (let j = 0; j < 9; j++) {
          const ang = (j * pi * 2) / 9;
          const u = a + 0.145 * Math.sin(ang),
            v = b + 0.145 * Math.cos(ang);
          box(hard, silver, u, 0.401, v, 0.055, 0.031, 0.116, [0, ang + 0.41, 0]);
        }
        roller(hard, brass, a, 0.42, b, 0.168, 0.062, nut);
        roller(flat, glow, a, 0.456, b, 0.086, 0.023);
        for (const d of [-1, 1]) {
          box(worn, iron, a + 0.343 * d, 0.22, b - 0.267, 0.119, 0.13, 0.18);
          roller(worn, silver, a + 0.352 * d, 0.3, b - 0.263, 0.069, 0.054, nut);
          box(worn, black, a + 0.17 * d, 0.199, b + 0.355, 0.151, 0.08, 0.068);
          box(flat, glow, a + 0.17 * d, 0.216, b + 0.401, 0.097, 0.032, 0.023);
        }
        if (fixed) {
          for (const d of [-1, 1]) {
            const xx = a + 0.349 * d;
            roller(worn, black, xx, 0.231, b - 0.342, 0.188, 0.405);
            for (const t of [0.12, 0.27, 0.39]) roller(hard, brass, xx, t, b - 0.342, 0.196, 0.042);
            roller(flat, yellow, xx, 0.43, b - 0.342, 0.12, 0.016);
          }
        }
        for (const j of neighbors(i)) {
          if (j < i || !s.pipes.includes(j)) continue;
          const u = x(j),
            v = z(j),
            dx = u - a,
            dz = v - b;
          const p = (t, y = 0.207) => [a + dx * t, y, b + dz * t];
          rod(hard, 0x512e18, p(0.25), p(0.75), 0.3, true);
          rod(hard, copper, p(0.29, 0.247), p(0.71, 0.247), 0.236, true);
          for (const t of [0.35, 0.62]) rod(hard, housing, p(t, 0.24), p(t + 0.043, 0.24), 0.305, true);
          rod(flat, glow, p(0.342, 0.407), p(0.658, 0.407), 0.049);
        }
      } else if (s.seals.includes(i)) {
        // A tamper-evident strip fastened to a steel cartridge.
        box(worn, 0x321f23, a, 0.12, b, 0.858, 0.228, 0.751);
        box(worn, red, a, 0.25, b, 0.806, 0.142, 0.721);
        for (const d of [-0.326, 0.326]) {
          box(hard, brass, a + d, 0.332, b, 0.034, 0.042, 0.677);
          for (const dz of [-0.27, 0.27]) roller(hard, silver, a + d, 0.356, b + dz, 0.07, 0.03, nut);
        }
        box(worn, 0x712520, a, 0.327, b, 0.497, 0.053, 0.549);
        for (let j = 0; j < 4; j++)
          box(flat, 0xffbd70, a + (j - 1.5) * 0.111, 0.36, b + 0.212, 0.044, 0.022, 0.099, [0, -0.4, 0]);
      } else if (s.status === "build" && lock(s) === i) {
        for (const a1 of [-pi / 4, pi / 4]) {
          box(worn, black, a, 0.078, b, 0.124, 0.082, 1.14, [0, a1, 0]);
          for (let j = -3; j <= 3; j += 2)
            box(
              flat,
              0xff5a38,
              a + 0.117 * j * Math.sin(a1),
              0.124,
              b + 0.117 * j * Math.cos(a1),
              0.103,
              0.017,
              0.126,
              [0, a1, 0],
            );
        }
      } else if (!blocked(s, i)) {
        const free = jump(s, i);
        for (const dx of [-1, 1])
          for (const dz of [-1, 1]) {
            const col = free ? yellow : 0x98aca9;
            box(flat, col, a + dx * 0.276, 0.082, b + dz * 0.334, 0.131, 0.019, 0.019);
            box(flat, col, a + dx * 0.334, 0.082, b + dz * 0.276, 0.019, 0.019, 0.131);
          }
        if (free) torus(flat, yellow, a, 0.078, b, 0.49);
      }
    }
    finish();
  }
  return next;
}

// Software fallback preserves the precise row, column and jump targets.
function plan(canvas) {
  const c = canvas.getContext("2d");
  return (s) => {
    c.setTransform(canvas.width / w, 0, 0, canvas.height / h, canvas.width * 0.5, canvas.height * 0.5);
    c.fillStyle = "#181f24";
    c.fillRect(-w / 2, -h / 2, w, h);
    for (const i of indices) {
      const a = x(i),
        b = z(i) * tilt;
      c.fillStyle = s.pipes.includes(i) ? "#54482e" : s.seals.includes(i) ? "#a83326" : "#303d46";
      c.fillRect(a - 0.54, b - 0.49, 1.08, 0.98);
      c.beginPath();
      c.arc(a, b, 0.344, 0, pi * 2);
      c.fillStyle = s.pipes.includes(i) ? "#b68946" : "#13212a";
      c.fill();
      c.lineWidth = 0.049;
      c.strokeStyle = s.pipes.includes(i) ? "#6dffef" : "#657d87";
      c.stroke();
      if (s.pipes.includes(i)) {
        for (const j of neighbors(i))
          if (j < i && s.pipes.includes(j)) {
            c.strokeStyle = "#fdb75a";
            c.lineWidth = 0.14;
            c.beginPath();
            c.moveTo(a, b);
            c.lineTo(x(j), z(j) * tilt);
            c.stroke();
          }
      } else if (lock(s) === i && !s.seals.includes(i)) {
        c.beginPath();
        c.moveTo(a - 0.3, b - 0.3);
        c.lineTo(a + 0.3, b + 0.3);
        c.moveTo(a + 0.3, b - 0.3);
        c.lineTo(a - 0.3, b + 0.3);
        c.strokeStyle = "#ee643e";
        c.stroke();
      }
    }
  };
}
export function factoryView(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!gl) {
    canvas.dataset.renderer = "canvas";
    return plan(canvas);
  }
  canvas.dataset.renderer = "three";
  const web = new T.WebGLRenderer({ canvas, context: gl, antialias: true });

  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.1, 60);
  camera.position.set(0, 20 * tilt, 20 * Math.sqrt(1 - tilt * tilt));
  camera.lookAt(0, 0, 0);
  const key = new T.DirectionalLight(0xffecd4, 2.72);
  key.position.set(-4.8, 7, -1.25);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { top: 5, bottom: -5, left: -5, right: 5, near: 0.3, far: 20 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.012;
  const rim = new T.DirectionalLight(0x83c4ff, 1.07);
  rim.position.set(2, 1, 3);
  scene.add(key, rim, new T.HemisphereLight(0xc0dcff, 0xd1a179, 1.04));
  web.shadowMap.enabled = true;
  web.shadowMap.type = T.PCFShadowMap;
  const change = factory(scene);
  canvas.addEventListener("webglcontextrestored", () => web.render(scene, camera));
  return (s) => {
    // Draw on a turn, not on a timer. Cap the off-screen buffer on narrow displays.
    const size = Math.round(Math.min(1050, Math.max(420, canvas.clientWidth * Math.min(2, Math.max(1.6, devicePixelRatio)))));
    if (canvas.width !== size) web.setSize(size, Math.round(size * h / w), false);
    change(s);
    web.render(scene, camera);
  };
}
