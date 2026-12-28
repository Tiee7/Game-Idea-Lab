import * as T from "../vendor/three.module.min.js";
import { batch, halo } from "../three-shapes.js";
import { maps, period, ready, neighbors } from "./game.js";

const V = T.Vector3;
const spacing = 1.68;
function mount(map, i) {
  return [
    ((i % map.cols) - (map.cols - 1) / 2) * spacing,
    (Math.floor(i / map.cols) - (map.rows - 1) / 2) * spacing,
  ];
}
export function build(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) return basic(canvas);
  const renderer = new T.WebGLRenderer({ canvas, context: gl });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.BasicShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-6, 6, 4, -4, 0.1, 80);
  scene.background = new T.Color(0xbcd7f0);
  scene.fog = new T.FogExp2(0xcde9fe, 0.0135);
  cam.position.set(6, 15, 15);
  cam.lookAt(0, 0.24, 0);
  cam.updateMatrixWorld();
  const sun = new T.DirectionalLight(0xffebc9, 2.6);
  sun.position.set(-7, 10, -5);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.025;
  const fill = new T.DirectionalLight(0xa4d6ff, 0.75);
  fill.position.set(5, 3, -2);
  scene.add(new T.HemisphereLight(0xc6e3ff, 0x4e75a5, 1.63), sun, fill);
  const paint = new T.MeshLambertMaterial(),
    light = new T.MeshBasicMaterial();
  const ice = new T.MeshLambertMaterial({ flatShading: true });
  const geo = new T.CylinderGeometry(0.5, 0.5, 1, 8),
    pine = new T.ConeGeometry(1, 1, 6),
    rock = new T.DodecahedronGeometry(1);
  const cyan = 0x38fcff,
    white = 0xd8e8f5,
    steel = 0x53697c,
    ink = 0x172634,
    slate = 0x2a4355,
    orange = 0xff691e;
  const glow = halo();
  function lamp(root, color, x, y, z, w) {
    const l = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    l.position.set(x, y, z);
    l.scale.setScalar(w);
    root.add(l);
    return l;
  }
  function group(parent = scene) {
    const g = new T.Group();
    parent.add(g);
    return g;
  }
  let seed = 183;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const env = group(),
    a = batch(env);
  a.box(ice, 0xcfdef2, 0, -0.72, 0, 36, 0.5, 36);
  for (let i = 0; i < 440; i++) {
    const x = random() * 26 - 13,
      z = random() * 26 - 13,
      r = Math.max(Math.abs(x), Math.abs(z));
    const h = Math.max(0.17, Math.min(5, (r - 5) * 0.7)) * (0.24 + random() * 0.82) * (z > 1 ? 0.32 : 1);
    if (r < 3) continue;
    a.add(rock, ice, 0x526575, [x, -0.82, z], [h, h + 0.53, h], [0, x, 0]);
    a.add(rock, ice, 0xdfeffa, [x, -0.53, z], [h * 1.14, h + 0.29, h * 1.22], [0, x, 0]);
    if (r > 7 || ((Math.abs(x) > 4.7 || z < -4) && random() < 0.55)) {
      const h2 = (0.51 + random() * 1.45) * (z > 2 ? 0.52 : 1);
      for (let j = 0; j < 3; j++) {
        let y = h - 0.18 + h2 * (0.1 + j * 0.23),
          w = h2 * (0.255 - j * 0.049);
        a.add(pine, ice, 0x173244, [x, y, z], [w, h2 * 0.63, w]);
        a.add(
          pine,
          ice,
          j === 2 ? 0xf8fcff : 0xa7cee8,
          [x, y + 0.108 * h2, z],
          [w * 0.93, h2 * 0.53, w * 0.93],
        );
      }
    }
  }
  for (let i = 0; i < 160; i++) {
    const x = random() * 17 - 8,
      z = random() * 14 - 7;
    a.box(ice, 0xabc6d7, x, -0.474, z, 0.019, 0.014, random() * 0.39);
  }
  a.finish();
  function mast() {
    const root = group(),
      b = batch(root);
    b.box(paint, slate, 0, -0.16, 0, 0.68, 0.63, 0.71);
    for (const i of [-1, 1]) {
      for (const j of [-1, 1])
        b.rod(paint, steel, [i * 0.3, 0.05, j * 0.3], [i * 0.1, 2, j * 0.1], 0.069);
      for (let k = 0; k < 3; k++)
        b.rod(
          paint,
          orange,
          [i * (0.28 - 0.06 * k), 0.18 + 0.53 * k, 0.26 - 0.06 * k],
          [-i * (0.22 - 0.06 * k), 0.68 + 0.53 * k, 0.2 - 0.06 * k],
          0.035,
        );
    }
    b.box(paint, ink, 0, 1.95, 0, 0.71, 0.19, 0.42);
    b.box(paint, white, 0, 2.08, 0, 0.77, 0.12, 0.48);
    b.box(light, 0xff8721, 0, 1.97, 0.216, 0.59, 0.11, 0.013);
    b.rod(paint, slate, [0, 2, 0], [0, 2.8, 0], 0.05);
    b.box(light, 0xff5436, 0, 2.84, 0, 0.093, 0.17, 0.093);
    lamp(root, 0xff5322, 0, 2.85, 0, 0.68);
    lamp(root, 0xff8c25, 0, 1.95, 0.26, 0.89);
    b.finish();
    return root;
  }
  const west = mast(),
    east = mast();
  function workshop() {
    const g = group(),
      b = batch(g);
    b.box(paint, steel, 0, 0.1, 0, 1.2, 0.97, 2.48);
    b.box(paint, orange, 0, 0.43, 0, 1.23, 0.28, 2.5);
    b.box(paint, white, 0, 0.63, 0, 1.27, 0.18, 2.6);
    for (const i of [-1, 1]) {
      b.box(paint, slate, i * 0.37, 0.11, 1.26, 0.34, 0.69, 0.03);
      b.box(light, 0xffc759, i * 0.37, 0.32, 1.28, 0.27, 0.14, 0.014);
      for (let j = 0; j < 10; j++)
        b.box(paint, ink, i * 0.63, 0.052, -1.11 + j * 0.24, 0.045, 0.97, 0.056);
    }
    for (let j = 0; j < 7; j++) b.box(paint, slate, 0.2, 0.751, 0.18 + j * 0.11, 0.49, 0.07, 0.045);
    b.add(geo, paint, steel, [-0.1, 0.82, -0.64], [0.7, 0.34, 0.7]);
    b.rod(paint, ink, [-0.1, 0.9, -0.64], [-0.1, 1.37, -0.64], 0.14);
    b.add(
      new T.SphereGeometry(0.62, 20, 8, 0, Math.PI * 2, 0, 0.98),
      ice,
      white,
      [-0.1, 1.98, -1],
      [1.26, 0.88, 1.26],
      [2.06, 0, 0],
    );
    b.rod(paint, ink, [-0.1, 1.48, -0.57], [-0.1, 2.09, -1.14], 0.055);
    b.finish();
    return g;
  }
  const station = workshop();
  function tile() {
    const root = group(),
      pad = batch(root),
      head = group(root),
      gun = batch(head),
      hatch = group(root),
      door = batch(hatch);
    pad.box(paint, ink, 0, -0.36, 0, 1.675, 0.59, 1.675);
    pad.box(paint, slate, 0, -0.11, 0, 1.58, 0.21, 1.58);
    pad.add(geo, paint, ink, [0, 0.004, 0], [1.45, 0.025, 1.45], [0, Math.PI / 8, 0]);
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        pad.box(paint, steel, i * 0.648, 0.03, j * 0.648, 0.218, 0.068, 0.218);
        pad.add(geo, paint, white, [i * 0.65, 0.079, j * 0.65], [0.084, 0.037, 0.084]);
      }
    for (const i of [-1, 1]) {
      gun.box(light, cyan, 0, 0.029, i * 0.74, 0.91, 0.042, 0.05);
      door.box(light, 0xff8725, 0, 0.029, i * 0.74, 0.91, 0.042, 0.05);
      gun.box(light, cyan, i * 0.74, 0.029, 0, 0.05, 0.042, 0.91);
      door.box(light, 0xff8725, i * 0.74, 0.029, 0, 0.05, 0.042, 0.91);
      for (let j = 0; j < 7; j++)
        door.box(paint, slate, i * 0.414, 0.051, -0.39 + j * 0.13, 0.208, 0.04, 0.071);
    }
    door.add(geo, paint, 0x44505c, [0, 0.029, 0], [1.28, 0.049, 1.28], [0, Math.PI / 8, 0]);
    for (const i of [-1, 1])
      door.box(light, 0xff973b, 0, 0.088, 0, 0.098, 0.024, 0.84, [0, (i * Math.PI) / 4, 0]);
    for (const [y, w, color] of [
      [0.102, 1.22, steel],
      [0.21, 1.05, ink],
      [0.246, 0.96, cyan],
      [0.31, 0.91, slate],
    ])
      gun.add(geo, color === cyan ? light : paint, color, [0, y, 0], [w, 0.11, w]);
    gun.box(paint, ink, 0, 0.486, 0, 0.76, 0.312, 0.69);
    gun.box(paint, white, 0, 0.676, 0.096, 0.53, 0.17, 0.667, [0.09, 0, 0]);
    gun.box(light, cyan, 0, 0.574, 0.369, 0.393, 0.067, 0.038);
    for (const i of [-1, 1]) {
      gun.box(paint, white, i * 0.39, 0.58, 0, 0.17, 0.34, 0.76, [0.16, 0, 0]);
      gun.box(paint, orange, i * 0.394, 0.635, 0.135, 0.175, 0.33, 0.108, [0.16, 0, 0]);
      gun.rod(paint, ink, [i * 0.225, 0.58, 0.1], [i * 0.225, 0.89, -0.893], 0.138, true);
      gun.rod(paint, steel, [i * 0.225, 0.58, 0.1], [i * 0.225, 0.815, -0.581], 0.202, true);
      gun.box(light, cyan, i * 0.225, 0.89, -0.88, 0.154, 0.12, 0.13, [0.27, 0, 0]);
    }
    lamp(head, cyan, 0, 0.57, 0.42, 0.65);
    pad.finish();
    door.finish();
    gun.finish();
    return { root, head, hatch };
  }
  const tiles = Array.from({ length: 25 }, tile);
  function frame(color, width, h) {
    const g = group(),
      b = batch(g);
    for (const j of [-1, 1])
      for (const i of [-1, 1]) {
        b.box(light, color, i * 0.604, h, j * 0.772, 0.41, width, width);
        b.box(light, color, i * 0.772, h, j * 0.604, width, width, 0.41);
      }
    b.finish();
    return g;
  }
  const focus = frame(0xffdf78, 0.081, 0.116),
    influence = Array.from({ length: 4 }, () => frame(0xffffff, 0.04, 0.099));
  const rover = group(),
    cars = batch(rover);
  cars.box(paint, orange, 0, 0.047, 0, 1.09, 0.38, 0.62);
  cars.box(paint, white, 0.064, 0.293, 0, 0.669, 0.168, 0.609);
  cars.box(paint, ink, 0.308, 0.262, 0, 0.342, 0.137, 0.624, [0, 0, -0.178]);
  for (const side of [-1, 1]) {
    cars.box(paint, ink, 0, -0.018, side * 0.324, 1.169, 0.227, 0.15);
    for (let i = 0; i < 9; i++)
      cars.box(paint, steel, -0.51 + 0.128 * i, -0.012, side * 0.39, 0.076, 0.19, 0.07);
    cars.box(light, 0xffed97, 0.552, 0.11, 0.2 * side, 0.07, 0.11, 0.136);
  }
  cars.box(light, 0xff8b16, -0.131, 0.417, 0, 0.274, 0.054, 0.12);
  lamp(rover, 0xff6811, -0.131, 0.475, 0, 0.891);
  cars.finish();
  const dock = group(),
    deck = batch(dock);
  deck.box(paint, slate, 0, -0.35, 0, 3.953, 0.36, 1.43);
  for (const i of [-1, 1])
    for (let j = 0; j < 13; j++)
      deck.box(paint, orange, (j - 6) * 0.29, -0.152, 0.561 * i, 0.13, 0.04, 0.14, [0, 0.33, 0]);
  deck.finish();
  const drone = group(),
    jets = batch(drone);
  jets.add(rock, paint, ink, [0, 0, 0.021], [0.39, 0.31, 0.76]);
  for (const i of [-1, 1]) {
    jets.box(paint, 0xbe2420, i * 0.465, 0, 0, 0.78, 0.141, 0.41, [0, 0.452 * i, 0]);
    jets.box(paint, ink, i * 0.791, 0.101, -0.182, 0.22, 0.299, 0.75);
    jets.box(light, 0xff4626, i * 0.791, 0.101, 0.21, 0.161, 0.149, 0.049);
  }
  jets.box(light, 0xff543d, 0, 0.067, 0.609, 0.364, 0.104, 0.108);
  lamp(drone, 0xff2209, 0, 0.131, 0.66, 0.94);
  jets.finish();
  const beam = Array.from({ length: 6 }, (_, i) => {
    const color = i ? cyan : 0xff5b32;
    const b = new T.Mesh(new T.CylinderGeometry(0.017, 0.019, 1, 5), new T.MeshBasicMaterial({ color }));
    scene.add(b);
    return b;
  });
  const target = new T.Mesh(
    new T.RingGeometry(0.659, 0.725, 32),
    new T.MeshBasicMaterial({ side: T.DoubleSide, color: 0xff4414 }),
  );
  target.rotation.x = -Math.PI / 2;
  scene.add(target);
  let offset = 0,
    previous = -1,
    shadow = "",
    cacheKey = "";
  // The camera never moves during a wave. Cache the snowfield and artillery
  // in a multisampled target, leaving only aircraft, lasers and the rover live.
  const backdrop = scene.background,
    live = [rover, drone, target, ...beam];
  const buffer = new T.WebGLRenderTarget(2, 2, { samples: 4 });
  buffer.texture.colorSpace = T.SRGBColorSpace;
  const fixed = scene.children.filter((item) => !item.isLight && !live.includes(item));
  // A restored context has no copy of the offscreen layer, even at the same size.
  canvas.addEventListener("webglcontextrestored", () => {
    cacheKey = "";
    shadow = "";
    previous = -1;
  });
  function draw(s) {
    if (gl.isContextLost() || !canvas.clientWidth || !canvas.clientHeight) return;
    scene.background = backdrop;
    for (const item of fixed) item.visible = true;
    const m = maps[s.level],
      ratio = canvas.clientWidth / canvas.clientHeight || 1.6;
    const h = 2.31 + 0.724 * m.rows + (m.cols - m.rows) * 0.19;
    if (previous !== h * ratio + canvas.clientWidth) {
      previous = h * ratio + canvas.clientWidth;
      const res = Math.min(576, Math.max(340, Math.round(canvas.clientHeight)));
      renderer.setSize(Math.round(res * ratio), res, false);
      Object.assign(cam, { top: h, bottom: -h, left: -h * ratio, right: h * ratio });
      cam.updateProjectionMatrix();
    }
    const x = (m.cols * spacing) / 2,
      z = (m.rows * spacing) / 2;
    east.position.set(x + 0.59, 0.019, -z * 0.551);
    west.position.set(-x - 0.59, 0.019, z * 0.38);
    station.position.set(x + 1.23, 0, z * 0.51);
    dock.position.z = z + 0.771;
    const combat = s.wave > 0 || s.left > 0;
    const touches = neighbors(m, s.focus);
    for (const [i, obj] of tiles.entries()) {
      obj.root.visible = i < s.cells.length;
      if (!obj.root.visible) continue;
      const [px, pz] = mount(m, i);
      obj.root.position.set(px, 0, pz);
      obj.hatch.visible = !s.cells[i];
      obj.head.visible = s.cells[i];
      obj.head.rotation.y = combat ? Math.atan2(px, pz + z + 1.4) : -0.4 + px * 0.13;
    }
    [focus, ...influence].forEach((g, i) => {
      g.visible = !combat && i < touches.length;
      if (g.visible) {
        const [px, pz] = mount(m, touches[i]);
        g.position.set(px, 0, pz);
      }
    });
    const progress = 1 - s.left / period(s);
    const to = s.position ? 1 : -1;
    offset = to * (s.evaded ? 1 - 2 * Math.max(0, 1 - (s.elapsed - offsetStart) * 4) : 1);
    rover.position.set(offset, 0, z + 0.755);
    drone.visible = combat;
    drone.position.set(
      Math.sin(s.elapsed) * 1.64,
      1.53 + Math.sin(s.elapsed * 3) * 0.124,
      -z - 1.32 + progress * 2.6,
    );
    drone.rotation.z = -Math.cos(s.elapsed) * 0.228;
    target.visible = combat;
    target.position.set(s.evaded ? -to : to, 0.077, z + 0.76);
    target.material.color.set(ready(s) ? 0xffbb0d : 0xff492b);
    beam.forEach((b, i) => {
      b.visible = combat && (i === 0 || progress > 0.24);
      if (!b.visible) return;
      const index = (s.wave * 3 + i * 7) % s.cells.length;
      const [tx, tz] = mount(m, index);
      const start = i ? new V(tx, 0.718, tz) : target.position;
      const end = drone.position.clone();
      end.x += i ? 0.165 * Math.cos(i) : 0;
      b.position.copy(start).lerp(end, 0.5);
      b.quaternion.setFromUnitVectors(new V(0, 1, 0), end.clone().sub(start).normalize());
      const w = i ? 0.37 + Math.abs(Math.sin(i + s.elapsed * 6)) * 0.84 : ready(s) ? 1.8 : 1;
      b.scale.set(w, start.distanceTo(end), w);
    });
    const state = s.level + ":" + s.cells.map(Number).join("");
    if (state !== shadow) {
      shadow = state;
      renderer.shadowMap.needsUpdate = true;
    }
    if (combat) {
      const id = state + ":" + previous;
      if (cacheKey !== id) {
        const flags = live.map((item) => item.visible);
        for (const item of live) item.visible = false;
        buffer.setSize(canvas.width, canvas.height);
        renderer.setRenderTarget(buffer);
        renderer.render(scene, cam);
        renderer.setRenderTarget(null);
        live.forEach((item, i) => (item.visible = flags[i]));
        cacheKey = id;
      }
      for (const item of fixed) item.visible = false;
      scene.background = buffer.texture;
    }
    renderer.render(scene, cam);
  }
  let offsetStart = 0,
    lastPos = 0;
  return {
    draw(s) {
      if (lastPos !== s.position) {
        offsetStart = s.elapsed;
        lastPos = s.position;
      }
      draw(s);
    },
    pick(s, u, v) {
      const m = maps[s.level],
        ray = new T.Raycaster();
      ray.setFromCamera({ x: u * 2 - 1, y: 1 - v * 2 }, cam);
      const plane = ray.ray.intersectPlane(new T.Plane(new V(0, 1, 0), -0.216), new V());
      const col = Math.floor(m.cols / 2 + plane.x / spacing),
        row = Math.floor(m.rows / 2 + plane.z / spacing);
      return col < 0 || col >= m.cols || row < 0 || row >= m.rows ? -1 : row * m.cols + col;
    },
  };
}
function basic(canvas) {
  const ctx = canvas.getContext("2d");
  canvas.width = 900;
  canvas.height = 600;
  function coords(s, i) {
    const m = maps[s.level],
      d = 425 / m.rows;
    return [
      450 + d * ((i % m.cols) - m.cols / 2),
      87 + d * (Math.floor(i / m.cols) - m.rows / 2) + 212,
      d,
    ];
  }
  return {
    draw(s) {
      ctx.fillStyle = "#18354d";
      ctx.fillRect(0, 0, 900, 600);
      s.cells.forEach((on, i) => {
        const [x, y, d] = coords(s, i);
        ctx.fillStyle = on ? "#387a88" : "#502e25";
        ctx.fillRect(x + 2, y + 2, d - 4, d - 4);
        ctx.strokeStyle = s.focus === i ? "#ffde72" : "#92b4d2";
        ctx.lineWidth = s.focus === i ? 7 : 2;
        ctx.strokeRect(x + 6, y + 6, d - 12, d - 12);
        ctx.font = "bold 35px system-ui";
        ctx.fillStyle = on ? "#53ffff" : "#ff9b5c";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(on ? "▲" : "×", x + d / 2, y + d / 2);
      });
      ctx.fillStyle = ready(s) ? "#ffce58" : "#bfdde5";
      ctx.fillRect(s.position ? 480 : 360, 530, 60, 32);
    },
    pick(s, u, v) {
      return s.cells.findIndex((_, i) => {
        const [x, y, d] = coords(s, i);
        return u * 900 >= x && u * 900 < x + d && v * 600 >= y && v * 600 < y + d;
      });
    },
  };
}
