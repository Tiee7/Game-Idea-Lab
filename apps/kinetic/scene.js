import * as T from "../vendor/three.module.min.js";
import { batch, texture, halo } from "../three-shapes.js";
import { courses, goal, keeper, sight, target } from "./game.js";

const PI = Math.PI,
  V = T.Vector3;
function glaze(c, w, h) {
  let seed = 44;
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  c.fillStyle = "#0c3535";
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 14; j++) {
      c.fillStyle = "hsl(" + (165 + 10 * rand()) + " 62% " + (14 + rand() * 6) + "%)";
      c.fillRect(i * 96, j * 96, 94, 94);
    }
  for (let i = 0; i < 98000; i++) {
    c.fillStyle = rand() < 0.5 ? "#0b363b30" : "#9de8ba18";
    c.fillRect(rand() * w, rand() * h, rand() * 4, rand() * 4);
  }
  const edge = c.createLinearGradient(0, 0, 0, h);
  edge.addColorStop(0, "#b83d2526");
  edge.addColorStop(0.44, "#112d292e");
  edge.addColorStop(1, "#00f6ef2c");
  c.fillStyle = edge;
  c.fillRect(0, 0, w, h);
  c.translate(w / 2, h / 2);
  function circle(r, width = 3, a = 0, b = 2 * PI) {
    c.lineWidth = width;
    c.beginPath();
    c.arc(0, 0, r, a, b);
    c.stroke();
  }
  c.strokeStyle = "#dab779";
  c.lineWidth = 4;
  for (const d of [12, 25, 48]) {
    c.beginPath();
    c.roundRect(-w / 2 + d, -h / 2 + d, w - 2 * d, h - 2 * d, 104);
    c.stroke();
  }
  c.strokeStyle = "#fdce8399";
  for (let i = 0; i < 3; i++) {
    c.save();
    c.translate((i - 1) * 472, -517);
    circle(179, 4, 0, PI);
    circle(158, 2, 0, PI);
    for (let j = 0; j < 31; j++) {
      c.rotate(PI / 32);
      c.fillStyle = "#ebca8a";
      c.fillRect(157, -1, 18, 2);
    }
    c.restore();
  }
  for (let i = 0; i < 2; i++) {
    c.save();
    c.rotate(PI * i);
    c.strokeStyle = "#ffdb8d";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(220, 0);
    c.lineTo(721, 0);
    c.stroke();
    c.strokeStyle = "#fbda9a98";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(170, 8);
    c.lineTo(387, 8);
    c.lineTo(586, 206);
    c.lineTo(586, 383);
    c.lineTo(695, 492);
    c.stroke();
    for (let j = 0; j < 5; j++) {
      c.beginPath();
      c.moveTo(460 + j * 44, 0);
      c.lineTo(472 + j * 44, 14);
      c.lineTo(484 + j * 44, 0);
      c.stroke();
    }
    c.restore();
  }
  c.strokeStyle = "#ffdda4a8";
  for (let d of [42, 52, 112, 189, 206, 222]) circle(d);
  for (let i = 0; i < 120; i++) {
    c.rotate(PI / 60);
    c.fillStyle = "#fbda9cba";
    c.fillRect(190, -1, i % 5 ? 6 : 17, 2);
  }
  for (let i = 0; i < 16; i++) {
    c.rotate(PI / 8);
    c.beginPath();
    c.moveTo(52, 0);
    c.lineTo(99, -14);
    c.lineTo(i % 2 ? 173 : 143, 0);
    c.lineTo(99, 14);
    c.closePath();
    c.fillStyle = i % 2 ? "#ffd5809e" : "#e6b96166";
    c.fill();
  }
  c.strokeStyle = "#dbebbf72";
  circle(443, 2);
}
export function build(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) return flat(canvas);
  const r = new T.WebGLRenderer({ canvas, context: gl }),
    cam = new T.OrthographicCamera(-8, 8, 6, -6, 0.1, 80);
  cam.position.set(0, 20, 12);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  const scene = new T.Scene(),
    back = new T.Scene(),
    buffer = new T.WebGLRenderTarget(2, 2, { samples: 4 });
  buffer.texture.colorSpace = T.SRGBColorSpace;
  back.background = new T.Color(0xaae0dd);
  for (const s of [scene, back]) {
    const key = new T.DirectionalLight(0xffe5a4, 2.76);
    key.position.set(6, 11, -4);
    const fill = new T.DirectionalLight(0x87e5e4, 1.22);
    fill.position.set(-8, 2, 4);
    s.add(key, fill, new T.HemisphereLight(0xffffe3, 0x374956, 1.42));
  }
  const mat = new T.MeshPhongMaterial({ shininess: 34, specular: 0x34251d }),
    light = new T.MeshBasicMaterial();
  const stone = 0xefe2bd,
    bronze = 0x986846,
    gold = 0xffc24f,
    dark = 0x112b31,
    scarlet = 0xe23625,
    teal = 0x069797;
  const orb = new T.IcosahedronGeometry(1, 1),
    gem = new T.OctahedronGeometry(1),
    disc = new T.CylinderGeometry(0.5, 0.5, 1, 18),
    tip = new T.ConeGeometry(1, 1, 7);
  const glow = halo(),
    ring = new T.RingGeometry(0.92, 1, 56);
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
    a.position.set(x, y, z);
    a.scale.setScalar(w);
    parent.add(a);
    return a;
  }
  function group(parent = scene) {
    const g = new T.Group();
    parent.add(g);
    return g;
  }
  function shade(parent, w, h) {
    const a = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map: glow,
        color: 0x02181e,
        transparent: true,
        opacity: 0.97,
        depthWrite: false,
      }),
    );
    a.rotation.x = -PI / 2;
    a.position.set(-0.1, 0.022, 0.18);
    parent.add(a);
  }
  const floor = new T.Mesh(
    new T.PlaneGeometry(12, 10.5),
    new T.MeshBasicMaterial({ map: texture(1536, 1344, glaze) }),
  );
  floor.rotation.x = -PI / 2;
  back.add(floor);
  const b = batch(back);
  let seed = 494;
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  b.box(mat, dark, 0, -0.33, 0, 12.9, 0.6, 11.58);
  for (const i of [-1, 1]) {
    b.box(mat, stone, 0, 0.046, i * 5.42, 12.66, 0.24, 0.36);
    b.box(mat, gold, 0, 0.173, i * 5.42, 12.71, 0.049, 0.159);
    b.box(mat, stone, 6.227 * i, 0.05, 0, 0.394, 0.26, 10.97);
    b.box(mat, gold, 6.18 * i, 0.185, 0, 0.129, 0.05, 11);
    for (let k = 0; k < 8; k++) {
      const z = k * 1.46 - 5.13,
        x = 6.426 * i;
      b.box(mat, dark, x, 0.18, z, 0.71, 0.67, 0.71, [0, PI / 4, 0]);
      b.box(mat, gold, x, 0.54, z, 0.77, 0.102, 0.77, [0, PI / 4, 0]);
      b.add(disc, mat, stone, [x, 0.89, z], [0.41, 0.58, 0.41]);
      b.add(disc, mat, bronze, [x, 1.215, z], [0.65, 0.129, 0.65]);
      b.add(disc, mat, gold, [x, 1.32, z], [0.53, 0.092, 0.53]);
      b.add(gem, light, z > 0 ? 0x3affe5 : 0xff6e32, [x, 1.598, z], [0.23, 0.39, 0.23]);
      shine(back, z > 0 ? 0x35ffd9 : 0xff6e32, 1.44, x, 1.62, z);
      if (k) b.box(mat, bronze, x, 0.78, z - 0.73, 0.099, 0.124, 1.429);
    }
    for (let k = 0; k < 5; k++) {
      const x = (7.13 + k * 0.52) * i,
        y = -0.27 + k * 0.29;
      b.box(mat, k % 2 ? 0x354e53 : 0x284443, x, y, 0, 0.58, 1.2, 14);
      b.box(mat, gold, x, y + 0.61, 0, 0.05, 0.019, 14);
      for (let j = 0; j < 52; j++) {
        const z = j * 0.27 - 6.9 + 0.11 * (k % 2);
        if (random() < 0.12) continue;
        const coat = [0x2c5663, bronze, stone, 0x478891, 0x8b524c, dark, 0x7f9a8e][
          Math.floor(random() * 7)
        ];
        const sx = x + 0.14 * (random() - 0.5),
          hy = y + 0.72 + random() * 0.07;
        b.add(orb, mat, coat, [sx, hy, z], [0.116, 0.175, 0.13]);
        b.add(
          orb,
          mat,
          random() > 0.56 ? 0xcf9574 : 0x8d5a42,
          [sx - i * 0.042, hy + 0.168, z],
          [0.079, 0.08, 0.085],
        );
        if (random() < 0.085)
          b.box(mat, z > 0 ? teal : scarlet, sx, hy + 0.2, z, 0.145, 0.021, 0.362, [0.12, 0.37, 0.41]);
      }
    }
    for (let j = 0; j < 9; j++) {
      const x = (j - 4) * 1.513;
      b.box(mat, stone, x, -0.92, i * 5.79, 1.34, 1.33, 0.84);
      b.box(mat, bronze, x, -0.3, i * 6.022, 1.4, 0.14, 0.66);
      b.box(mat, i > 0 ? teal : scarlet, x, -0.201, i * 6.022, 1.265, 0.07, 0.54);
      for (const k of [-1, 1]) b.box(mat, gold, x + k * 0.5, -0.162, i * 6.022, 0.044, 0.07, 0.54);
      b.add(gem, mat, gold, [x, -0.162, i * 6.022], [0.25, 0.067, 0.21]);
      b.box(mat, i > 0 ? teal : scarlet, x, -0.871, i * 6.187, 0.72, 0.97, 0.241);
      b.add(gem, mat, gold, [x, -0.891, i * 6.311], [0.254, 0.35, 0.06]);
    }
  }
  for (let j = 0; j < 104; j++) {
    const x = 10 * Math.cos(j * 31.183),
      z = Math.sign(Math.sin(j * 21)) * (7 + 1.32 * Math.sin(j * 5.72) + 1.21),
      w = 1.15 + 0.78 * Math.sin(j);
    b.add(orb, mat, j % 2 ? 0xeedeb8 : 0xf9ebc7, [x, -2, z], [w * 1.68, w, w * 1.535]);
  }
  b.finish();
  function wingboat(friendly) {
    const root = group(),
      ship = batch(root),
      fill = friendly ? teal : scarlet,
      flare = friendly ? 0x3bfff8 : 0xff4936;
    shade(root, 3.6, 2.77);
    ship.add(gem, mat, gold, [0, 0.42, 0.041], [0.399, 0.279, 0.974]);
    ship.add(gem, mat, fill, [0, 0.521, 0.019], [0.35, 0.291, 0.857]);
    ship.add(orb, mat, dark, [0, 0.755, 0.021], [0.188, 0.186, 0.336]);
    ship.add(gem, light, flare, [0, 0.877, -0.029], [0.078, 0.085, 0.259]);
    for (const i of [-1, 1]) {
      ship.rod(mat, gold, [0, 0.42, -0.64], [i * 0.946, 0.556, 0.288], 0.124);
      for (let f = 0; f < 4; f++) {
        const x = (0.88 - f * 0.15) * i;
        ship.add(
          gem,
          mat,
          f % 2 ? stone : fill,
          [x, 0.5, 0.211 + f * 0.079],
          [0.159, 0.124, 0.535],
          [0, -0.537 * i, 0],
        );
        ship.rod(
          mat,
          gold,
          [x * 0.83, 0.61, -0.014 + f * 0.07],
          [x + i * 0.25, 0.52, 0.62 + f * 0.084],
          0.034,
        );
      }
      ship.add(gem, mat, gold, [i * 0.414, 0.573, 0.48], [0.142, 0.139, 0.464], [0.2, 0, 0]);
      ship.add(gem, light, flare, [i * 0.414, 0.513, 0.871], [0.067, 0.1, 0.244]);
      shine(root, flare, 0.8, i * 0.414, 0.51, 0.891);
    }
    ship.finish();
    if (!friendly) root.rotation.y = PI;
    return root;
  }
  const hero = wingboat(true),
    guard = wingboat(false);
  const trail = Array.from({ length: 22 }, (_, i) => {
    const particle = shine(scene, 0x62fff2, 0.28, 0, 0, 0);
    particle.visible = false;
    return particle;
  });
  const track = [];
  let age = 0;
  const orbLight = new T.PointLight(0xffd544, 4.56, 2.75);
  scene.add(orbLight);
  const goals = [0, 1, 2].map((i) => {
    const root = group(),
      mount = batch(root),
      [x, z] = goal(i);
    root.position.set(x, 0, z);
    shade(root, 4.58, 3.22);
    for (const [d, y, h, color] of [
      [1.99, 0.072, 0.14, bronze],
      [1.813, 0.161, 0.084, gold],
      [1.69, 0.218, 0.04, dark],
    ])
      mount.add(disc, mat, color, [0, y, 0], [d, h, d]);
    for (let j = 0; j < 8; j++) {
      let a = (j * PI) / 4;
      mount.add(tip, mat, gold, [Math.sin(a) * 0.85, 0.441, Math.cos(a) * 0.85], [0.1, 0.44, 0.1]);
    }
    mount.finish();
    const jewel = new T.Mesh(gem, new T.MeshPhongMaterial({ flatShading: true }));
    jewel.scale.set(0.46, 0.68, 0.46);
    jewel.position.y = 0.694;
    root.add(jewel);
    const halo = shine(root, 0xff9f12, 2.71, 0, 0.794, 0);
    const edge = new T.Mesh(ring, new T.MeshBasicMaterial());
    edge.rotation.x = -PI / 2;
    edge.position.y = 0.202;
    root.add(edge);
    return { jewel, edge, halo };
  });
  const mines = Array.from({ length: 4 }, () => {
    const g = group(),
      b = batch(g);
    shade(g, 2.32, 2.1);
    b.add(disc, mat, dark, [0, 0.11, 0], [0.872, 0.19, 0.872]);
    b.add(disc, light, 0xff2c27, [0, 0.217, 0], [0.76, 0.078, 0.76]);
    b.add(orb, mat, 0x971329, [0, 0.332, 0], [0.365, 0.354, 0.365]);
    for (let k = 0; k < 8; k++) {
      const a = (k * PI) / 4;
      b.add(
        gem,
        light,
        0xff5531,
        [0.481 * Math.sin(a), 0.297, 0.481 * Math.cos(a)],
        [0.148, 0.18, 0.216],
        [0, a, 0],
      );
    }
    b.add(tip, mat, gold, [0, 0.707, 0], [0.16, 0.429, 0.161]);
    shine(g, 0xff291f, 1.921, 0, 0.721, 0);
    b.finish();
    return g;
  });
  const posts = Array.from({ length: 3 }, () => {
    const g = group(),
      b = batch(g);
    shade(g, 2.42, 2.24);
    for (const [d, y, h, color] of [
      [1.18, 0.117, 0.233, bronze],
      [0.887, 0.407, 0.37, stone],
      [1.01, 0.722, 0.354, dark],
      [1.11, 0.917, 0.131, gold],
    ])
      b.add(disc, mat, color, [0, y, 0], [d, h, d]);
    b.add(gem, mat, stone, [0, 1.172, 0], [0.36, 0.369, 0.36]);
    b.finish();
    return g;
  });
  const orbiter = new T.Mesh(orb, new T.MeshBasicMaterial({ color: 0xffefb0 }));
  scene.add(orbiter);
  const blaze = shine(scene, 0xffde32, 2.2, 0, 0, 0);
  const line = new T.Mesh(new T.CylinderGeometry(0.028, 0.028, 1, 8), new T.MeshBasicMaterial());
  scene.add(line);
  const dots = Array.from({ length: 11 }, () => {
    const dot = new T.Mesh(orb, line.material);
    dot.scale.setScalar(0.059);
    scene.add(dot);
    return dot;
  });
  let cache = 0;
  // A restored context has no copy of the offscreen layer, even at the same size.
  canvas.addEventListener("webglcontextrestored", () => {
    cache = 0;
  });
  function draw(s) {
    if (gl.isContextLost() || !canvas.clientWidth || !canvas.clientHeight) return;
    const ratio = canvas.clientWidth / canvas.clientHeight,
      h = Math.max(5.71, 7.33 / ratio);
    if (cache !== canvas.clientWidth + ratio) {
      cache = canvas.clientWidth + ratio;
      Object.assign(cam, { top: h, bottom: -h, left: -h * ratio, right: h * ratio });
      cam.updateProjectionMatrix();
      const height = Math.min(620, Math.max(390, Math.round(canvas.clientHeight * 1.05)));
      r.setSize(Math.round(height * ratio), height, false);
      buffer.setSize(canvas.width, canvas.height);
      r.setRenderTarget(buffer);
      r.render(back, cam);
      r.setRenderTarget(null);
      scene.background = buffer.texture;
    }
    const c = courses[s.level];
    goals.forEach(({ jewel, edge, halo }, i) => {
      const live = c.targets[s.points] === i,
        done = c.targets.slice(0, s.points).includes(i);
      jewel.material.color.set(live ? 0xff9b05 : done ? 0x12f0cc : 0x5f8188);
      jewel.material.emissive.set(live ? 0xff8d08 : done ? teal : 0x052626);
      jewel.rotation.y = s.time;
      edge.material.color.set(live ? 0xffdf62 : done ? 0x1dfed3 : bronze);
      halo.visible = live;
    });
    [mines, posts].forEach((group, index) =>
      group.forEach((g, j) => {
        const pos = (index ? c.posts : c.mines)[j];
        g.visible = !!pos;
        if (pos) g.position.set(pos[0], 0, pos[1]);
      }),
    );
    const [kx, kz] = keeper(s),
      [tx, tz] = target(s);
    hero.position.set(s.x, 0.05 * Math.sin(s.time * 2), s.z);
    guard.position.set(kx, 0, kz);
    if (s.status === "ready") track.length = 0;
    if (s.time - age > 0.026 || s.time < age) {
      age = s.time;
      track.unshift([s.x, s.z]);
      track.length = Math.min(track.length, 11);
    }
    trail.forEach((particle, i) => {
      const pos = track[Math.floor(i / 2)];
      particle.visible = !!pos;
      if (pos) {
        particle.position.set(pos[0] + (i % 2 ? 0.4 : -0.4), 0.536, pos[1] + 0.76 + 0.024 * i);
        particle.material.opacity = 0.75 - i * 0.032;
      }
    });
    orbLight.position.set(tx, 1.39, tz);
    hero.rotation.y = Math.atan2(s.x - tx, s.z - tz);
    const aim = sight(s),
      start = new V(s.x, 0.54, s.z),
      end = new V(aim.x, 0.54, aim.z);
    line.position.copy(start).lerp(end, 0.5);
    line.scale.y = start.distanceTo(end);
    line.quaternion.setFromUnitVectors(new V(0, 1, 0), end.clone().sub(start).normalize());
    line.material.color.set(aim.reason === "score" ? 0x40ffdf : 0xff5531);
    dots.forEach((dot, i) => dot.position.copy(start).lerp(end, (i + 1) / 12));
    orbiter.visible = blaze.visible = !!s.ball;
    if (s.ball) {
      orbiter.position.copy(start).lerp(end, s.ball.progress);
      orbiter.position.y += Math.sin(PI * s.ball.progress) * 0.68;
      orbiter.scale.setScalar(0.192);
      blaze.position.copy(orbiter.position);
      orbLight.position.copy(orbiter.position);
    }
    r.render(scene, cam);
  }
  return {
    draw,
    point(u, v) {
      return [(u * 2 - 1) * cam.right, ((v * 2 - 1) * cam.top * Math.hypot(20, 12)) / 20];
    },
  };
}
function flat(canvas) {
  canvas.width = 900;
  canvas.height = 600;
  const c = canvas.getContext("2d");
  function dot([x, y], color, r) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(450 + x * 63, 300 + y * 54, r, 0, PI * 2);
    c.fill();
  }
  return {
    point: (u, v) => [((u - 0.5) * 900) / 63, ((v - 0.5) * 600) / 54],
    draw(s) {
      c.fillStyle = "#174844";
      c.fillRect(0, 0, 900, 600);
      const course = courses[s.level],
        a = sight(s);
      for (let i = 0; i < 3; i++)
        dot(goal(i), i === course.targets[s.points] ? "#ffc736" : "#88b3ae", 42);
      course.mines.forEach((m) => dot(m, "#f53", 36));
      course.posts.forEach((p) => dot(p, "#eee", 32));
      c.strokeStyle = a.reason === "score" ? "#39ffef" : "#ff5555";
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(450 + s.x * 63, 300 + s.z * 54);
      c.lineTo(450 + a.x * 63, 300 + a.z * 54);
      c.stroke();
      dot(keeper(s), "#fa7e46", 48);
      dot([s.x, s.z], "#30ffce", 35);
      if (s.ball)
        dot([s.x + (a.x - s.x) * s.ball.progress, s.z + (a.z - s.z) * s.ball.progress], "#fff", 17);
    },
  };
}
