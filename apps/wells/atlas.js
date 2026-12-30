import * as T from "../vendor/three.module.min.js";
import { charts, gap, random, frontier } from "./game.js";
import { paintSky } from "./sky.js";

const { PI, sin, cos } = Math,
  tau = 2 * PI;
const gold = 0xffc365,
  alloy = 0xffe1a3,
  brass = 0xab6335,
  slate = 0x34486c,
  ice = 0x7ffbe5,
  pearl = 0xffefcb,
  abyss = 0x191d39;
const tilt = 0.735,
  up = Math.sqrt(1 - tilt * tilt);

class Sculpt {
  xyz = [];
  rgb = [];
  color = new T.Color();
  face(tint, points, brightness = 1) {
    this.color.setHex(tint).multiplyScalar(brightness);
    for (let k = 2; k < points.length; k++) {
      this.xyz.push(...points[0], ...points[k - 1], ...points[k]);
      for (let j = 0; j < 3; j++) this.rgb.push(this.color.r, this.color.g, this.color.b);
    }
  }
  prism(x, y, z, r1, r2, h, n, tint, phase = 0) {
    const p = (i, r, v) => [x + r * sin((i * tau) / n + phase), v, z + r * cos((i * tau) / n + phase)];
    for (let i = 0; i < n; i++)
      this.face(
        tint,
        [p(i, r1, y), p(i + 1, r1, y), p(i + 1, r2, y + h), p(i, r2, y + h)],
        i % 2 ? 0.89 : 1,
      );
    if (r2)
      this.face(
        tint,
        Array.from({ length: n }, (_, i) => p(i, r2, y + h)),
      );
  }
  ring(x, y, z, r, thick, col, n = 24) {
    const p = (i, q) => [x + q * sin((i * tau) / n), y, z + q * cos((i * tau) / n)];
    for (let i = 0; i < n; i++)
      this.face(col, [p(i, r), p(i + 1, r), p(i + 1, r - thick), p(i, r - thick)]);
  }
  arch(x, y, z, r, thick, col, angle, roll = 0) {
    const p = (i, q) => {
      const a = sin((i * tau) / 32) * q,
        b = cos((i * tau) / 32) * q;
      return [
        x + a * cos(angle) + b * sin(roll) * sin(angle),
        y + b * cos(roll),
        z - a * sin(angle) + b * sin(roll) * cos(angle),
      ];
    };
    for (let i = 0; i < 32; i++)
      this.face(col, [p(i, r), p(i + 1, r), p(i + 1, r - thick), p(i, r - thick)]);
  }
  mesh(lit = true) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(this.rgb, 3));
    geo.computeVertexNormals();
    const config = { side: T.DoubleSide, vertexColors: true };
    const material = lit ? new T.MeshLambertMaterial(config) : new T.MeshBasicMaterial(config);
    return new T.Mesh(geo, material);
  }
}

