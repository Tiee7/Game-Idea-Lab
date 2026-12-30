import * as T from "../vendor/three.module.min.js";
import { batch, halo } from "../three-shapes.js";
import { roads, fires, size, route } from "./game.js";
const colors = [0x05efec, 0xffbb05, 0xfb79ec],
  PI = Math.PI,
  angle = (2 * PI) / size;
function node(i, extra = 0) {
  return [-Math.sin(i * angle) * (5.94 + extra), 0, Math.cos(i * angle) * (4.02 + extra)];
}
export function build(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) return flat(canvas);
  const r = new T.WebGLRenderer({ canvas, context: gl });
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFShadowMap;
  const cam = new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 90),
    scene = new T.Scene(),
    back = new T.Scene();
  cam.position.set(0, 15.56, 13);
  cam.lookAt(0, 0.25, 0);
  cam.updateMatrixWorld();
  const buffer = new T.WebGLRenderTarget(2, 2, { samples: 4 });
  buffer.texture.colorSpace = T.SRGBColorSpace;
  back.background = new T.Color(0xd5884a);
  for (const layer of [back, scene]) {
    const key = new T.DirectionalLight(0xffedd0, 2.36);
    key.position.set(-8, 10, -2);
    const fill = new T.DirectionalLight(0xb1beef, 0.79);
    fill.position.set(2, 1, 5);
    layer.add(key, fill, new T.HemisphereLight(0xd9dbff, 0xbb9f94, 1.31));
    if (layer === back) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.normalBias = 0.018;
      Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11 });
    }
  }
  const mat = new T.MeshLambertMaterial({ flatShading: true }),
    light = new T.MeshBasicMaterial();
  const rock = new T.DodecahedronGeometry(),
    orb = new T.IcosahedronGeometry(1, 1),
    leaf = new T.OctahedronGeometry();
  const plinth = new T.CylinderGeometry(0.5, 0.5, 1, 12),
    cap = new T.SphereGeometry(1, 16, 9, 0, 2 * PI, 0, PI * 0.52),
    wall = new T.CylinderGeometry(0.41, 0.56, 1, 8);
  const sand = 0xe6aa69,
    clay = 0xbe6741,
    lightStone = 0xffdfa5,
    gold = 0xffb634,
    shadow = 0x522d29,
    sea = 0x077d80;
  let seed = 39;
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const glow = halo();
  function group(parent = scene) {
    const g = new T.Group();
    parent.add(g);
    return g;
  }
  function shine(parent, color, w, x, y, z) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    s.scale.setScalar(w);
    s.position.set(x, y, z);
    parent.add(s);
  }
  function shade(parent, w, h) {
    const a = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0x381c22, map: glow }),
    );
    a.position.set(0.109, 0.102, 0.099);
    a.rotation.x = -PI / 2;
    parent.add(a);
  }
  const b = batch(back);
  b.box(mat, sand, 0, -0.25, 0, 32, 0.28, 25);
  for (let i = 0; i < 380; i++) {
    const x = rand() * 23 - 11.5,
      z = rand() * 17 - 8.5,
      r = Math.hypot(x / 5.9, z / 4.02);
    if (r > 1.25) {
      const h = (0.28 + rand() * 1.08) * (r - 1) * (z > 1 ? 0.55 : 1);
      b.add(rock, mat, clay, [x, -0.24, z], [1.1, h, 1.13], [0, x, 0]);
      b.add(rock, mat, 0xe9a75c, [x, -0.08, z], [1.18, h * 0.992, 1.16], [0, x, 0]);
    }
    if (r > 0.76 && r < 1.29) b.add(rock, mat, clay, [x, -0.06, z], [0.09, 0.094, 0.141], [0, x, 0]);
  }
  for (let i = 0; i < 520; i++) {
    const x = rand() * 15 - 7.5,
      z = rand() * 12 - 6;
    b.box(
      mat,
      i % 2 ? 0xf1c07b : 0xd19958,
      x,
      -0.101,
      z,
      0.018 + rand() * 0.113,
      0.015,
      0.012 + rand() * 0.033,
      [0, 0.31, 0.02],
    );
  }
  // Terraced walls and the stone watch-posts on the canyon rim.
  for (const i of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const z = (k - 3) * 2.2,
        x = i * (7.84 + 0.27 * Math.sin(k));
      const h = 1.46 + rand() * (z > 1 ? 0.5 : 2.9);
      b.add(wall, mat, 0x983d26, [x, h * 0.5 - 0.2, z], [2.1, h, 2.27]);
      b.add(wall, mat, 0xd27039, [x, h - 0.25, z], [1.89, 0.548, 2.013]);
      b.add(wall, mat, 0xe9964e, [x, h, z], [1.87, 0.22, 2.01]);
      for (let j = 0; j < 7; j++) {
        const nx = x - i * (0.47 + rand()),
          w = 0.137 + rand() * 0.39;
        b.add(rock, mat, j % 2 ? clay : sand, [nx, 0.16, z + Math.sin(j)], [w, w, w]);
      }
    }
  }
  b.add(plinth, mat, 0xc08b5b, [-0.92, -0.05, 0.371], [7.48, 0.29, 4.47]);
  b.add(plinth, mat, 0x69c9a5, [-0.92, 0.088, 0.371], [6.98, 0.074, 4.12]);
  b.add(plinth, mat, 0x0fa9a4, [-1.13, 0.117, 0.4], [6.38, 0.044, 3.79]);
  b.add(plinth, mat, sea, [-1.64, 0.135, 0.43], [4.63, 0.023, 3.07]);
  for (let i = 0; i < 86; i++) {
    const a = rand() * PI * 2,
      t = Math.sqrt(rand());
    b.box(
      mat,
      0x91ebcc,
      -1.18 + Math.cos(a) * 2.91 * t,
      0.161,
      0.35 + Math.sin(a) * 1.78 * t,
      0.041 + rand() * 0.261,
      0.008,
      0.019,
    );
  }
  function palm(x, z, h) {
    const color = [0x426834, 0x277451, 0x688d43, 0x349162];
    const dx = 0.21 * Math.sin(x * 2);
    b.rod(mat, 0x784222, [x, -0.19, z], [x + dx, h * 0.52, z], 0.139, true);
    b.rod(mat, 0x764126, [x + dx, h * 0.52, z], [x + dx * 1.4, h, z], 0.112, true);
    for (let j = 0; j < 9; j++) {
      const a = j * 2.41,
        r = 0.47 + rand() * 0.1;
      const [px, pz] = [x + dx * 1.4 + Math.sin(a) * r, z + Math.cos(a) * r];
      b.add(
        leaf,
        mat,
        color[j % 4],
        [px, h - 0.028 * j, pz],
        [0.224, 0.089, r * 1.29],
        new T.Quaternion().setFromEuler(new T.Euler(0.076 * j - 0.18, a, 0, "YXZ")),
      );
    }
    b.add(orb, mat, 0x724127, [x + dx * 1.41, h - 0.26, z + 0.094], [0.161, 0.196, 0.159]);
  }
  for (const item of [
    [-3.74, -0.58, 1.29],
    [-2.81, -1.02, 1.72],
    [-3.78, 1.42, 1.13],
    [1.47, 1.69, 1.35],
    [3.46, 0.58, 1.41],
    [-5.64, -3.31, 1.54],
    [5.87, 3.18, 1.79],
    [-5.8, 3.51, 1.11],
  ])
    palm(...item);
  function palace(x, z, w, h, crowned) {
    b.box(mat, 0xf6c67c, x, h / 2 - 0.06, z, w, h, w * 0.91);
    b.box(mat, clay, x, h - 0.14, z, w * 1.072, 0.13, w);
    b.box(mat, lightStone, x, h, z, w * 1.034, 0.14, w * 0.988);
    for (let i = -1; i <= 1; i++) {
      b.box(mat, shadow, x + i * w * 0.26, h * 0.636, z + w * 0.46, w * 0.114, 0.278, 0.033);
      b.box(mat, sea, x + i * w * 0.26, h * 0.615, z + w * 0.478, w * 0.076, 0.218, 0.03);
      b.box(mat, shadow, x - w * 0.506, h * 0.636, z + i * w * 0.26, 0.034, 0.24, w * 0.131);
      b.box(mat, shadow, x + w * 0.506, h * 0.636, z + i * w * 0.26, 0.034, 0.24, w * 0.131);
    }
    if (crowned) {
      b.add(plinth, mat, gold, [x, h + 0.1, z], [w * 0.94, 0.141, w * 0.94]);
      b.add(cap, mat, sea, [x, h + 0.131, z], [w * 0.43, w * 0.437, w * 0.43]);
      b.add(leaf, mat, gold, [x, h + w * 0.46 + 0.169, z], [0.112, 0.276, 0.112]);
    } else
      for (let j = 0; j < 4; j++)
        for (const i of [-1, 1])
          b.box(
            mat,
            lightStone,
            x + (j - 1.5) * w * 0.278,
            h + 0.117,
            z + i * 0.422 * w,
            w * 0.143,
            0.152,
            0.12,
          );
  }
  palace(1.4, -1.01, 1.84, 1.572, true);
  palace(0.09, -0.994, 0.912, 0.901, false);
  palace(2.842, -0.55, 1.169, 1.18, false);
  palace(0.911, 0.161, 1.126, 0.729, false);
  palace(2.15, 0.587, 1.01, 0.894, true);
  palace(2.751, -1.46, 0.719, 2.012, true);
  palace(0.19, -1.722, 0.57, 1.853, true);
  for (let i = 0; i < size; i++) {
    const [x, , z] = node(i);
    const [dx, , dz] = node(i + 0.51),
      [tx, , tz] = node(i + 1);
    b.rod(mat, 0x8c4a37, [x, -0.12, z], [tx, -0.12, tz], 0.264);
    b.add(plinth, mat, clay, [x, -0.05, z], [1.474, 0.191, 1.474]);
    b.add(plinth, mat, lightStone, [x, 0.028, z], [1.429, 0.071, 1.429]);
    b.add(plinth, mat, 0xb67945, [x, 0.065, z], [1.263, 0.022, 1.263]);
    b.add(plinth, mat, 0xf0c17c, [x, 0.081, z], [1.204, 0.021, 1.204]);
    for (const j of [-1, 1]) {
      const a = Math.atan2(tz - z, tx - x);
      b.rod(
        mat,
        shadow,
        [x + 0.243 * Math.cos(a), 0.099, z + 0.243 * Math.sin(a)],
        [
          x - 0.181 * Math.cos(a) + j * 0.192 * Math.sin(a),
          0.099,
          z - 0.181 * Math.sin(a) - j * 0.192 * Math.cos(a),
        ],
        0.072,
      );
    }
    b.add(leaf, mat, gold, [dx, 0.066, dz], [0.1, 0.082, 0.103]);
  }
  b.finish();
  function caravan(index) {
    const color = colors[index],
      g = group(),
      c = batch(g),
      body = [0xc5813f, 0x9f5033, 0xf1b664][index];
    shade(g, 2.32, 1.67);
    c.add(orb, mat, body, [0, 0.698, 0], [0.491, 0.263, 0.213]);
    c.add(orb, mat, body, [-0.102, 0.879, 0], [0.217, 0.25, 0.141]);
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) {
        const x = i * 0.264,
          z = j * 0.115;
        c.rod(mat, body, [x, 0.729, z], [x - 0.033, 0.37, z], 0.117, true);
        c.rod(mat, body, [x - 0.033, 0.37, z], [x + 0.023 * j, 0.154, z], 0.068, true);
        c.box(mat, shadow, x + 0.051 * j, 0.138, z, 0.127, 0.088, 0.071);
      }
      c.box(mat, 0x49201d, -0.056, 0.814, i * 0.197, 0.531, 0.281, 0.079);
      c.box(light, color, -0.055, 0.817, i * 0.246, 0.474, 0.236, 0.036);
      c.box(mat, gold, -0.058, 0.829, i * 0.269, 0.044, 0.263, 0.017);
    }
    c.box(mat, shadow, -0.05, 0.98, 0, 0.492, 0.141, 0.466);
    c.box(light, color, -0.051, 1.061, 0, 0.454, 0.109, 0.435);
    c.box(mat, gold, -0.051, 1.124, 0, 0.041, 0.028, 0.44);
    for (const k of [-1, 1]) {
      c.box(mat, shadow, -0.051 + 0.163 * k, 1.123, 0, 0.029, 0.024, 0.457);
      c.box(mat, gold, -0.051 + 0.163 * k, 1.141, 0, 0.019, 0.019, 0.4);
      c.add(orb, mat, clay, [-0.271, 0.639, k * 0.221], [0.092, 0.113, 0.091]);
    }
    c.rod(mat, body, [0.271, 0.612, 0], [0.526, 0.846, 0], 0.194, true);
    c.rod(mat, body, [0.52, 0.775, 0], [0.536, 1.275, 0], 0.148, true);
    c.add(orb, mat, body, [0.592, 1.267, 0], [0.178, 0.122, 0.104]);
    c.add(orb, mat, 0xe3b067, [0.733, 1.236, 0], [0.107, 0.078, 0.091]);
    c.box(mat, shadow, 0.681, 1.261, 0, 0.028, 0.154, 0.192);
    for (const i of [-1, 1]) {
      c.add(leaf, mat, body, [0.49, 1.369, i * 0.072], [0.074, 0.109, 0.04], [0, 0, 0.386]);
      c.add(orb, mat, shadow, [0.602, 1.293, i * 0.092], [0.028, 0.029, 0.021]);
    }
    c.rod(mat, shadow, [-0.38, 0.709, 0], [-0.551, 0.391, 0.05], 0.052, true);
    c.finish();
    return g;
  }
  function raider() {
    const g = group(),
      c = batch(g),
      black = 0x211a28;
    shade(g, 1.88, 1.78);
    c.add(wall, mat, black, [0, 0.39, 0], [0.643, 0.6, 0.584]);
    c.add(orb, mat, black, [0, 0.816, 0], [0.288, 0.334, 0.252]);
    c.box(mat, 0x090a11, 0, 0.837, 0.211, 0.376, 0.123, 0.079);
    c.box(light, 0xff5825, 0, 0.837, 0.256, 0.243, 0.042, 0.019);
    c.rod(mat, 0x543334, [-0.24, 0.238, 0.189], [0.23, 0.625, 0.192], 0.117);
    c.rod(mat, black, [0.38, 0.175, 0], [0.38, 1.03, 0], 0.056, true);
    c.add(leaf, mat, 0xb5b3a4, [0.38, 1.061, 0], [0.087, 0.267, 0.064]);
    c.finish();
    return g;
  }
  const team = colors.map((_, i) => caravan(i)),
    raiders = Array.from({ length: 7 }, raider);
  const flags = colors.map((color) => {
    const g = group(),
      c = batch(g);
    c.add(plinth, mat, shadow, [0, 0.031, 0], [0.525, 0.268, 0.521]);
    c.rod(mat, 0x553422, [0, 0.09, 0], [0, 1.62, 0], 0.056, true);
    c.box(light, color, 0.29, 1.303, 0, 0.565, 0.468, 0.031, [0.147, -0.01, -0.09]);
    c.box(mat, gold, 0.121, 1.32, 0.021, 0.046, 0.49, 0.037);
    c.add(leaf, mat, gold, [0, 1.68, 0], [0.098, 0.154, 0.089]);
    c.finish();
    return g;
  });
  const fire = Array.from({ length: 4 }, () => {
    const g = group(),
      c = batch(g);
    c.add(plinth, light, 0xe12703, [0, 0.109, 0], [1.316, 0.032, 1.316]);
    for (let j = 0; j < 8; j++) {
      const a = (j * PI) / 4;
      c.add(
        leaf,
        light,
        j % 2 ? 0xff6b05 : 0xffcd23,
        [Math.sin(a) * 0.48, 0.311, Math.cos(a) * 0.48],
        [0.129, 0.273, 0.15],
      );
    }
    for (const i of [-1, 1]) c.box(light, 0xfff9d5, 0, 0.155, 0, 0.654, 0.041, 0.115, [0, i * 0.785, 0]);
    shine(g, 0xff4c00, 1.44, 0, 0.38, 0);
    c.finish();
    return g;
  });
  const landing = colors.map((color) => {
    const f = new T.Mesh(new T.RingGeometry(0.585, 0.749, 28), new T.MeshBasicMaterial({ color }));
    f.rotation.x = -PI / 2;
    scene.add(f);
    return f;
  });
  let cache = 0;
  const projected = [];
  // A restored context has no copy of the offscreen layer, even at the same size.
  canvas.addEventListener("webglcontextrestored", () => {
    cache = 0;
  });
  function draw(s, anim = null) {
    if (gl.isContextLost() || !canvas.clientWidth || !canvas.clientHeight) return;
    const ratio = canvas.clientWidth / canvas.clientHeight,
      h = Math.max(5.04, 7.26 / ratio);
    if (cache !== canvas.clientWidth + ratio) {
      cache = canvas.clientWidth + ratio;
      Object.assign(cam, { top: h, bottom: -h, left: -h * ratio, right: h * ratio });
      cam.updateProjectionMatrix();
      const height = Math.min(650, Math.max(390, Math.round(canvas.clientHeight * 1.1)));
      r.setSize(Math.round(height * ratio), height, false);
      buffer.setSize(canvas.width, canvas.height);
      r.setRenderTarget(buffer);
      r.render(back, cam);
      r.setRenderTarget(null);
      scene.background = buffer.texture;
    }
    const map = roads[s.level],
      hot = fires(s);
    [raiders, fire].forEach((arr, j) =>
      arr.forEach((g, i) => {
        const index = (j ? hot : s.raiders)[i];
        g.visible = index !== undefined;
        if (g.visible) g.position.set(...node(index));
      }),
    );
    flags.forEach((g, i) => {
      g.position.set(...node(map.dest[i], 0.812));
      g.visible = s.team[i] !== -1;
    });
    team.forEach((g, i) => {
      const moving = anim && anim.i === i;
      const p = moving ? anim.from + (anim.jump ? 2 : 1) * anim.t : s.team[i];
      g.visible = p >= 0;
      if (!g.visible) {
        landing[i].visible = false;
        projected[i] = null;
        return;
      }
      g.position.set(...node(p));
      g.rotation.y = PI - Math.atan2(Math.sin(p * angle) * 4.02, Math.cos(p * angle) * 5.94);
      if (moving) g.position.y = Math.sin(anim.t * PI) * (anim.jump ? 1.11 : 0.16);
      const place = g.position.clone();
      place.y += 0.82;
      place.project(cam);
      projected[i] = [(place.x + 1) / 2, (1 - place.y) / 2];
      const path = route(s, i);
      landing[i].visible = !!path && !path.stopped && !path.danger && !moving;
      if (landing[i].visible) {
        landing[i].position.set(...node(path.to));
        landing[i].position.y = 0.114;
      }
    });
    r.render(scene, cam);
  }
  return { draw, projected };
}
function flat(canvas) {
  canvas.width = 930;
  canvas.height = 620;
  const c = canvas.getContext("2d"),
    projected = [];
  function mark(i, col, txt, r) {
    const [x, , z] = node(i);
    c.fillStyle = col;
    c.beginPath();
    c.arc(465 + x * 63, 310 + z * 59, r, 0, 2 * PI);
    c.fill();
    c.fillStyle = "#241823";
    c.font = "bold 26px system-ui";
    c.textAlign = "center";
    c.fillText(txt, 465 + x * 63, 320 + z * 59);
  }
  return {
    projected,
    draw(s) {
      c.fillStyle = "#754e35";
      c.fillRect(0, 0, 930, 620);
      for (let i = 0; i < size; i++) mark(i, "#d3a77b", "", 41);
      const palette = ["#75f3ec", "#f8b32e", "#ffc1fd"];
      roads[s.level].dest.forEach((n, i) => mark(n, palette[i], "旗", 37));
      fires(s).forEach((i) => mark(i, "#ff4928", "×", 38));
      s.raiders.forEach((i) => mark(i, "#8d8797", "盗", 31));
      s.team.forEach((n, i) => {
        projected[i] = null;
        if (n < 0) return;
        const [x, , z] = node(n);
        projected[i] = [0.5 + (x * 63) / 930, 0.5 + (z * 59) / 620];
        mark(n, palette[i], "" + (i + 1), 36);
      });
    },
  };
}
