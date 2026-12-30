import * as T from "../vendor/three.module.min.js";
import { batch, texture, halo } from "../three-shapes.js";
import { stations } from "./game.js";
const PI = Math.PI,
  tau = 2 * PI;
const { sin, cos } = Math;
const steel = new T.MeshStandardMaterial({ metalness: 0.27, roughness: 0.73 }),
  lit = new T.MeshBasicMaterial();
const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 30),
  ring = new T.TorusGeometry(0.5, 0.03, 8, 56),
  bead = new T.SphereGeometry(0.5, 20, 15);
const ink = 0x191b19,
  brass = 0xae7c3f,
  gilt = 0xe3ba78,
  olive = 0x485041,
  ivory = 0xf9e4b4;
const mapX = -3.64,
  mapW = 9.47,
  mapH = 8.25;
const place = ({ x, y }) => [mapX + (x / 100 - 0.5) * mapW, (0.5 - y / 100) * mapH];
function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function finish(c, w, h, shade, count) {
  const rand = rng(79);
  c.fillStyle = shade;
  for (let i = 0; i < count; i++) c.fillRect(rand() * w, rand() * h, rand() * 2 + 1, rand() * 2 + 0.5);
}
function wood() {
  const rnd = rng(713);
  return texture(1536, 1024, (c, w, h) => {
    c.fillStyle = "#683e2a";
    c.fillRect(0, 0, w, h);
    for (let j = 0; j < 2900; j++) {
      const y = rnd() * h,
        d = rnd();
      c.strokeStyle = d > 0.6 ? "#31180955" : "#dc8d4522";
      c.lineWidth = 0.41 + 2.1 * rnd();
      c.beginPath();
      for (let i = 0; i <= w; i += 8)
        c.lineTo(i, y + 7 * sin(i * 0.006 + y * 0.04) + 12 * sin(i * 0.002 + y * 0.02) + rnd() * 1.4);
      c.stroke();
    }
    for (let i = 0; i < 7; i++) {
      c.fillStyle = "#230f09c9";
      c.fillRect(0, (i * h) / 7, w, 6);
      c.fillStyle = "#cf8e5072";
      c.fillRect(0, (i * h) / 7 + 5, w, 3);
    }
    finish(c, w, h, "#301d1033", 76000);
  });
}
function chart() {
  const rnd = rng(71);
  return texture(1024, 900, (c, w, h) => {
    const paper = c.createRadialGradient(570, 430, 100, 550, 460, 700);
    paper.addColorStop(0, "#f8eac5");
    paper.addColorStop(0.79, "#e1c99c");
    paper.addColorStop(1, "#ab8761");
    c.fillStyle = paper;
    c.fillRect(0, 0, w, h);
    for (let j = 0; j < 21; j++) {
      const x = rnd() * w,
        y = rnd() * h;
      for (let k = 0; k < 16; k++) {
        c.beginPath();
        for (let p = 0; p <= 100; p++) {
          const t = (p / 100) * tau,
            r = (13 + k * 8) * (1 + 0.17 * sin(3 * t) + 0.13 * cos(t * 7 + x) + 0.057 * cos(t * 13 + y));
          c.lineTo(x + cos(t) * r * 1.48, y + sin(t) * r);
        }
        c.strokeStyle = k % 4 ? "#936f3c63" : "#52473298";
        c.lineWidth = k % 4 ? 0.9 : 1.7;
        c.stroke();
        if (k === 13) {
          c.fillStyle = "#6f744e33";
          c.fill();
        }
      }
    }
    for (let j = 0; j < 2; j++) {
      c.beginPath();
      for (let y = -20; y < h + 20; y += 3)
        c.lineTo(490 + sin(y * 0.007) * 130 + sin(y * 0.027) * 32 + 15 * cos(y * 0.062), y);
      c.strokeStyle = j ? "#70a3a8" : "#53767b";
      c.lineWidth = j ? 21 : 27;
      c.stroke();
    }
    c.strokeStyle = "#5356415e";
    c.lineWidth = 1;
    for (let i = 0; i < 18; i++) {
      c.beginPath();
      c.moveTo(i * 64, 0);
      c.lineTo(i * 64, h);
      c.moveTo(0, i * 64);
      c.lineTo(w, i * 64);
      c.stroke();
    }
    for (let i = 0; i < 2; i++) {
      c.lineWidth = i ? 1 : 3;
      c.strokeStyle = "#694b2b";
      c.strokeRect(17 + i * 8, 17 + i * 8, w - 34 - i * 16, h - 34 - i * 16);
    }
    c.fillStyle = "#6a382d";
    c.font = "700 27px monospace";
    c.fillText("ZONE  17    /    1 : 25 000", 55, 68);
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? "#473d30" : "#fff5d7";
      c.fillRect(56 + i * 36, 89, 36, 9);
    }
    c.save();
    c.translate(895, 121);
    for (let j = 0; j < 8; j++) {
      c.rotate(PI / 4);
      c.fillStyle = "#65432a";
      c.beginPath();
      c.moveTo(0, j % 2 ? -48 : -74);
      c.lineTo(10, 7);
      c.lineTo(0, 0);
      c.fill();
    }
    c.restore();
    for (const a of stations) {
      for (const dest of a.next) {
        const b = stations[dest];
        c.beginPath();
        c.moveTo((a.x * w) / 100, (a.y * h) / 100);
        c.lineTo((b.x * w) / 100, (b.y * h) / 100);
        c.strokeStyle = "#493120a1";
        c.setLineDash([10, 8]);
        c.lineWidth = 5;
        c.stroke();
      }
    }
    finish(c, w, h, "#42210c20", 61000);
  });
}
function face() {
  return texture(720, 1130, (c, w, h) => {
    c.fillStyle = "#646449";
    c.fillRect(0, 0, w, h);
    const rnd = rng(2017);
    finish(c, w, h, "#25241666", 104000);
    for (let j = 0; j < 740; j++) {
      const x = rnd() * w,
        y = rnd() * h;
      c.strokeStyle = "#fae8b333";
      c.lineWidth = rnd() * 1.8;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + rnd() * 24, y - rnd() * 12);
      c.stroke();
    }
    c.strokeStyle = "#e8d8a8";
    c.lineWidth = 2;
    c.strokeRect(26, 28, w - 52, h - 56);
    c.fillStyle = "#edd7a1";
    c.font = "bold 26px monospace";
    c.fillText("TRANSCEIVER   /   R-17", 168, 83);
    c.fillText("BAND", 103, 1010);
    c.fillText("GAIN", 547, 1010);
    c.fillStyle = "#242921";
    c.fillRect(219, 920, 282, 85);
    c.fillStyle = "#e2ca92";
    c.font = "bold 41px monospace";
    c.fillText("RX · 07", 274, 978);
  });
}
function tableau(root) {
  const b = batch(root);
  const disk = (x, y, z, d, h, col, m = steel) =>
    b.add(cylinder, m, col, [x, y, z], [d, h, d], [PI / 2, 0, 0]);
  const box = (...q) => b.box(steel, ...q);
  function plane(x, y, z, w, h, map) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, roughness: 0.91 }));
    m.position.set(x, y, z);
    m.receiveShadow = true;
    root.add(m);
  }
  plane(0, 0, -0.45, 23, 16, wood());
  box(0x583729, mapX, -0.12, -0.34, 9.84, 8.58, 0.13, [0, 0, 0.047]);
  box(0xa6895a, mapX, 0.02, -0.21, 9.69, 8.39, 0.13, [0, 0, 0.018]);
  plane(mapX, 0, -0.08, mapW, mapH, chart());
  for (const x of [-8.09, 0.77]) for (const y of [-3.84, 3.84]) disk(x, y, 0.018, 0.18, 0.11, brass);
  const x = 4.91;
  box(ink, x, -0.11, 0.04, 6.48, 10.18, 0.89);
  box(0x484b33, x, 0, 0.59, 6.34, 10, 0.46);
  plane(x, 0, 0.84, 6.28, 9.92, face());
  for (const side of [-1, 1]) {
    const a = x + side * 2.78;
    for (const q of [-1, 1]) {
      disk(a, q * 4.48, 0.87, 0.32, 0.13, brass);
      disk(a, q * 4.48, 0.96, 0.22, 0.084, 0x998e71);
      box(ink, a, q * 4.48, 1.007, 0.19, 0.04, 0.018, [0, 0, q * 0.71]);
    }
    const v = x + side * 2;
    disk(v, -3.09, 0.99, 1.13, 0.28, ink);
    disk(v, -3.09, 1.21, 0.88, 0.47, 0x32352c);
    for (let j = 0; j < 21; j++) {
      const a = (j * tau) / 21;
      box(ink, v + cos(a) * 0.44, -3.09 + sin(a) * 0.44, 1.23, 0.08, 0.11, 0.36, [0, 0, a]);
    }
    disk(v, -3.09, 1.51, 0.7, 0.17, ink);
    box(gilt, v + 0.14 * side, -2.96, 1.614, 0.24, 0.048, 0.036, [0, 0, side * 0.81]);
    box(ink, x + side * 2.53, 2.63, 0.963, 0.41, 1.77, 0.19);
    for (let j = 0; j < 7; j++) box(olive, x + side * 2.53, 2.01 + j * 0.218, 1.05, 0.36, 0.084, 0.19);
  }
  box(ink, x, 2.91, 0.962, 4.31, 1.39, 0.2);
  box(brass, x, 2.91, 1.08, 4.16, 1.24, 0.092);
  b.box(lit, 0xffd583, x, 2.91, 1.14, 3.97, 1.045, 0.075);
  for (let k = -22; k <= 22; k++) {
    const a = k * 0.081;
    box(ink, x + a, 3.21, 1.211, 0.028, k % 5 ? 0.185 : 0.39, 0.028, [0, 0, -a * 0.16]);
  }
  box(0x98261a, x - 0.54, 2.833, 1.244, 0.053, 0.973, 0.044, [0, 0, 1.02]);
  for (let j = 0; j < 9; j++) box(ink, x, 1.66 + j * 0.062, 0.949, 3.21, 0.035, 0.05);
  disk(x, -0.38, 0.92, 4.27, 0.14, ink);
  disk(x, -0.38, 1.02, 4.14, 0.099, brass);
  disk(x, -0.38, 1.09, 3.95, 0.081, 0x101b1d);
  for (let i = 0; i < 72; i++) {
    const t = (i * tau) / 72;
    box(
      i % 6 ? ivory : gilt,
      x + sin(t) * 1.782,
      -0.38 + cos(t) * 1.782,
      1.153,
      0.038,
      i % 6 ? 0.119 : 0.283,
      0.049,
      [0, 0, -t],
    );
  }
  disk(x, -0.38, 1.137, 2.59, 0.069, 0x233335);
  for (let i = 0; i < 12; i++) {
    const t = (i * tau) / 12;
    disk(x + sin(t) * 0.823, -0.38 + cos(t) * 0.823, 1.218, 0.179, 0.11, brass);
  }
  disk(x, -0.38, 1.33, 0.77, 0.32, ink);
  disk(x, -0.38, 1.532, 0.54, 0.13, gilt);
  disk(x - 1.03, -2.926, 1.063, 0.48, 0.32, ink);
  disk(x - 1.03, -2.926, 1.257, 0.31, 0.18, 0xff5923, lit);
  const s = new T.Sprite(
    new T.SpriteMaterial({ map: halo(), color: 0xff5c21, depthWrite: false, blending: T.AdditiveBlending }),
  );
  s.position.set(x - 1.03, -2.926, 1.39);
  s.scale.setScalar(1.48);
  root.add(s);
  // A field pencil, loose rounds and the coiled power lead.
  b.rod(steel, 0xd78726, [-7.6, -4.59, -0.28], [-2.61, -5.13, -0.28], 0.17, true);
  b.rod(steel, 0xcfb88b, [-2.61, -5.13, -0.28], [-2.23, -5.17, -0.28], 0.105, true);
  b.rod(steel, ink, [-2.3, -5.165, -0.28], [-2.16, -5.18, -0.28], 0.059, true);
  for (let j = 0; j < 19; j++)
    b.add(ring, steel, ink, [1.427, -3.73 + j * 0.342, 0.31], [0.57, 0.844, 1.1], [0, 0.54, 0]);
  for (let j = 0; j < 4; j++) {
    const a = -7.31 + j * 0.51;
    b.rod(steel, brass, [a, 4.43, -0.26], [a + 0.24, 5.28, -0.26], 0.29, true);
    b.rod(steel, gilt, [a + 0.24, 5.28, -0.26], [a + 0.31, 5.57, -0.26], 0.15, true);
  }
  b.finish();
}
function pins(root, s) {
  const b = batch(root);
  stations.forEach((p, i) => {
    const [x, y] = place(p);
    const connected = s.path.includes(i);
    const frontier = stations[s.path.at(-1)].next.includes(i);
    const col = connected ? 0x0e6756 : frontier ? 0xc93f23 : 0x7b7562;
    b.add(cylinder, steel, 0x51442f, [x, y, 0.073], [0.077, 0.36, 0.077], [PI / 2, 0, 0]);
    b.add(bead, steel, col, [x, y, 0.27], [0.37, 0.37, 0.36]);
    b.add(ring, steel, col, [x, y, -0.041], [0.56, 0.56, 0.71]);
    if (s.path.indexOf(i) > 0) {
      const [a, d] = place(stations[s.path[s.path.indexOf(i) - 1]]);
      b.rod(steel, [1, 4, 6].includes(i) ? 0x9f482a : 0x137568, [a, d, 0.13], [x, y, 0.13], 0.084, true);
    }
  });
  b.finish();
}
export function radio(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true });
  const points = stations.map((p) => {
    const [x, y] = place(p);
    return [50 + (x / 18) * 100, 50 - (y / 11.61) * 100];
  });
  if (!gl) {
    canvas.dataset.renderer = "canvas";
    return { points, render: flat(canvas, points) };
  }
  canvas.dataset.renderer = "three";
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
  renderer.setSize(1140, 735, false);
  const cam = new T.OrthographicCamera(-9, 9, 5.805, -5.805, 0.1, 46);
  cam.position.z = 19;
  const scene = new T.Scene(),
    routes = new T.Group(),
    key = new T.DirectionalLight(0xffd0a1, 3.26);
  key.position.set(-7, 9, 12);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 36 });
  key.shadow.bias = -0.00013;
  key.shadow.normalBias = 0.011;
  renderer.shadowMap.enabled = true;
  scene.add(routes, key, new T.HemisphereLight(0xffdfb6, 0x9f9ab8, 1.18));
  tableau(scene);
  canvas.addEventListener("webglcontextrestored", () => renderer.render(scene, cam));
  let last = "";
  function render(s) {
    const code = s.path.join();
    if (code === last) return;
    last = code;
    for (const q of routes.children) q.dispose();
    routes.clear();
    pins(routes, s);
    renderer.render(scene, cam);
  }
  return { points, render };
}
function flat(canvas, points) {
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  return (s) => {
    c.fillStyle = "#3c301e";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#d4bb8c";
    c.fillRect(0.035 * w, 0.14 * h, 0.52 * w, 0.72 * h);
    c.fillStyle = "#374437";
    c.fillRect(0.6 * w, 0.07 * h, 0.35 * w, 0.86 * h);
    c.fillStyle = "#151a16";
    c.beginPath();
    c.arc(0.773 * w, 0.532 * h, 0.115 * w, 0, tau);
    c.fill();
    points.forEach(([x, y], i) => {
      for (const q of stations[i].next) {
        const [a, b] = points[q];
        c.strokeStyle = s.path.includes(i) && s.path.includes(q) ? "#157464" : "#8c6b4e";
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo((x * w) / 100, (y * h) / 100);
        c.lineTo((a * w) / 100, (b * h) / 100);
        c.stroke();
      }
    });
  };
}