function isle(c, base, metal, rng, chart) {
  const { x, z, home, well, sun } = c;
  const special = well || home;
  const radius = home ? 0.923 : well ? 0.824 : 0.748;
  const hue = home ? gold : well ? ice : sun ? 0xffa670 : 0x9cbfff;
  const field = [0x337678, 0x735783, 0x356b8b][chart];
  const n = 10;
  // Independent fractured rock columns beneath a water-worn stone rim.
  for (let i = 0; i < n; i++) {
    const a = ((i + rng() * 0.27) * tau) / n;
    const u = x + sin(a) * radius * 0.63,
      v = z + cos(a) * radius * 0.63;
    const len = 0.43 + rng() * 0.67;
    base.prism(u, -len, v, 0.068, 0.237, len - 0.12, 5, i % 2 ? 0x3c4a69 : 0x252e50, rng());
    if (i % 3 === 0) {
      const xx = x + sin(a) * radius * 0.905,
        zz = z + cos(a) * radius * 0.905;
      base.prism(xx, -len * 0.61, zz, 0.012, 0.092, 0.3, 4, brass);
      metal.prism(xx, -len * 0.61 - 0.04, zz, 0.023, 0.018, 0.25, 4, alloy);
    }
    base.prism(u + 0.2, -len - 0.17, v, 0.018, 0.063, 0.099, 4, 0x464b71);
  }
  base.prism(x, -1.1, z, 0.04, radius * 0.74, 0.8, 8, abyss);
  base.prism(x, -0.29, z, radius * 0.86, radius, 0.128, 12, slate);
  base.prism(x, -0.172, z, radius, radius, 0.028, 12, special ? gold : 0x57658a);
  base.prism(x, -0.15, z, radius, radius, 0.142, 12, special ? 0x40657b : field);
  metal.ring(x, 0.001, z, radius * 0.96, 0.013, special ? gold : 0x72aaab, 12);
  base.prism(x, -0.022, z, 0.501, 0.43, 0.076, 12, 0x98a4af);
  base.prism(x, 0.055, z, 0.425, 0.415, 0.016, 12, 0x293f61);
  metal.ring(x, 0.075, z, 0.4, 0.022, hue, 12);
  for (let i = 0; i < 7; i++) {
    const a = 0.12 + i * 0.89,
      u = x + sin(a) * radius * 0.805,
      v = z + cos(a) * radius * 0.805;
    const h = 0.024 + rng() * 0.045;
    base.prism(u, -0.012, v, 0.059, 0.059, h, 6, i % 2 ? slate : 0x80929d);
    if (!special && i > 1 && i < 6 && rng() > 0.24) {
      const tall = 0.18 + rng() * 0.29,
        col = sun ? 0xd66831 : 0x278991;
      base.prism(u, 0, v, 0.033, 0.027, tall * 0.58, 5, 0x593529);
      for (let j = 0; j < 3; j++)
        base.prism(
          u,
          tall * (0.21 + j * 0.23),
          v,
          0.135 - 0.028 * j,
          0,
          tall * 0.62,
          7,
          j === 2 ? (sun ? 0xffc05c : ice) : col,
        );
    }
  }
  for (let i = 0; i < 12; i++) {
    const phase = (tau * i) / 12;
    const u = x + 0.493 * sin(phase),
      v = z + 0.493 * cos(phase);
    base.prism(u, 0.052, v, 0.024, 0.029, 0.033, 4, brass);
    if (special) metal.prism(u, 0.085, v, 0.02, 0, 0.06, 4, hue);
  }
  if (!special) {
    for (const sign of [-1, 1]) {
      const u = x + 0.54 * sign;
      base.prism(u, 0.01, z, 0.064, 0.076, 0.126, 4, abyss);
      metal.prism(u, 0.135, z, 0.052, 0, 0.1, 5, hue);
    }
    metal.prism(x, 0.074, z, 0.087, 0.063, 0.064, 6, hue);
    return;
  }
  const height = home ? 0.51 : 0.33;
  for (let i = 0; i < 3; i++) {
    const p = 0.447 - i * 0.059;
    base.prism(x, 0.064 + i * 0.084, z, p, p, 0.067, 10, i === 1 ? brass : pearl);
    base.prism(x, 0.13 + i * 0.084, z, p, p - 0.018, 0.016, 10, gold);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6 + 0.51;
    const u = x + sin(a) * 0.372,
      v = z + cos(a) * 0.372;
    base.prism(u, 0.113, v, 0.084, 0.056, height, 5, pearl);
    base.prism(u, 0.105 + height, v, 0.089, 0.011, 0.19, 5, brass);
    metal.prism(u, 0.2 + height, v, 0.043, 0, 0.198, 5, hue);
    if (home) {
      base.prism(u, 0.023, v, 0.105, 0.069, 0.155, 6, 0xede5b8);
      metal.prism(u, 0.454, v, 0.081, 0.082, 0.056, 5, gold);
    }
  }
  if (home) {
    base.prism(x, 0.286, z, 0.223, 0.181, 0.464, 8, 0xd77133);
    metal.ring(x, 0.566, z, 0.274, 0.039, alloy);
    for (const spin of [0, 0.78, -0.78]) metal.arch(x, 1.02, z, 0.392, 0.022, gold, spin, 0.1);
    metal.prism(x, 0.746, z, 0, 0.173, 0.31, 6, 0xff9c4b);
    metal.prism(x, 1.055, z, 0.17, 0, 0.35, 6, 0xffed98);
    metal.prism(x, 1.387, z, 0.023, 0, 0.22, 5, pearl);
  } else {
    for (let i = 0; i < 7; i++) {
      const a = i * 2.39996;
      const u = x + 0.68 * sin(a),
        v = z + 0.68 * cos(a);
      for (let j = 0; j < 4; j++) {
        const h = (0.29 + 0.095 * sin(i)) * j;
        metal.prism(u, -0.19 - h, v, 0.007, 0.013, 0.134, 4, j === 0 ? 0x8effec : 0x489aaa);
      }
    }
    metal.prism(x, 0.314, z, 0, 0.19, 0.283, 6, 0x119594);
    metal.prism(x, 0.597, z, 0.19, 0, 0.412, 6, ice);
    metal.arch(x, 0.688, z, 0.326, 0.026, 0x95fff2, 0.18, 0.07);
    metal.ring(x, 0.533, z, 0.366, 0.026, alloy);
  }
}
function boat() {
  const m = new Sculpt();
  for (const side of [-1, 1]) {
    m.face(0x713325, [
      [0, 0, -0.64],
      [side * 0.21, -0.073, -0.165],
      [side * 0.207, -0.05, 0.42],
      [side * 0.124, 0.021, 0.46],
      [0, -0.18, 0.271],
    ]);
    m.face(0xe59036, [
      [0, 0.084, -0.619],
      [side * 0.226, 0.022, -0.161],
      [side * 0.218, 0.028, 0.428],
      [0, 0, 0.41],
    ]);
    m.face(gold, [
      [0, 0.084, -0.619],
      [side * 0.226, 0.022, -0.161],
      [side * 0.208, -0.064, -0.156],
      [0, 0, -0.64],
    ]);
    m.face(brass, [
      [side * 0.226, 0.022, -0.161],
      [side * 0.218, 0.028, 0.428],
      [side * 0.207, -0.07, 0.427],
      [side * 0.206, -0.064, -0.156],
    ]);
    m.face(ice, [
      [side * 0.21, 0.01, 0.174],
      [side * 0.65, 0.155, 0.371],
      [side * 0.36, 0.135, -0.21],
      [side * 0.176, 0.064, -0.399],
    ]);
    m.face(gold, [
      [side * 0.212, 0.035, 0.019],
      [side * 0.77, 0.199, 0.409],
      [side * 0.65, 0.155, 0.371],
    ]);
    m.prism(side * 0.194, 0.033, 0.225, 0.027, 0.026, 0.174, 6, 0xff9d38);
    m.prism(side * 0.194, 0.21, 0.225, 0.035, 0, 0.079, 5, alloy);
  }
  m.prism(0, 0, 0, 0.026, 0.019, 0.79, 6, brass);
  for (let i = 0; i < 6; i++) {
    const p = (j, side) => [
      side * (0.352 - j * 0.036),
      0.131 + j * 0.098,
      0.071 - 0.183 * sin((j * PI) / 6),
    ];
    m.face(i === 2 || i === 5 ? 0xf29435 : pearl, [p(i, -1), p(i, 1), p(i + 1, 1), p(i + 1, -1)]);
  }
  m.face(0xff592c, [
    [0, 0.781, 0.01],
    [0, 0.65, 0.01],
    [0.046, 0.798, 0.421],
  ]);
  return m.mesh(false);
}
function bridge(m, a, b, glow) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const point = (t, w, y = 0) => [
    a.x + t * dx - (w * dz) / gap,
    0.15 + sin(PI * t) * 0.112 + y,
    a.z + t * dz + (w * dx) / gap,
  ];
  for (let i = 2; i < 12; i++) {
    const t = i / 14,
      u = (i + 1) / 14;
    m.face(i % 2 ? 0xce975a : 0xf9bb63, [
      point(t, -0.136),
      point(u, -0.136),
      point(u, 0.136),
      point(t, 0.136),
    ]);
    for (const side of [-1, 1])
      m.face(glow, [
        point(t, 0.14 * side),
        point(u, 0.14 * side),
        point(u, 0.14 * side, 0.052),
        point(t, 0.14 * side, 0.052),
      ]);
    m.face(glow, [
      point(t, -0.03, 0.005),
      point(u, -0.03, 0.005),
      point(u, 0.03, 0.005),
      point(t, 0.03, 0.005),
    ]);
  }
}
function makeStatic(scene, s) {
  const rocks = new Sculpt(),
    lights = new Sculpt(),
    rng = random(s.chart + 1);
  for (const c of Object.values(s.cells)) isle(c, rocks, lights, rng, s.chart);
  for (let j = 0; j < 350; j++) {
    const x = (rng() - 0.5) * 18,
      z = (rng() - 0.5) * 15;
    if (Math.abs(x) < charts[s.chart].radius * gap + 0.6 && Math.abs(z) < charts[s.chart].radius * gap)
      continue;
    const size = 0.013 + rng() ** 4 * 0.165;
    rocks.prism(x, -1.2, z, 0.01, size, size * 2.5, 5, abyss);
    rocks.prism(x, -1.2 + size * 2.5, z, size, 0, size * 0.56, 5, j % 5 ? 0x465580 : brass);
  }
  scene.add(rocks.mesh(), lights.mesh(false));
}

