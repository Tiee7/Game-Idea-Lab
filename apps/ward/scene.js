import * as T from "../vendor/three.module.min.js";
import { batch, texture, halo } from "../three-shapes.js";
import { sites, routes, chapters, storm, links } from "./game.js";
const V = T.Vector3,
  PI = Math.PI,
  nodes = sites.map(([x, z]) => new V(x, 0, z * 1.39));
let seed = 81;
const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
function mist(c, w, h) {
  const sky = c.createLinearGradient(0, 0, 0, h);
  for (const [p, x] of [
    [0, "#101835"],
    [0.19, "#455482"],
    [0.38, "#9f84b0"],
    [0.54, "#3b4974"],
    [0.86, "#111e41"],
    [1, "#060f24"],
  ])
    sky.addColorStop(p, x);
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  function moon(x, y, r) {
    const glow = c.createRadialGradient(x, y, r * 0.2, x, y, r * 5);
    glow.addColorStop(0, "#fcdbc9af");
    glow.addColorStop(0.3, "#fce8da41");
    glow.addColorStop(1, "#fce8da00");
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#fae8c9";
    c.beginPath();
    c.arc(x, y, r, 0, 2 * PI);
    c.fill();
  }
  moon(w * 0.374, h * 0.166, h * 0.071);
  for (let i = 0; i < 680; i++) {
    const x = rand() * w,
      y = rand() * h * 0.4;
    c.fillStyle = "rgba(202,242,251," + rand() + ")";
    c.fillRect(x, y, 1 + rand() * 1.5, 1 + rand());
  }
  for (let j = 0; j < 5; j++) {
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w + 30; x += 11) {
      const edge = Math.abs(x / w - 0.45) * 2;
      c.lineTo(
        x,
        h *
          (0.31 +
            0.046 * j -
            (0.042 + edge * 0.117) *
              Math.abs(Math.sin(x / 142 + j * 6.11) * Math.cos(x / 72 + j * 42.18)) -
            0.013 * rand()),
      );
    }
    c.lineTo(w, h);
    c.closePath();
    const g = c.createLinearGradient(0, h * 0.19, 0, h * 0.63);
    g.addColorStop(0, "#241d49c2");
    g.addColorStop(0.6, "#181e4e82");
    g.addColorStop(1, "#15214600");
    c.fillStyle = g;
    c.fill();
  }
  for (let i = 0; i < 1340; i++) {
    const x = rand() * w,
      y = (0.44 + rand() * 0.56) * h;
    c.fillStyle = rand() < 0.8 ? "#4972af41" : "#cbbce327";
    c.fillRect(x, y, 1 + rand() * 22, 1 + rand() * 1.5);
    if (Math.abs(x / w - 0.374) < 0.026 + rand() * 0.04) {
      c.fillStyle = "#fdd98f6f";
      c.fillRect(x, y, rand() * 19, 1);
    }
  }
  for (let i = 0; i < 780; i++) {
    const x = rand() * w,
      y = rand() * h,
      r = rand() * 9 + 2;
    if (Math.hypot(x - w * 0.374, y - h * 0.166) < h * 0.079 || (y < h * 0.32 && i % 3 !== 0)) continue;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "#ffeb93f8");
    g.addColorStop(0.21, "#ff9b64bb");
    g.addColorStop(0.5, "#ff76472a");
    g.addColorStop(1, "#f1652600");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
