import * as T from "../vendor/three.module.min.js";
import { batch, halo } from "../three-shapes.js";
import { groves, safe } from "./game.js";
const PI = Math.PI,
  spacing = 1.73;
function point(g, i) {
  return [((i % g.w) - (g.w - 1) / 2) * spacing, (Math.floor(i / g.w) - (g.h - 1) / 2) * spacing];
}
export function build(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) return flat(canvas);
  const r = new T.WebGLRenderer({ canvas, context: gl }),
    cam = new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 80);
  cam.position.set(1.7, 14, 10);
  cam.lookAt(0, 0.05, 0);
  cam.updateMatrixWorld();
  const scene = new T.Scene(),
    back = new T.Scene(),
    buffer = new T.WebGLRenderTarget(2, 2, { samples: 4 });
  buffer.texture.colorSpace = T.SRGBColorSpace;
  back.background = new T.Color(0x0d2133);
  for (const layer of [back, scene]) {
    const key = new T.DirectionalLight(0xafe4ff, 2.35);
    key.position.set(-6, 10, -5);
    const fill = new T.DirectionalLight(0x98ebb2, 0.71);
    fill.position.set(4, 5, 6);
    layer.add(key, fill, new T.HemisphereLight(0xc3e6fa, 0x492885, 1.19));
  }
  const stone = new T.MeshLambertMaterial({ flatShading: true }),
    metal = new T.MeshPhongMaterial({ specular: 0xb5d1ce, shininess: 47 }),
    light = new T.MeshBasicMaterial();
  const rock = new T.DodecahedronGeometry(),
    orb = new T.IcosahedronGeometry(1, 1),
    leaf = new T.OctahedronGeometry(),
    glow = halo();
  const disc = new T.CylinderGeometry(0.5, 0.5, 1, 12),
    cap = new T.SphereGeometry(1, 15, 8, 0, PI * 2, 0, PI * 0.55),
    ivy = new T.CylinderGeometry(0.35, 0.53, 1, 8);
  const ink = 0x11182a,
    green = 0x65d198,
    lime = 0xc6fb57,
    aqua = 0x72ffde,
    dark = 0x142f3b,
    gold = 0xffbc49;
  let seed = 71;
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  function shine(parent, col, x, y, z, w) {
    const a = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color: col,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    a.scale.setScalar(w);
    a.position.set(x, y, z);
    parent.add(a);
    return a;
  }
  function group(parent = scene) {
    const g = new T.Group();
    parent.add(g);
    return g;
  }
  const b = batch(back);
  b.box(stone, 0x102a34, 0, -1.14, 0, 37, 0.21, 37);
  function mushroom(x, z, h, tint, glare) {
    const w = h * 0.501;
    b.add(ivy, stone, 0x65878e, [x, -0.662 + h * 0.48, z], [w * 0.578, h, w * 0.578]);
    b.add(disc, light, glare, [x, h - 0.713, z], [w * 1.846, h * 0.051, w * 1.846]);
    b.add(cap, metal, tint, [x, h - 0.654, z], [w, w * 0.876, w]);
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      b.add(
        orb,
        light,
        glare,
        [x + w * 0.61 * Math.sin(a), h - 0.647 + w * 0.667, z + w * 0.61 * Math.cos(a)],
        [w * 0.097, w * 0.076, w * 0.097],
      );
    }
    shine(back, glare, x, h - 0.771, z + 0.18, w * 2.871);
  }
  function bush(x, z, h) {
    for (let j = 0; j < 8; j++) {
      const a = j * 2.36,
        w = h * (0.51 + 0.47 * rand()),
        r = w * 0.258;
      const tilt = new T.Quaternion().setFromEuler(new T.Euler(0.793 + rand() * 0.6, a, 0, "YXZ"));
      b.add(
        leaf,
        stone,
        [0x13404a, 0x135552, 0x197564, 0x153c57, 0x247570][j % 5],
        [x + r * Math.sin(a), w * 0.17 - 0.488, z + r * Math.cos(a)],
        [w * 0.116, w * 0.486, w * 0.071],
        tilt,
      );
    }
  }
  for (let j = 0; j < 272; j++) {
    const x = rand() * 24 - 12,
      z = rand() * 20 - 10,
      d = Math.max(Math.abs(x), Math.abs(z)),
      h = 0.471 + rand() * 0.956;
    if (d < 2.67) continue;
    if (d > 4.6) {
      b.add(rock, stone, 0x15303c, [x, -0.811, z], [h, h * 0.62, h], [0, x, 0]);
      b.add(rock, stone, 0x165146, [x, -0.557, z], [h * 0.858, h * 0.492, h * 0.889], [0, x, 0]);
      bush(x, z, 1.5 * h);
      if (rand() > 0.83) mushroom(x, z, h * 1.71, 0x4e44b8, 0x55ccef);
    } else if (rand() > 0.55) bush(x, z, 0.753 * h);
  }
  for (let j = 0; j < 126; j++) {
    const x = rand() * 16 - 8,
      z = rand() * 14 - 7;
    b.box(light, 0x2b8d83, x, -0.968, z, rand() * 0.323 + 0.075, 0.012, 0.023);
    b.add(rock, stone, 0x18514b, [x, -0.993, z], [0.173, 0.089, 0.148]);
  }
  for (const k of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = k * (5.171 + rand() * 0.922),
        z = i * 2.483 - 4.882;
      b.add(ivy, stone, 0x221931, [x, 0.123, z], [1.161, 4.227, 1.221], [0.065, k * 0.142, 0]);
      for (let j = 0; j < 7; j++) {
        const dx = (0.73 + rand() * 0.661) * Math.cos(j),
          dz = 0.84 * Math.sin(j);
        b.rod(stone, 0x25263c, [x, 0.99, z], [x + dx, -0.331, z + dz], 0.256, true);
        b.rod(
          stone,
          0x2c4550,
          [x + dx, -0.331, z + dz],
          [x + dx * 1.527, -0.829, z + dz * 1.68],
          0.191,
          true,
        );
      }
    }
    for (let j = 0; j < 6; j++) {
      const x = k * (3.788 + 0.632 * Math.sin(j)),
        z = (j - 2.51) * 1.421;
      mushroom(x, z, 1.112 + 0.648 * rand(), j % 2 ? 0x8b3a92 : 0x146cb1, j % 2 ? 0xff62ab : 0x66f2de);
      mushroom(x - 0.412 * k, z + 0.39, 0.854, 0x19775e, 0xb0e65c);
    }
  }
  for (let j = 0; j < 215; j++) {
    const x = rand() * 16 - 8,
      z = rand() * 13 - 6.5,
      h = 0.761 + rand() * 2;
    if (Math.max(Math.abs(x), Math.abs(z)) < 3.13) continue;
    const d = 0.011 + rand() * 0.038,
      glimmer = j % 3 ? aqua : lime;
    b.add(orb, light, glimmer, [x, h, z], [d, d, d]);
    shine(back, glimmer, x, h, z, d * 16);
  }
  b.finish();
  function pad() {
    const g = group(),
      p = batch(g),
      on = group(g),
      lit = batch(on),
      off = group(g),
      dormant = batch(off);
    p.box(stone, 0x243040, 0, -0.536, 0, 1.636, 0.973, 1.636);
    p.box(stone, 0x547379, 0, -0.17, 0, 1.661, 0.198, 1.661);
    p.box(stone, 0x24394a, 0, -0.052, 0, 1.606, 0.099, 1.606);
    for (const side of [-1, 1])
      for (const j of [-1, 1]) {
        p.add(leaf, stone, 0x94a0a7, [j * 0.652, 0.039, side * 0.652], [0.133, 0.117, 0.133]);
        p.box(stone, 0x265a5b, j * 0.416, -0.574, side * 0.834, 0.106, 0.564, 0.078);
      }
    for (const i of [-1, 1]) {
      lit.box(light, aqua, 0, 0.021, i * 0.73, 0.958, 0.044, 0.037);
      lit.box(light, aqua, i * 0.73, 0.021, 0, 0.037, 0.044, 0.958);
    }
    lit.add(disc, stone, 0x177b61, [0, 0.041, 0], [1.414, 0.057, 1.414]);
    lit.add(disc, stone, 0x144952, [0, 0.076, 0], [1.216, 0.042, 1.216]);
    dormant.add(disc, stone, 0x112236, [0, 0.048, 0], [1.357, 0.078, 1.357]);
    for (let i = 0; i < 8; i++) {
      const a = i * PI * 0.25;
      lit.add(
        leaf,
        light,
        i % 2 ? lime : aqua,
        [0.37 * Math.sin(a), 0.16, 0.37 * Math.cos(a)],
        [0.124, 0.159, 0.231],
        [0.463, a, 0],
      );
      dormant.add(
        leaf,
        stone,
        0x455574,
        [0.36 * Math.sin(a), 0.136, 0.36 * Math.cos(a)],
        [0.102, 0.079, 0.172],
        [0.254, a, 0],
      );
    }
    lit.add(orb, light, 0xffeb84, [0, 0.281, 0], [0.154, 0.193, 0.154]);
    dormant.add(leaf, metal, 0x21314f, [0, 0.18, 0], [0.237, 0.132, 0.238]);
    shine(on, lime, 0, 0.326, 0, 1.565);
    p.finish();
    lit.finish();
    dormant.finish();
    return { g, on, off };
  }
  const pads = Array.from({ length: 25 }, pad);
  const ringMaterial = new T.MeshBasicMaterial({ color: 0xff4622 });
  const gates = Array.from({ length: 9 }, () => {
    const g = group(),
      b = batch(g);
    const ring = new T.Mesh(new T.RingGeometry(0.634, 0.756, 34), ringMaterial);
    ring.rotation.x = -PI / 2;
    ring.position.y = 0.323;
    g.add(ring);
    for (const i of [-1, 1]) {
      b.add(leaf, ringMaterial, 0xffffff, [i * 0.694, 0.366, 0], [0.096, 0.318, 0.105]);
      b.add(leaf, ringMaterial, 0xffffff, [0, 0.366, i * 0.694], [0.105, 0.318, 0.096]);
    }
    b.finish();
    return g;
  });
  const scarab = group(),
    craft = batch(scarab);
  craft.add(orb, metal, ink, [0, 0.551, 0.062], [0.443, 0.309, 0.533]);
  craft.add(orb, metal, 0x43133f, [0, 0.573, -0.401], [0.313, 0.229, 0.279]);
  craft.add(orb, metal, 0x9e4121, [0, 0.609, -0.212], [0.423, 0.272, 0.279]);
  for (const i of [-1, 1]) {
    craft.add(
      orb,
      metal,
      0xe37325,
      [0.166 * i, 0.683, 0.229],
      [0.277, 0.216, 0.436],
      [0.093, 0.137 * i, -0.052 * i],
    );
    craft.rod(light, gold, [0.043 * i, 0.878, -0.111], [0.052 * i, 0.831, 0.466], 0.035);
    craft.add(orb, light, 0xffffc4, [0.169 * i, 0.714, -0.561], [0.094, 0.092, 0.068]);
    craft.rod(metal, 0x6c321d, [0.107 * i, 0.667, -0.521], [0.327 * i, 0.974, -0.701], 0.046, true);
    craft.add(orb, light, 0xffbc2d, [0.327 * i, 0.974, -0.701], [0.048, 0.054, 0.049]);
    for (let j = 0; j < 3; j++) {
      const z = (j - 1) * 0.265;
      craft.add(
        orb,
        metal,
        ink,
        [i * (0.218 + 0.062 * Math.cos(j)), 0.875 - 0.047 * j, z + 0.188],
        [0.059, 0.05, 0.082],
      );
      craft.rod(metal, ink, [0.184 * i, 0.526, z], [0.493 * i, 0.614, z], 0.09, true);
      craft.rod(metal, ink, [0.493 * i, 0.614, z], [0.581 * i, 0.324, z + 0.132 * (j - 1)], 0.068, true);
    }
  }

  craft.finish();
  const lightball = shine(scarab, 0xff9c18, 0, 0.64, 0.376, 1.063);
  const auras = new T.Mesh(
    new T.SphereGeometry(0.812, 18, 12),
    new T.MeshBasicMaterial({ color: 0xabffe7, transparent: true, opacity: 0.151, depthWrite: false }),
  );
  auras.position.y = 0.521;
  scarab.add(auras);
  let cache = 0;
  // A restored context has no copy of the offscreen layer, even at the same size.
  canvas.addEventListener("webglcontextrestored", () => {
    cache = 0;
  });
  function draw(s, anim) {
    if (gl.isContextLost() || !canvas.clientWidth || !canvas.clientHeight) return;
    const g = groves[s.level],
      ratio = canvas.clientWidth / canvas.clientHeight,
      h = Math.max(1.327 + g.h * 0.836, (g.w * 0.96 + 0.562) / ratio);
    if (cache !== ratio + canvas.clientWidth + h) {
      cache = ratio + canvas.clientWidth + h;
      Object.assign(cam, { left: -h * ratio, right: h * ratio, top: h, bottom: -h });
      cam.updateProjectionMatrix();
      const height = Math.min(610, Math.max(382, Math.round(canvas.clientHeight * 1.093)));
      r.setSize(Math.round(height * ratio), height, false);
      buffer.setSize(canvas.width, canvas.height);
      r.setRenderTarget(buffer);
      r.render(back, cam);
      r.setRenderTarget(null);
      scene.background = buffer.texture;
    }
    pads.forEach(({ g: root, on, off }, i) => {
      root.visible = i < s.on.length;
      if (!root.visible) return;
      const [x, z] = point(g, i);
      root.position.set(x, 0, z);
      root.scale.y = anim && anim.affected.includes(i) ? 1 - 0.23 * Math.sin(PI * anim.f) : 1;
      on.visible = s.on[i];
      off.visible = !on.visible;
    });
    ringMaterial.color.set(safe(s) ? aqua : 0xff2f52);
    gates.forEach((root, i) => {
      root.visible = i < g.gates.length;
      if (!root.visible) return;
      const [x, z] = point(g, g.gates[i]);
      root.position.set(x, 0, z);
    });
    const [x, z] = point(g, s.at);
    scarab.position.set(x, 0, z);
    if (anim) {
      const [px, pz] = point(g, anim.from);
      scarab.position.set(px + (x - px) * anim.f, 0.459 * Math.sin(PI * anim.f), pz + (z - pz) * anim.f);
      scarab.rotation.y = Math.atan2(px - x, pz - z);
    } else if (s.moves === 0) scarab.rotation.y = 0.201;
    lightball.visible = s.status !== "lost";
    auras.visible = s.charges > 0;
    r.render(scene, cam);
  }
  return {
    draw,
    pick(s, u, v) {
      const ray = new T.Raycaster();
      ray.setFromCamera({ x: 2 * u - 1, y: 1 - 2 * v }, cam);
      const p = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -0.21), new T.Vector3()),
        g = groves[s.level];
      const x = Math.floor(g.w * 0.5 + p.x / spacing),
        y = Math.floor(g.h * 0.5 + p.z / spacing);
      return x >= 0 && x < g.w && y >= 0 && y < g.h ? x + y * g.w : -1;
    },
  };
}
function flat(canvas) {
  canvas.width = 890;
  canvas.height = 650;
  const c = canvas.getContext("2d");
  function pos(s, i) {
    const g = groves[s.level],
      d = 478 / g.h,
      [x, z] = point(g, i);
    return [445 + (d * x) / spacing, 325 + (d * z) / spacing, d];
  }
  return {
    draw(s) {
      const g = groves[s.level];
      c.fillStyle = "#092835";
      c.fillRect(0, 0, 890, 650);
      s.on.forEach((on, i) => {
        const [x, y, d] = pos(s, i);
        c.fillStyle = on ? "#8de483" : "#234759";
        c.fillRect(x - d * 0.45, y - d * 0.45, d * 0.9, d * 0.9);
        if (g.gates.includes(i)) {
          c.lineWidth = 9;
          c.strokeStyle = safe(s) ? "#74fff2" : "#fb2651";
          c.strokeRect(x - d * 0.41, y - d * 0.41, d * 0.82, d * 0.82);
        }
        c.fillStyle = s.at === i ? "#f70" : "#11253a";
        c.font = "bold 34px system-ui";
        c.textAlign = "center";
        c.fillText(s.at === i ? "甲" : on ? "✦" : "○", x, y + 12);
      });
    },
    pick(s, u, v) {
      return s.on.findIndex((_, i) => {
        const [x, y, d] = pos(s, i);
        return Math.abs(u * 890 - x) < d / 2 && Math.abs(v * 650 - y) < d / 2;
      });
    },
  };
}
