import * as T from "../vendor/three.module.min.js";
import { batch, texture, halo } from "../three-shapes.js";
import { hexes, enemy, home, pending, missions } from "./game.js";
const PI = Math.PI,
  tau = PI * 2;
const { sin, cos } = Math;
const terrain = new T.MeshStandardMaterial({ roughness: 0.92 }),
  metal = new T.MeshStandardMaterial({ metalness: 0.32, roughness: 0.52 }),
  lit = new T.MeshBasicMaterial();
const hex = new T.CylinderGeometry(0.5, 0.5, 1, 6),
  foot = new T.CylinderGeometry(0.5, 0.33, 1, 6),
  ice = new T.ConeGeometry(0.5, 1, 5),
  crag = new T.DodecahedronGeometry(),
  tube = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  spire = new T.OctahedronGeometry();
const black = 0x16263a,
  silver = 0xc7d5d4,
  gold = 0xffbf54,
  teal = 0x34eddb,
  red = 0xff5059;
const dx = 2.72;
const coords = hexes.map(([q, r]) => [(q + 0.5 * r) * dx, r * 0.866 * dx]);
function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function galaxy() {
  const rnd = rng(8321);
  return texture(1600, 1032, (c, w, h) => {
    const g = c.createRadialGradient(119, 59, 0, 800, 630, 1200);
    g.addColorStop(0, "#503d6e");
    g.addColorStop(0.57, "#181635");
    g.addColorStop(1, "#070f21");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2300; i++) {
      const x = rnd() * w,
        y = rnd() * h,
        r = 0.31 + rnd() ** 6 * 1.74;
      c.fillStyle = i % 3 ? "#dfedffba" : "#e6cbff97";
      c.beginPath();
      c.arc(x, y, r, 0, tau);
      c.fill();
      if (i % 117 === 0) {
        c.fillRect(x - 0.5, y - 7, 1, 14);
        c.fillRect(x - 7, y - 0.5, 14, 1);
      }
    }
    function world(x, y, r) {
      c.save();
      c.translate(x, y);
      c.rotate(-0.49);
      const planetGlow = c.createRadialGradient(0, 0, r * 0.46, 0, 0, r * 1.53);
      planetGlow.addColorStop(0, "#ffbe8c");
      planetGlow.addColorStop(0.64, "#ffae8177");
      planetGlow.addColorStop(1, "#ef958300");
      c.fillStyle = planetGlow;
      c.fillRect(-r * 1.6, -r * 1.6, 3.2 * r, 3.2 * r);
      function rings(a) {
        for (let j = 0; j < 118; j++) {
          const k = r * (1.18 + 0.0056 * j);
          c.strokeStyle = j % 11 ? "#ffdec247" : "#ffe19baf";
          c.lineWidth = j % 29 ? 1.4 : 4;
          if (j > 39 && j < 48) continue;
          c.beginPath();
          c.ellipse(0, 0, k, k * 0.18, 0, a, a + PI);
          c.stroke();
        }
      }
      rings(PI);
      c.save();
      c.beginPath();
      c.arc(0, 0, r, 0, tau);
      c.clip();
      c.fillStyle = "#d89268";
      c.fillRect(-r, -r, r * 2, r * 2);
      for (let i = 0; i < 810; i++) {
        const v = (rnd() - 0.5) * r * 2;
        c.strokeStyle = ["#9d41564f", "#4b265c24", "#ffd37449", "#ffe6b645"][Math.floor(rnd() * 4)];
        c.lineWidth = rnd() * 6 + 2;
        c.beginPath();
        for (let t = -r; t <= r + 3; t += 4)
          c.lineTo(t, v + r * 0.08 * (1 - (t * t) / r / r) + sin(t * 0.032 + v * 0.06) * 3 + rnd() * 1.22);
        c.stroke();
      }
      const light = c.createRadialGradient(-r * 0.55, -r * 0.55, r * 0.08, 0, 0, r * 1.08);
      light.addColorStop(0, "#fffddbc9");
      light.addColorStop(0.43, "#ef995541");
      light.addColorStop(0.85, "#0d1138cc");
      light.addColorStop(1, "#37183662");
      c.fillStyle = light;
      c.fillRect(-r, -r, r * 2, r * 2);
      c.restore();
      rings(0);
      c.restore();
    }
    world(149, 226, 207);
    for (let i = 0; i < 1500; i++) {
      const x = rnd() * w,
        y = rnd() * h,
        r = rnd() ** 4 * 5 + 0.4;
      c.fillStyle = i % 2 ? "#b37ab141" : "#e7d2ff6b";
      c.fillRect(x, y, r, r * 0.72);
    }
  });
}
function continent(root, mission) {
  const rnd = rng(4538 + mission),
    b = batch(root);
  for (let j = 0; j < 187; j++) {
    const a = rnd() * tau,
      r = 0.077 + rnd() ** 4 * 0.32;
    b.add(
      crag,
      terrain,
      j % 2 ? 0x635079 : 0x65586f,
      [cos(a) * (6.7 + rnd() * 3.21), -1.2 - rnd() * 1.68, sin(a) * (6.2 + rnd() * 2.8)],
      [r, r * 0.86, r * 1.1],
      [rnd() * 2, rnd() * 2, rnd() * 2],
    );
  }
  coords.forEach(([x, z], i) => {
    const frost = [0x708eaf, 0x7b8199, 0x678d88][mission];
    b.add(foot, metal, black, [x, -0.46, z], [2.93, 0.75, 2.93]);
    b.add(hex, metal, 0x586986, [x, -0.21, z], [3.01, 0.1, 3.01]);
    b.add(hex, terrain, frost, [x, -0.019, z], [2.97, 0.29, 2.97]);
    b.add(hex, terrain, 0xe2ece7, [x, 0.12, z], [2.85, 0.067, 2.85]);
    for (let j = 0; j < 14; j++) {
      const a = -1.06 + rnd() * 2.18,
        p = x + sin(a) * (0.44 + rnd() * 0.54),
        q = z - cos(a) * (0.55 + rnd() * 0.42);
      const h = 0.21 + rnd() * 0.65;
      b.add(
        ice,
        terrain,
        j % 2 ? 0x72949d : 0x8298bd,
        [p, 0.14 + h * 0.5, q],
        [0.68, h, 0.77],
        [0.07, rnd(), 0.17],
      );
      b.add(
        ice,
        terrain,
        0xf8fafd,
        [p - 0.036, 0.14 + h * 0.852, q],
        [0.31, h * 0.43, 0.32],
        [0.07, rnd(), 0.17],
      );
    }
    for (let j = 0; j < 21; j++) {
      const a = rnd() * tau,
        r = 0.041 + rnd() * 0.093;
      b.add(
        crag,
        terrain,
        j % 2 ? 0x8798af : 0xcbd8df,
        [x + sin(a) * 1.02, 0.161, z + cos(a) * 1.01],
        [r, r * 0.41, r],
        [0, rnd(), 0],
      );
    }
  });
  b.finish();
}
function carrier(root) {
  const b = batch(root);
  b.box(metal, silver, 0, 0.85, 0, 0.41, 0.35, 1.44, [0.09, 0, 0]);
  b.box(metal, black, 0, 1, -0.24, 0.32, 0.25, 0.68, [0.23, 0, 0]);
  b.box(lit, teal, 0, 1.077, -0.41, 0.28, 0.12, 0.29, [0.23, 0, 0]);
  for (const q of [-1, 1]) {
    b.box(metal, 0x284366, q * 0.39, 0.88, 0.14, 0.28, 0.15, 1.17, [0, q * 0.63, 0.08]);
    b.box(metal, 0xf1f6ed, q * 0.61, 0.88, 0.21, 0.18, 0.19, 0.88);
    b.box(lit, 0x62fff1, q * 0.58, 0.88, 0.71, 0.19, 0.21, 0.33);
    b.box(metal, 0x2ba899, q * 0.32, 1.083, 0.29, 0.15, 0.39, 0.56, [0.22, 0, 0.17]);
  }
  b.finish();
  const plume = new T.Sprite(
    new T.SpriteMaterial({ color: teal, map: halo(), blending: T.AdditiveBlending, depthWrite: false }),
  );
  plume.position.set(0, 1.1, 0.63);
  plume.scale.setScalar(1.78);
  root.add(plume);
}
function command(root, s) {
  const b = batch(root),
    m = missions[s.id];
  coords.forEach(([x, z], i) => {
    const known = s.visible.includes(i);
    const allied = s.owner[i] === 1,
      owner = known ? s.owner[i] : 0;
    const color = owner === 1 ? teal : owner === -1 ? red : 0x93abb8;
    for (let j = 0; j < 6; j++) {
      const a = (j * tau) / 6,
        k = a + tau / 6,
        r = 1.452;
      b.rod(
        lit,
        color,
        [x + r * sin(a), 0.24, z + r * cos(a)],
        [x + r * sin(k), 0.24, z + r * cos(k)],
        owner ? 0.086 : 0.035,
      );
    }
    if (!known) {
      b.add(hex, metal, 0x2a3457, [x, 0.433, z], [2.64, 0.611, 2.64]);
      for (let j = -2; j <= 2; j++)
        b.box(metal, 0x444769, x, 0.75, z + j * 0.31, 1.38 - 0.15 * Math.abs(j), 0.03, 0.067);
    }
    if (i === home || i === enemy) {
      const hue = i === home ? teal : red;
      b.add(tube, metal, black, [x, 0.34, z], [1.31, 0.35, 1.31]);
      for (let j = 0; j < 8; j++) {
        const a = (j * tau) / 8;
        b.box(metal, silver, x + 0.54 * sin(a), 0.64, z + 0.54 * cos(a), 0.23, 0.67, 0.22, [0, a, 0]);
        b.box(lit, hue, x + 0.54 * sin(a), 1, z + 0.54 * cos(a), 0.24, 0.09, 0.23, [0, a, 0]);
      }
      b.add(spire, lit, hue, [x, 0.98, z], [0.33, 0.71, 0.33]);
    } else if (known && owner) {
      b.add(tube, metal, black, [x, 0.26, z], [0.63, 0.23, 0.63]);
      b.add(tube, metal, allied ? 0x1c676c : 0xad3953, [x, 0.47, z], [0.48, 0.28, 0.48]);
      b.rod(metal, black, [x, 0.55, z], [x + 0.32, 0.63, z + (allied ? -0.44 : 0.44)], 0.13, true);
      b.add(tube, lit, color, [x, 0.63, z], [0.31, 0.08, 0.31]);
    }
    if (known && m.mines.includes(i)) {
      for (let j = 0; j < 4; j++)
        b.add(
          spire,
          lit,
          0x8363ff,
          [x + 0.48 + 0.16 * (j % 2), 0.43, z + (j < 2 ? -0.05 : 0.15)],
          [0.17, 0.38 + j * 0.05, 0.17],
          [0, j, 0.32 * j - 0.3],
        );
    }
    if (pending(s).includes(i)) {
      const h = known ? 0.59 : 1.09;
      b.add(tube, metal, gold, [x, h, z], [0.51, 0.71, 0.51]);
      b.add(tube, metal, black, [x, h + 0.17, z], [0.53, 0.22, 0.53]);
      b.add(spire, lit, 0xffeb87, [x, h + 0.76, z], [0.215, 0.32, 0.215]);
    }
  });
  b.finish();
}
export function orbit(canvas) {
  const camera = new T.OrthographicCamera(-9, 9, 5.803, -5.803, 0.1, 100);
  camera.position.set(0, 25, 16);
  camera.lookAt(0, 0.19, 0);
  camera.updateMatrixWorld();
  const centers = coords.map(([x, z]) => {
    const p = new T.Vector3(x, 0.41, z).project(camera);
    return [50 + p.x * 50, 50 - p.y * 50];
  });
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) {
    canvas.dataset.renderer = "canvas";
    return { centers, render: chart(canvas, centers) };
  }
  canvas.dataset.renderer = "three";
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
  renderer.setSize(1090, 703, false);
  const scene = new T.Scene(),
    terrain = new T.Group(),
    units = new T.Group(),
    ship = new T.Group();
  scene.background = galaxy();
  const sun = new T.DirectionalLight(0xffe9b3, 2.37);
  sun.position.set(-7, 8, -6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(896, 896);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, bottom: -10, top: 10, near: 0.4, far: 29 });
  sun.shadow.normalBias = 0.014;
  sun.shadow.bias = -0.00029;
  renderer.shadowMap.enabled = true;
  scene.add(sun, new T.HemisphereLight(0xbabcf7, 0x8b92bb, 1.34), terrain, units, ship);
  carrier(ship);
  canvas.addEventListener("webglcontextrestored", () => renderer.render(scene, camera));
  function clear(g) {
    for (const o of g.children) o.dispose();
    g.clear();
  }
  let mission = -1,
    last = "";
  function render(s) {
    const key = JSON.stringify([s.id, s.owner, s.unit, s.rescued, s.visible]);
    if (key === last) return;
    last = key;
    if (mission !== s.id) {
      mission = s.id;
      clear(terrain);
      continent(terrain, s.id);
    }
    clear(units);
    command(units, s);
    const [x, z] = coords[s.unit];
    ship.position.set(x, s.unit === home ? 0.91 : 0.23, z);
    ship.rotation.y = pending(s).length ? -0.28 : PI - 0.31;
    renderer.render(scene, camera);
  }
  return { centers, render };
}
function chart(canvas, centers) {
  const c = canvas.getContext("2d");
  return (s) => {
    c.fillStyle = "#081025";
    c.fillRect(0, 0, canvas.width, canvas.height);
    centers.forEach(([a, b], i) => {
      const x = (a * canvas.width) / 100,
        y = (b * canvas.height) / 100;
      c.fillStyle = !s.visible.includes(i)
        ? "#324564"
        : s.owner[i] === 1
          ? "#157b7c"
          : s.owner[i] === -1
            ? "#a8374d"
            : "#7e8d9f";
      c.beginPath();
      for (let j = 0; j < 6; j++) c.lineTo(x + sin((j * tau) / 6) * 77, y + cos((j * tau) / 6) * 64);
      c.closePath();
      c.fill();
      if (i === s.unit) {
        c.fillStyle = "#a4ffff";
        c.beginPath();
        c.moveTo(x, y - 40);
        c.lineTo(x - 23, y + 7);
        c.lineTo(x + 23, y + 7);
        c.fill();
      }
    });
  };
}