export function build(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) return flat(canvas);
  const r = new T.WebGLRenderer({ canvas, context: gl }),
    cam = new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 90),
    scene = new T.Scene(),
    back = new T.Scene();
  cam.position.set(0, 13, 18);
  cam.lookAt(0, 0.35, 0);
  cam.updateMatrixWorld();
  const buffer = new T.WebGLRenderTarget(2, 2, { samples: 4 });
  buffer.texture.colorSpace = T.SRGBColorSpace;
  back.background = texture(1600, 1000, mist);
  for (const layer of [back, scene]) {
    const key = new T.DirectionalLight(0xffdfde, 2.28);
    key.position.set(-6, 10, -4);
    const fill = new T.DirectionalLight(0x93b2fa, 1.067);
    fill.position.set(4, 3, 6);
    layer.add(key, fill, new T.HemisphereLight(0xc8c3ff, 0x924e83, 1.18));
  }
  const mat = new T.MeshLambertMaterial({ flatShading: true }),
    light = new T.MeshBasicMaterial();
  const rock = new T.DodecahedronGeometry(),
    orb = new T.IcosahedronGeometry(1, 1),
    leaf = new T.OctahedronGeometry();
  const disc = new T.CylinderGeometry(0.5, 0.5, 1, 18),
    spire = new T.ConeGeometry(1, 1, 6),
    cap = new T.ConeGeometry(1, 1, 4);
  const ink = 0x171635,
    stone = 0x645a80,
    blue = 0x2c3963,
    gold = 0xf6a55a,
    amber = 0xffd88a,
    cyan = 0x64ffe6;
  const glow = halo();
  function group(parent = scene) {
    const g = new T.Group();
    parent.add(g);
    return g;
  }
  function shine(parent, color, w, x, y, z) {
    const a = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    a.scale.setScalar(w);
    a.position.set(x, y, z);
    parent.add(a);
  }
  const b = batch(back);
  function sakura(x, z, h) {
    const dx = Math.sign(x || 1) * 0.17;
    b.rod(mat, ink, [x, 0, z], [x + dx, h * 0.54, z], 0.124, true);
    for (let j = 0; j < 5; j++) {
      const a = j * 1.83,
        r = 0.16 + rand() * 0.325;
      const tx = x + dx + Math.cos(a) * r,
        ty = h * (0.68 + rand() * 0.34),
        tz = z + Math.sin(a) * r;
      b.rod(mat, ink, [x + dx, h * 0.458, z], [tx, ty, tz], 0.058, true);
      for (let k = 0; k < 3; k++)
        b.add(
          rock,
          mat,
          [0xbd3874, 0xff669e, 0xff9dc3][k],
          [tx + 0.083 * rand(), ty + 0.069 * k, tz],
          [0.358 - k * 0.055, 0.21 - k * 0.017, 0.28],
          [0, rand() * 6, 0],
        );
    }
  }
  function pavilion(x, z, h) {
    for (let i = 0; i < h; i++) {
      const y = i * 0.502,
        w = 0.75 - 0.103 * i;
      b.box(mat, ink, x, y + 0.233, z, w, 0.52, w);
      for (const j of [-1, 1]) {
        b.box(light, amber, x + 0.161 * j, y + 0.289, z + w * 0.51, 0.139, 0.235, 0.025);
        b.box(light, gold, x + w * 0.51 * j, y + 0.274, z, 0.028, 0.256, 0.26);
        b.box(mat, 0x982a48, x + j * w * 0.49, y + 0.28, z + w * 0.518, 0.068, 0.467, 0.07);
        for (const k of [-1, 1]) {
          b.rod(mat, gold, [x, y + 0.47, z], [x + j * w * 0.762, y + 0.499, z + k * w * 0.762], 0.04);
          b.rod(
            mat,
            blue,
            [x + j * w * 0.655, y + 0.479, z + k * w * 0.655],
            [x + j * w * 0.887, y + 0.603, z + k * w * 0.887],
            0.071,
          );
        }
      }
      b.add(cap, mat, 0x31537d, [x, y + 0.647, z], [w * 1.189, 0.365, w * 1.189], [0, PI * 0.25, 0]);
    }
    b.add(leaf, mat, gold, [x, h * 0.502 + 0.318, z], [0.061, 0.417, 0.061]);
    shine(back, gold, 1.115, x, 0.43, z + 0.42);
  }
  function lantern(x, z, h) {
    b.rod(mat, ink, [x, 0, z], [x, h, z], 0.061, true);
    b.box(mat, ink, x, h, z, 0.244, 0.049, 0.244);
    b.box(light, amber, x, h + 0.121, z, 0.167, 0.191, 0.167);
    b.add(cap, mat, 0x2b3156, [x, h + 0.256, z], [0.216, 0.158, 0.216], [0, PI * 0.25, 0]);
    shine(back, 0xff9524, 0.93, x, h + 0.142, z + 0.067);
  }
  for (const [i, { x, z }] of nodes.entries()) {
    b.add(disc, mat, blue, [x, -0.106, z], [2.23, 0.192, 2.23]);
    b.add(disc, mat, 0x559395, [x, -0.01, z], [2.081, 0.105, 2.081]);
    b.add(disc, mat, 0x263e61, [x, 0.055, z], [1.736, 0.071, 1.736]);
    for (let j = 0; j < 14; j++) {
      const a = (j * 2 * PI) / 14,
        dx = x + 0.926 * Math.cos(a),
        dz = z + 0.925 * Math.sin(a);
      b.add(
        rock,
        mat,
        j % 3 ? 0x27224b : stone,
        [dx, -0.434, dz],
        [0.216, 0.349 + rand() * 0.381, 0.219],
        [0, a, 0],
      );
      b.add(rock, mat, j % 3 ? 0x47958c : 0x3c756a, [dx, -0.054, dz], [0.236, 0.169, 0.247]);
      if (j % 5 === 0) {
        b.rod(light, 0x93dadd, [dx, -0.139, dz], [dx, -0.344 - rand() * 0.633, dz], 0.018);
        b.add(leaf, light, amber, [dx, -0.562, dz], [0.03, 0.061, 0.03]);
      }
    }
    if (i === 0 || i === 8) pavilion(x + (i === 8 ? 0.392 : -0.455), z - 0.423, i === 8 ? 3 : 1);
    else if (i !== 4) sakura(x + (i % 2 ? 0.633 : -0.633), z - 0.548, 1 + rand() * 0.307);
    lantern(x + 0.694, z + 0.386, 0.352);
    lantern(x - 0.696, z + 0.401, 0.362);
    for (let j = 0; j < 12; j++) {
      const a = rand() * 6.283;
      b.add(
        leaf,
        mat,
        0xff87cc,
        [x + 0.667 * Math.cos(a), 0.097, z + 0.667 * Math.sin(a)],
        [0.043, 0.016, 0.029],
        [0, a, 0],
      );
    }
  }
  for (const j of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const x = j * (7.34 + rand() * 1.83),
        z = 8.3 - i * 2.39,
        h = 0.96 + rand() * 2.783;
      b.add(spire, mat, 0x191c3e, [x, -0.72, z], [1.96, h, 1.691]);
      b.add(spire, mat, 0x2f2754, [x - 0.41, 0.441, z + 0.31], [1.099, h, 1.22]);
      if (i % 2) {
        sakura(x, z + 0.671, h * 0.71);
        pavilion(x, z + 0.741, 3);
      }
    }
  b.finish();
  function bridge(i) {
    const [a, c] = routes[i],
      start = nodes[a],
      end = nodes[c],
      dir = end.clone().sub(start).normalize(),
      side = new V(dir.z, 0, -dir.x);
    const deck = group(),
      rails = batch(deck);
    const old = group(),
      spacing = batch(old);
    const d = start.distanceTo(end),
      point = (f) =>
        start
          .clone()
          .lerp(end, f)
          .setY(0.088 + 0.176 * Math.sin(f * PI));
    for (let j = 0; j <= 16; j++) {
      const k = (j + 0.5) / 17;
      if (k * d < 0.861 || (1 - k) * d < 0.861) continue;
      const p = point(k),
        x = p.x,
        z = p.z;
      spacing.add(orb, light, 0xb2c3e4, p.toArray(), [0.035, 0.036, 0.035]);
      rails.box(mat, 0x366579, x, p.y, z, 0.487, 0.103, (d / 17) * 0.871, [
        0,
        Math.atan2(dir.x, dir.z),
        0,
      ]);
      for (const offset of [-0.189, 0.189]) {
        const q = side.clone().multiplyScalar(offset);
        rails.rod(
          light,
          cyan,
          point(k - 0.031)
            .add(q)
            .toArray(),
          point(k + 0.031)
            .add(q)
            .toArray(),
          0.033,
        );
      }
    }
    rails.finish();
    spacing.finish();
    return { old, deck };
  }
  const bridges = routes.map((_, i) => bridge(i));
  const flower = nodes.map((p) => {
    const g = group(),
      b = batch(g);
    for (let j = 0; j < 10; j++) {
      const a = j * PI * 0.2;
      b.add(
        leaf,
        light,
        j % 2 ? 0xffbb2a : 0xffe070,
        [0.334 * Math.sin(a), 0.323, 0.334 * Math.cos(a)],
        [0.138, 0.276, 0.108],
        new T.Quaternion().setFromEuler(new T.Euler(0.73, a, 0, "YXZ")),
      );
    }
    b.add(leaf, light, 0xfff7a1, [0, 0.516, 0], [0.185, 0.424, 0.185]);
    shine(g, gold, 2.136, 0, 0.471, 0);
    b.finish();
    g.position.copy(p);
    return g;
  });
  const ship = group(),
    craft = batch(ship);
  craft.add(leaf, mat, 0x883654, [0, 0.316, 0], [0.899, 0.259, 0.433]);
  craft.add(leaf, light, 0xffd58c, [0, 0.396, 0], [0.881, 0.071, 0.389]);
  craft.rod(mat, ink, [-0.244, 0.429, 0], [-0.244, 1.383, 0], 0.048, true);
  for (let k = 0; k < 5; k++) {
    const span = 0.63 - 0.026 * k,
      y = 0.657 + 0.151 * k,
      dx = 0.112 - k * 0.022;
    craft.box(light, k % 2 ? 0x79eddd : 0xa4fff2, dx, y, 0.027, span, 0.155, 0.057, [
      0.11,
      0,
      0.061 * k,
    ]);
    craft.rod(
      mat,
      0x3d6a7b,
      [dx - 0.512 * span, y + 0.046, 0.067],
      [dx + 0.523 * span, y + 0.077 + 0.027 * k, 0.067],
      0.023,
    );
  }
  for (const i of [-1, 1]) {
    craft.rod(mat, 0x8c4530, [0.49 * i, 0.371, 0], [0.854 * i, 0.63, 0], 0.114, true);
    craft.add(leaf, light, gold, [0.859 * i, 0.674, 0], [0.09, 0.173, 0.092], [0, 0, -i * 0.56]);
    craft.box(mat, ink, 0.19 * i, 0.364, 0.301, 0.339, 0.125, 0.107);
    craft.box(light, amber, 0.19 * i, 0.377, 0.359, 0.133, 0.072, 0.028);
  }
  craft.add(leaf, light, 0xff7a9b, [-0.379, 1.301, 0], [0.214, 0.089, 0.028]);
  shine(ship, cyan, 1.173, 0.096, 0.861, 0);
  craft.finish();
  const circles = nodes.map((p) => {
    const g = new T.Mesh(new T.RingGeometry(0.795, 0.886, 56), new T.MeshBasicMaterial());
    g.rotation.x = -PI / 2;
    g.position.copy(p).y = 0.138;
    scene.add(g);
    return g;
  });
  const projected = [];
  let cache = 0;
  // A restored context has no copy of the offscreen layer, even at the same size.
  canvas.addEventListener("webglcontextrestored", () => {
    cache = 0;
  });
  function draw(s, motion) {
    if (gl.isContextLost() || !canvas.clientWidth || !canvas.clientHeight) return;
    const ratio = canvas.clientWidth / canvas.clientHeight,
      h = Math.max(4.78, 7.58 / ratio);
    if (cache !== ratio + canvas.clientWidth) {
      cache = ratio + canvas.clientWidth;
      Object.assign(cam, { left: -h * ratio, right: h * ratio, top: h, bottom: -h });
      cam.updateProjectionMatrix();
      const height = Math.min(625, Math.max(395, Math.round(canvas.clientHeight * 1.11)));
      r.setSize(Math.round(height * ratio), height, false);
      buffer.setSize(canvas.width, canvas.height);
      r.setRenderTarget(buffer);
      r.render(back, cam);
      r.setRenderTarget(null);
      scene.background = buffer.texture;
      for (const [i, n] of nodes.entries()) {
        const pos = n.clone().project(cam);
        projected[i] = [(pos.x + 1) / 2, (1 - pos.y) / 2];
      }
    }
    bridges.forEach(({ old, deck }, i) => {
      deck.visible = s.bridges.includes(i);
      old.visible = !deck.visible;
    });
    const danger = storm(s),
      paths = links(s);
    flower.forEach((g, i) => {
      g.visible = chapters[s.level].flowers.includes(i) && !s.bloom.includes(i);
      const color = danger.includes(i)
        ? 0xff3358
        : i === s.here
          ? 0x8cfafa
          : paths.some((p) => p.to === i && p.enabled)
            ? 0xd6f6ef
            : 0x626eb4;
      circles[i].material.color.set(color);
    });
    ship.position.copy(nodes[s.here]);
    if (motion) {
      ship.position.copy(nodes[motion.from]).lerp(nodes[s.here], motion.f);
      ship.position.y = 0.418 * Math.sin(PI * motion.f);
    }
    r.render(scene, cam);
  }
  return { projected, draw };
}
function flat(canvas) {
  canvas.width = 945;
  canvas.height = 590;
  const c = canvas.getContext("2d"),
    projected = sites.map(([x, z]) => [0.5 + x * 0.071, 0.5 + z * 0.097]);
  const pixel = (i) => [projected[i][0] * 945, projected[i][1] * 590];
  return {
    projected,
    draw(s) {
      c.fillStyle = "#182249";
      c.fillRect(0, 0, 945, 590);
      routes.forEach(([a, b], i) => {
        c.strokeStyle = s.bridges.includes(i) ? "#4afffb" : "#8c9aae";
        c.lineWidth = s.bridges.includes(i) ? 7 : 2;
        c.beginPath();
        c.moveTo(...pixel(a));
        c.lineTo(...pixel(b));
        c.stroke();
      });
      nodes.forEach((_, i) => {
        const [x, z] = pixel(i);
        c.strokeStyle = storm(s).includes(i) ? "#ff3337" : "#cafeef";
        c.lineWidth = 6;
        c.beginPath();
        c.arc(x, z, 46, 0, 2 * PI);
        c.fillStyle = "#365162";
        c.fill();
        c.stroke();
        c.fillStyle = "#ffd266";
        c.textAlign = "center";
        c.font = "bold 31px system-ui";
        c.fillText(
          s.here === i
            ? "舟"
            : s.bloom.includes(i)
              ? "✓"
              : chapters[s.level].flowers.includes(i)
                ? "莲"
                : i === 8
                  ? "宫"
                  : "",
          x,
          z + 10,
        );
      });
    },
  };
}