function remove(parent, child) {
  if (!child) return;
  child.geometry.dispose();
  child.material.dispose();
  parent.remove(child);
}
export function atlas(canvas, sky, container) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  const renderer = gl
    ? new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
    : null;
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 70);
  cam.position.set(0, 20 * tilt, 20 * up);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  const sun = new T.DirectionalLight(0xffebcb, 2.45);
  sun.position.set(4, 8, -3);
  scene.add(sun, new T.HemisphereLight(0xe1f1ff, 0xc093c5, 1.6));
  const terrain = new T.Group(),
    glider = boat();
  scene.add(terrain, glider);
  if (renderer) canvas.addEventListener("webglcontextrestored", () => renderer.render(scene, cam));
  let lines,
    chart,
    ratio,
    width,
    height,
    dirty = true;
  let flat = gl ? null : canvas.getContext("2d");
  canvas.dataset.renderer = gl ? "three" : "canvas";
  function resize(s) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    ratio = w / h;
    const radius = charts[s.chart].radius * gap;
    width = Math.max(2 * radius + 2.16, (radius * Math.sqrt(3) * tilt + 3.45) * ratio);
    height = width / ratio;
    Object.assign(cam, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 });
    cam.updateProjectionMatrix();
    const scale = Math.min(1.8, devicePixelRatio, 1350 / w);
    if (gl) renderer.setSize(Math.round(w * scale), Math.round(h * scale), false);
    else {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
    }
    for (const el of container.children) {
      const c = s.cells[el.dataset.id];
      el.style.left = (0.5 + c.x / width) * 100 + "%";
      el.style.top = (0.5 + (c.z * tilt) / height) * 100 + "%";
    }
    container.style.setProperty("--unit", w / width + "px");
    dirty = true;
  }
  function setup(s) {
    if (chart !== s.chart) {
      chart = s.chart;
      paintSky(sky, chart);
      for (const m of [...terrain.children]) remove(terrain, m);
      makeStatic(terrain, s);
    }
    update(s);
    resize(s);
  }
  function update(s) {
    remove(scene, lines);
    const light = new Sculpt();
    for (const c of Object.values(s.cells)) {
      if (c.linked) {
        if (c.parent) bridge(light, c, s.cells[c.parent], 0xffef9b);
        light.ring(c.x, 0.084, c.z, c.well ? 0.79 : 0.667, 0.045, 0xffdb70);
      } else if (frontier(s, c.id)) {
        light.ring(c.x, 0.087, c.z, 0.575, 0.022, 0x82ffdb, 18);
      }
    }
    lines = light.mesh(false);
    scene.add(lines);
    dirty = true;
  }
  // The same projected interaction targets remain accessible without WebGL.
  function renderFlat(s) {
    const ctx = flat,
      u = canvas.width / width;
    ctx.setTransform(u, 0, 0, u, canvas.width / 2, canvas.height / 2);
    ctx.clearRect(-width / 2, -height / 2, width, height);
    for (const c of Object.values(s.cells)) {
      if (!c.parent) continue;
      const a = s.cells[c.parent];
      ctx.lineWidth = 0.16;
      ctx.strokeStyle = "#f8d275";
      ctx.beginPath();
      ctx.moveTo(a.x, a.z * tilt);
      ctx.lineTo(c.x, c.z * tilt);
      ctx.stroke();
    }
    for (const c of Object.values(s.cells)) {
      const x = c.x,
        y = c.z * tilt;
      const o = c.linked ? "#ffc962" : c.well ? "#9fffee" : frontier(s, c.id) ? "#84f7da" : "#7582a6";
      ctx.fillStyle = "#172039";
      ctx.strokeStyle = o;
      ctx.lineWidth = 0.044;
      ctx.beginPath();
      ctx.moveTo(x - 0.71, y);
      ctx.lineTo(x - 0.35, y + 0.75);
      ctx.lineTo(x, y + 0.87);
      ctx.lineTo(x + 0.71, y);
      ctx.fill();
      ctx.fillStyle = "#293554";
      ctx.beginPath();
      ctx.ellipse(x, y, 0.78, 0.55, 0, 0, tau);
      ctx.fill();
      ctx.stroke();
      if (c.home || c.well) {
        ctx.fillStyle = o;
        ctx.beginPath();
        ctx.moveTo(x, y - 1);
        ctx.lineTo(x - 0.31, y - 0.4);
        ctx.lineTo(x, y);
        ctx.lineTo(x + 0.31, y - 0.4);
        ctx.fill();
      }
    }
    const { x, z } = s.ship,
      y = z * tilt - 0.51;
    ctx.fillStyle = "#ffcf77";
    ctx.beginPath();
    ctx.moveTo(x - 0.28, y - 0.21);
    ctx.lineTo(x + 0.28, y - 0.21);
    ctx.lineTo(x, y);
    ctx.fill();
  }
  function draw(s) {
    if (!dirty && !s.target && !s.ship.vx && !s.ship.vz) return;
    if (flat) {
      renderFlat(s);
      dirty = false;
      return;
    }
    const { x, z, vx, vz } = s.ship;
    const speed = Math.hypot(vx, vz);
    const home = s.focus && s.cells[s.focus].home;
    glider.position.set(home ? x - 0.48 : x, home ? 1.46 : 1.06, z);
    glider.scale.setScalar(0.67);
    glider.rotation.y = speed > 0.1 ? Math.atan2(-vx, -vz) : 0.76;
    glider.rotation.z = -0.023 * vx;
    renderer.render(scene, cam);
    dirty = false;
  }
  return { setup, resize, draw, update };
}
