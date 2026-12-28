import * as T from "../vendor/three.module.min.js";
import { batch, texture, halo } from "../three-shapes.js";
import { open } from "./game.js";
const PI = Math.PI,
  tau = 2 * PI;
const { sin, cos } = Math;
const sites = [
  [-3, -5.1],
  [3, -5.1],
  [6, 0.1],
  [3, 5.2],
  [-3, 5.2],
  [-6, 0.1],
  [0, 0.26],
];
const glass = new T.MeshStandardMaterial({ metalness: 0.24, roughness: 0.37 });
const matte = new T.MeshStandardMaterial({ roughness: 0.73 });
const glow = new T.MeshBasicMaterial();
const pearl = 0xffefdb,
  night = 0x19304a,
  copper = 0xc27239,
  robins = 0x51dddd;
const sphere = new T.IcosahedronGeometry(0.5, 1),
  tube = new T.CylinderGeometry(0.5, 0.5, 1, 24),
  cap = new T.CylinderGeometry(0.5, 0.26, 1, 24),
  lightband = new T.TorusGeometry(1, 0.022, 6, 50),
  spray = halo();
function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function clouds() {
  const rnd = rng(98455);
  return texture(1450, 936, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h);
    ["#426a9a", "#ecc3a8", "#f1b997", "#b2828d", "#586791"].forEach((col, i) =>
      grad.addColorStop(i * 0.25, col),
    );
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    const sun = c.createRadialGradient(0.74 * w, h * 0.18, 23, 0.74 * w, h * 0.18, w * 0.51);
    sun.addColorStop(0, "#fff9c9");
    sun.addColorStop(0.5, "#ffbe8d88");
    sun.addColorStop(1, "#ffc58b00");
    c.fillStyle = sun;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#fffbe1";
    c.beginPath();
    c.arc(0.74 * w, 0.18 * h, 77, 0, tau);
    c.fill();
    function cumulus(x, y, s) {
      const p = c.createRadialGradient(x + s * 0.38, y - s * 0.92, 0.03 * s, x, y, 1.2 * s);
      p.addColorStop(0, "#fff6c9db");
      p.addColorStop(0.38, "#ffd0ada8");
      p.addColorStop(0.73, "#af79924e");
      p.addColorStop(1, "#56518500");
      c.fillStyle = p;
      c.beginPath();
      c.ellipse(x, y, s * 1.31, s, 0, 0, tau);
      c.fill();
    }
    for (let j = 0; j < 100; j++) {
      const x = rnd() * w,
        y = rnd() ** 0.68 * h,
        s = 50 + 145 * rnd();
      for (let i = 0; i < 19; i++)
        cumulus(x + (rnd() - 0.5) * s * 1.47, y + (rnd() - 0.5) * s * 0.72, s * (0.25 + 0.58 * rnd()));
    }
    // Domain distortion breaks up the edges of adjoining cloud banks.
    const image = c.getImageData(0, 0, w, h),
      source = image.data.slice();
    const field = new Float32Array(w * h);
    for (let cell = 96; cell >= 3; cell /= 2) {
      const stride = Math.ceil(w / cell) + 2;
      const grid = Float32Array.from({ length: stride * (Math.ceil(h / cell) + 2) }, () => rnd() - 0.5);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const u = x / cell,
            v = y / cell,
            a = Math.floor(u),
            b = Math.floor(v),
            k = a + b * stride;
          const dx = u - a,
            dy = v - b;
          const top = grid[k] + dx * (grid[k + 1] - grid[k]),
            bottom = grid[k + stride] + dx * (grid[k + stride + 1] - grid[k + stride]);
          field[y * w + x] += (top + dy * (bottom - top)) * Math.pow(cell, 0.82);
        }
    }
    for (let j = 0; j < field.length; j++) {
      const x = Math.max(0, Math.min(w - 1, (j % w) + Math.round(field[field.length - 1 - j] * 0.86)));
      const y = Math.max(0, Math.min(h - 1, Math.floor(j / w) + Math.round(field[j] * 1.22)));
      const src = (x + y * w) * 4;
      for (let f = 0; f < 3; f++) image.data[j * 4 + f] = source[src + f];
    }
    c.putImageData(image, 0, 0);
    for (let j = 0; j < 58; j++) {
      const x = rnd() * w,
        y = h * (0.22 + 0.78 * rnd()),
        r = 6 + rnd() * 27;
      c.fillStyle = "#553d6259";
      c.fillRect(x, y - r * 4, r, r * 5);
      c.fillRect(x + 3, y - r * 5, r * 0.53, r * 6);
      c.fillRect(x + r * 0.31, y - r * 7, 1, r * 6);
      c.fillStyle = "#fbdecf84";
      for (let i = 0; i < 4; i++) c.fillRect(x, y - r * i, r, 0.9);
      cumulus(x, y + r, r * 3.6);
    }
    for (let i = 0; i < 43000; i++) {
      c.fillStyle = i % 2 ? "#f9cbb626" : "#45356b15";
      c.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
    }
  });
}
function structures(root) {
  const b = batch(root),
    rnd = rng(829);
  const drum = (m, c, x, y, z, d, h, geo = tube) => b.add(geo, m, c, [x, y, z], [d, h, d]);
  function tree(x, y, z, s) {
    b.rod(matte, 0x756040, [x, y, z], [x, y + s * 0.73, z], 0.034, true);
    b.add(
      sphere,
      matte,
      rnd() > 0.4 ? 0x5a8e79 : 0x3a7056,
      [x, y + s * 0.77, z],
      [s * 0.65, s * 0.79, s * 0.62],
    );
  }
  function skywalk(i, j) {
    const [x, z] = sites[i],
      [a, d] = sites[j],
      l = Math.hypot(a - x, d - z);
    const edge = (h, o, t) => [x + t * (a - x) + ((d - z) / l) * o, h, z + t * (d - z) + ((x - a) / l) * o];
    b.rod(glass, night, edge(-0.29, 0, 0.18), edge(-0.29, 0, 0.82), 0.43);
    for (const q of [-1, 1]) {
      b.rod(matte, pearl, edge(-0.05, q * 0.2, 0.18), edge(-0.05, q * 0.2, 0.82), 0.12);
      b.rod(glow, 0xffd688, edge(0.049, q * 0.21, 0.21), edge(0.049, q * 0.21, 0.79), 0.034);
    }
    for (let k = 0.25; k < 0.76; k += 0.125)
      b.rod(glass, copper, edge(-0.12, -0.27, k), edge(-0.12, 0.27, k), 0.09);
  }
  for (let i = 0; i < 6; i++) {
    skywalk(i, (i + 1) % 6);
    skywalk(i, 6);
  }
  sites.forEach(([x, z], i) => {
    const core = i === 6,
      r = core ? 2.29 : 1.81;
    drum(glass, night, x, -0.91, z, r * 1.82, 1.41, cap);
    drum(matte, 0x576476, x, -1.45, z, r * 1.48, 0.27);
    drum(glass, copper, x, -1.61, z, r * 0.95, 0.15);
    drum(glow, 0x8edfe2, x, -1.72, z, r * 0.71, 0.15);
    drum(glass, 0x28344b, x, -0.37, z, r * 2, 0.46);
    drum(matte, pearl, x, -0.21, z, r * 2.04, 0.1);
    drum(glass, copper, x, -0.13, z, r * 2.02, 0.1);
    drum(matte, 0xb0ada6, x, -0.05, z, r * 2, 0.1);
    drum(matte, 0x436775, x, 0.029, z, r * 1.74, 0.06);
    drum(matte, 0xadab9e, x, 0.073, z, r * 1.44, 0.07);
    for (let j = 0; j < 36; j++) {
      const t = (j * tau) / 36,
        a = x + sin(t) * r,
        q = z + cos(t) * r;
      b.box(glass, j % 3 ? night : copper, a, -0.38, q, 0.097, 0.32, 0.075, [0, t, 0]);
      if (j % 3 !== 0)
        b.box(glow, 0xffdda3, x + sin(t) * r * 1.008, -0.34, z + cos(t) * r * 1.008, 0.23, 0.052, 0.048, [
          0,
          t,
          0,
        ]);
      if (j % 6 !== 0) {
        const p = x + sin(t) * r * 0.887,
          k = z + cos(t) * r * 0.887;
        b.box(matte, pearl, p, 0.09, k, 0.23, 0.14, 0.18, [0, t, 0]);
        tree(p, 0.14, k, 0.24 + rnd() * 0.34);
      }
      if (j % 3 === 0) {
        const foot = [x + sin(t) * r * 0.41, -1.63, z + cos(t) * r * 0.41];
        b.rod(matte, pearl, foot, [a, -0.44, q], 0.087);
        b.rod(glass, night, foot, [foot[0], -2.1 - rnd() * 0.9, foot[2]], 0.047);
      }
    }
    if (!core) {
      for (let q = 0; q < 3; q++) {
        const [a, p] = pad(i, q);
        drum(matte, pearl, a, 0.133, p, 1.16, 0.09);
        drum(glass, night, a, 0.189, p, 1.041, 0.06);
        drum(glass, 0x6e8290, a, 0.22, p, 0.84, 0.035);
        b.box(matte, pearl, a, 0.25, p, 0.44, 0.035, 0.074);
        b.box(matte, pearl, a, 0.25, p, 0.074, 0.035, 0.44);
      }
    }
  });
  for (let j = 0; j < 8; j++) {
    const t = (j * tau) / 8,
      a = sin(t) * 1.41,
      z = 0.26 + cos(t) * 1.41,
      h = 0.71 + rnd() * 0.61;
    tower(b, a, z, 0.61, h, j % 2);
  }
  const x = 0,
    z = 0.26;
  drum(glass, night, x, 1.51, z, 1.41, 2.97);
  for (let j = 0; j < 22; j++) {
    drum(glass, j % 3 ? 0x315f7e : copper, x, 0.19 + j * 0.14, z, 1.48 - j * 0.012, 0.065);
    if (j % 3 === 0) drum(glow, 0xffdb94, x, 0.24 + j * 0.14, z, 1.49 - j * 0.012, 0.03);
  }
  for (let j = 0; j < 9; j++) {
    const t = (j * tau) / 9;
    const from = [sin(t) * 0.97, 0.21, z + cos(t) * 0.97],
      to = [sin(t) * 0.43, 3.84, z + cos(t) * 0.43];
    b.rod(matte, pearl, from, to, 0.114);
    b.rod(glass, copper, to, [0, 4.65, z], 0.045);
  }
  drum(glow, 0xffe2ac, 0, 3.53, z, 0.45, 0.99);
  drum(glass, copper, 0, 4.26, z, 0.085, 1.21);
  for (let i = 0; i < 3; i++)
    b.add(
      lightband,
      glow,
      0xffedbe,
      [0, 3.23 + i * 0.23, z],
      [0.9 - i * 0.09, 0.9 - i * 0.09, 0.9 - i * 0.09],
      [PI / 2, 0, 0],
    );
  const star = new T.Sprite(
    new T.SpriteMaterial({
      map: spray,
      color: 0xffc479,
      opacity: 0.8,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  star.position.set(0, 3.7, 0.82);
  star.scale.setScalar(2.43);
  root.add(star);
  // Freight dirigibles and smaller air taxis on the horizon.
  for (const [x, y, z, s] of [
    [-7.52, 1.62, -4.47, 1],
    [7.12, 0.54, -6, 0.61],
    [7.53, 1.07, 7.51, 0.85],
  ]) {
    b.add(
      new T.SphereGeometry(0.5, 22, 14),
      matte,
      pearl,
      [x, y, z],
      [2.14 * s, 0.78 * s, 0.73 * s],
      [0, -0.27, 0],
    );
    b.box(glass, night, x, y - 0.43 * s, z, 0.72 * s, 0.29 * s, 0.26 * s);
    b.box(glow, 0xffdfa2, x, y - 0.41 * s, z + 0.14 * s, 0.56 * s, 0.1 * s, 0.04 * s);
    b.box(
      matte,
      copper,
      x - 0.92 * s,
      y + 0.12 * s,
      z - 0.27 * s,
      0.33 * s,
      0.58 * s,
      0.06 * s,
      [0, -0.27, 0.41],
    );
  }
  b.finish();
}
function pad(i, j) {
  const [x, z] = sites[i];
  return [x + [-0.67, 0.67, 0][j], z + [-0.41, -0.41, 0.74][j]];
}
function tower(b, x, z, w, h, kind) {
  b.box(glass, kind ? 0x245b74 : 0x547894, x, 0.24 + h / 2, z, w, h, w);
  const floors = Math.ceil(h * 5.8);
  for (let j = 0; j <= floors; j++) {
    const y = 0.22 + (h * j) / floors,
      l = w * (1.09 + 0.073 * sin(j * 0.48));
    b.box(matte, j % 3 ? pearl : copper, x, y, z, l, 0.048, l);
    if (j % 3 !== 0) b.box(glow, 0xffd99a, x, y + 0.062, z + w * 0.51, w * 0.69, 0.071, 0.022);
  }
  for (const t of [-1, 1])
    b.box(matte, pearl, x + t * w * 0.43, 0.24 + h / 2, z + w * 0.49, 0.053, h, 0.086);
  b.box(matte, pearl, x, 0.25 + h, z, w * 1.09, 0.081, w * 1.09);
  b.box(matte, 0x6a9683, x - 0.071, 0.31 + h, z, w * 0.63, 0.046, w * 0.69);
  b.box(glass, night, x + w * 0.3, 0.36 + h, z + 0.044, 0.134, 0.2, 0.185);
}
function develop(root, s) {
  const b = batch(root);
  s.city.forEach((list, id) => {
    const [x, z] = sites[id];
    if (open(s, id)) b.add(lightband, glow, 0x58ffe1, [x, 0.071, z], [1.81, 1.81, 1.81], [PI / 2, 0, 0]);
    list.forEach((t, j) => {
      const [a, p] = pad(id, j);
      if (t === 0) {
        tower(b, a - 0.14, p, 0.49, 1.86, 0);
        tower(b, a + 0.22, p + 0.16, 0.37, 1.22, 1);
      } else if (t === 1) {
        b.add(cap, matte, copper, [a, 0.72, p], [0.84, 1, 0.84]);
        for (let k = 0; k < 5; k++)
          b.add(
            tube,
            k % 2 ? glow : glass,
            k % 2 ? 0x65fbef : night,
            [a, 0.95 + k * 0.115, p],
            [0.83, 0.12, 0.83],
          );
        b.add(tube, matte, pearl, [a, 1.52, p], [0.91, 0.1, 0.91]);
        b.add(tube, glow, robins, [a, 1.59, p], [0.6, 0.09, 0.6]);
      } else {
        tower(b, a, p, 0.51, 1.24, 1);
        b.rod(matte, pearl, [a, 1.46, p], [a, 2.55, p], 0.084, true);
        for (let k = 0; k < 3; k++)
          b.add(lightband, glow, 0xffd87e, [a, 1.82 + k * 0.21, p], [0.4, 0.4, 0.4], [PI * 0.5, 0, 0]);
        b.add(sphere, glow, 0xffcb50, [a, 2.56, p], [0.19, 0.19, 0.19]);
      }
    });
  });
  b.finish();
}
export function skyline(canvas) {
  const camera = new T.OrthographicCamera(-9, 9, 5.805, -5.805, 0.1, 100);
  camera.position.set(0, 15, 21);
  camera.lookAt(0, 0.4, 0);
  camera.updateMatrixWorld();
  const positions = sites.map(([x, z]) => {
    const v = new T.Vector3(x, -0.26, z + 1.21).project(camera);
    return [50 + v.x * 50, 50 - v.y * 50];
  });
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) {
    canvas.dataset.renderer = "canvas";
    return { positions, render: chart(canvas, positions) };
  }
  canvas.dataset.renderer = "three";
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
  renderer.setSize(1180, 761, false);
  const scene = new T.Scene(),
    city = new T.Group(),
    sun = new T.DirectionalLight(0xffdbab, 2.51);
  sun.position.set(8, 11, -8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, bottom: -11, top: 11, near: 0.3, far: 35 });
  sun.shadow.bias = -0.00023;
  sun.shadow.normalBias = 0.016;
  renderer.shadowMap.enabled = true;
  scene.background = clouds();
  scene.add(city, sun, new T.HemisphereLight(0xe5eeff, 0xbc94ab, 1.54));
  structures(scene);
  canvas.addEventListener("webglcontextrestored", () => renderer.render(scene, camera));
  let last;
  return {
    positions,
    render(s) {
      const plan = JSON.stringify(s.city);
      if (last === plan) return;
      last = plan;
      for (const item of city.children) item.dispose();
      city.clear();
      develop(city, s);
      renderer.render(scene, camera);
    },
  };
}
function chart(canvas, positions) {
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  return (s) => {
    c.fillStyle = "#684e5d";
    c.fillRect(0, 0, w, h);
    positions.forEach(([a, b], i) => {
      const x = (w * a) / 100,
        y = (h * b) / 100 - 64;
      c.fillStyle = i === 6 ? "#ffcd80" : open(s, i) ? "#63f4d4" : "#8299b2";
      c.beginPath();
      c.ellipse(x, y, 91, 59, 0, 0, tau);
      c.fill();
      c.fillStyle = "#24334e";
      c.beginPath();
      c.ellipse(x, y, 87, 55, 0, 0, tau);
      c.fill();
      if (i === 6) {
        c.fillStyle = "#ffe8aa";
        c.fillRect(x - 11, y - 83, 22, 89);
        return;
      }
      s.city[i].forEach((t, k) => {
        c.fillStyle = ["#f6dcc7", "#67ffd9", "#ffb655"][t];
        c.fillRect(x - 42 + k * 31, y - 47, 24, 71);
      });
    });
  };
}
