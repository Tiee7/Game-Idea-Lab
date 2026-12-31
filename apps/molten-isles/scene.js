import * as THREE from "../vendor/three.module.min.js";
import { hazardsFor, pathX, STAGE_LENGTH } from "./game.js";

const colors = {
  ink: 0x10191d,
  rock: 0x263437,
  copper: 0x8a5335,
  brass: 0xd39b55,
  teal: 0x57d2c2,
  ember: 0xff693e,
  ice: 0xd6f1ec,
};
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

function seeded(seed) {
  let n = seed >>> 0;
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function plateTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d");
  c.fillStyle = "#4c5552";
  c.fillRect(0, 0, 512, 512);
  c.fillStyle = "#69716c";
  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 64) {
      c.fillRect(x + 4, y + 4, 56, 56);
      c.fillStyle = "#69706b";
      for (const [dx, dy] of [[10, 10], [54, 10], [10, 54], [54, 54]]) {
        c.beginPath(); c.arc(x + dx, y + dy, 2, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = "#69716c";
    }
  }
  c.strokeStyle = "#222b2c";
  c.lineWidth = 2;
  c.strokeRect(1, 1, 510, 510);
  c.globalAlpha = 0.2;
  for (let i = 0; i < 700; i++) {
    c.fillStyle = i % 3 ? "#c8b18a" : "#101719";
    const x = (i * 97) % 512, y = (i * 157) % 512;
    c.fillRect(x, y, i % 11 === 0 ? 12 : 3, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.3, 6.5);
  return texture;
}

function skyTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const c = canvas.getContext("2d");
  const sky = c.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, "#13252e");
  sky.addColorStop(0.37, "#34494a");
  sky.addColorStop(0.52, "#7e7867");
  sky.addColorStop(0.61, "#bb7451");
  sky.addColorStop(0.68, "#56625b");
  sky.addColorStop(1, "#1b292b");
  c.fillStyle = sky;
  c.fillRect(0, 0, 1024, 512);
  const random = seeded(2841);
  for (let i = 0; i < 90; i++) {
    const y = 145 + random() * 175;
    const x = random() * 1024;
    const w = 20 + random() * 135;
    const g = c.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, "#e2bd8a00");
    g.addColorStop(0.5, i % 3 ? "#e4c89a22" : "#d97f5924");
    g.addColorStop(1, "#e2bd8a00");
    c.fillStyle = g;
    c.fillRect(x, y, w, 2 + random() * 4);
  }
  for (let i = 0; i < 120; i++) {
    const x = random() * 1024, y = random() * 280;
    c.fillStyle = `rgba(226,239,224,${0.28 + random() * 0.52})`;
    c.fillRect(x, y, random() * 1.4 + 0.4, random() * 1.4 + 0.4);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
}

function standard(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: options.roughness ?? 0.72,
    metalness: options.metalness ?? 0.2,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    flatShading: options.flatShading ?? false,
    side: options.side ?? THREE.FrontSide,
  });
}

function box(parent, color, pos, size, options = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), standard(color, options));
  mesh.position.set(...pos);
  mesh.castShadow = options.shadow !== false;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function cylinder(parent, color, pos, radiusTop, radiusBottom, height, sides = 10, options = {}) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, sides), standard(color, options));
  mesh.position.set(...pos);
  mesh.castShadow = options.shadow !== false;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function rod(parent, color, a, b, radius = 0.12, options = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const direction = B.clone().sub(A);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, direction.length(), 7),
    standard(color, options),
  );
  mesh.position.copy(A).add(B).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = options.shadow !== false;
  parent.add(mesh);
  return mesh;
}

function makeRock(seed, width, height, depth) {
  const random = seeded(seed);
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = 0.82 + random() * 0.34;
    p.setXYZ(i, p.getX(i) * f * width, p.getY(i) * f * height, p.getZ(i) * f * depth);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function addFactory(scene, seed, x, z, scale = 1, main = true) {
  const random = seeded(seed);
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.scale.setScalar(scale);
  scene.add(root);

  const rock = new THREE.Mesh(makeRock(seed, main ? 12.5 : 8.4, 4.6, main ? 12 : 8), standard(main ? 0x293a3b : 0x27393c, { roughness: 1, metalness: 0.03, flatShading: true }));
  rock.position.y = -2.2;
  rock.receiveShadow = true;
  rock.castShadow = true;
  root.add(rock);
  cylinder(root, 0x20292b, [0, 0.3, 0], main ? 10.8 : 7.1, main ? 12.1 : 8.2, 1.35, 12, { roughness: 0.78 });
  cylinder(root, 0x535147, [0, 1.03, 0], main ? 10.5 : 6.9, main ? 10.5 : 6.9, 0.18, 12, { roughness: 0.68, metalness: 0.28 });

  // Foundry core with a layered, readable hot center.
  cylinder(root, 0x3c3730, [0, 2.48, 0], main ? 3.35 : 2.2, main ? 3.65 : 2.4, 2.75, 10, { roughness: 0.46, metalness: 0.58 });
  cylinder(root, 0x994b2e, [0, 3.91, 0], main ? 2.75 : 1.8, main ? 2.75 : 1.8, 0.18, 12, { emissive: 0x6e1f12, emissiveIntensity: 0.65, metalness: 0.5 });
  const core = cylinder(root, 0xff6138, [0, 3.66, 0], main ? 1.34 : 0.92, main ? 1.5 : 1.06, 1.2, 8, { emissive: 0xff391c, emissiveIntensity: 1.25, roughness: 0.32, metalness: 0.18 });
  core.rotation.y = 0.2;
  cylinder(root, 0x242d2d, [0, 4.31, 0], main ? 1.75 : 1.13, main ? 1.82 : 1.2, 0.24, 10, { roughness: 0.6, metalness: 0.56 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(main ? 2.86 : 1.9, 0.12, 8, 28), standard(0xd3974f, { metalness: 0.75, roughness: 0.3, emissive: 0x39200d, emissiveIntensity: 0.42 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 4.35;
  root.add(rim);

  const towers = main ? 5 : 3;
  for (let i = 0; i < towers; i++) {
    const a = (i / towers) * Math.PI * 2 + random() * 0.22;
    const r = (main ? 7.1 : 4.45) + random() * 0.8;
    const tx = Math.cos(a) * r, tz = Math.sin(a) * r;
    const h = (main ? 4.0 : 2.8) + random() * 2.4;
    box(root, i % 2 ? 0x55483b : 0x465052, [tx, 2.0 + h / 2, tz], [1.5 + random(), h, 1.5 + random()], { roughness: 0.7, metalness: 0.42 });
    cylinder(root, 0x242d2d, [tx, 2.2 + h, tz], 0.64, 0.8, 0.48, 8, { roughness: 0.48, metalness: 0.62 });
    box(root, 0xe09646, [tx, 2.14 + h / 2, tz + 0.76], [0.14, Math.min(1.7, h * 0.55), 0.04], { emissive: 0x71320f, emissiveIntensity: 0.72, shadow: false });
    rod(root, 0x6e5a43, [tx, 1.5, tz], [Math.cos(a + 0.8) * 1.7, 2.5, Math.sin(a + 0.8) * 1.7], 0.16);
  }
  for (let i = 0; i < 3; i++) {
    const a = 1.4 + i * 2.0;
    const x0 = Math.cos(a) * 4.2, z0 = Math.sin(a) * 4.2;
    const x1 = Math.cos(a) * 8.2, z1 = Math.sin(a) * 8.2;
    rod(root, 0x9a714c, [x0, 2.15, z0], [x1, 2.15 + (i % 2) * 0.2, z1], 0.22, { metalness: 0.6 });
    rod(root, 0x263235, [x0, 2.4, z0], [x1, 2.4 + (i % 2) * 0.2, z1], 0.09, { metalness: 0.3 });
  }
  const beacon = new THREE.PointLight(0xff683a, main ? 48 : 24, main ? 30 : 17, 1.7);
  beacon.position.set(0, 5, 0);
  root.add(beacon);
  return root;
}

function ribbon(route, stage, seed, texture) {
  const pts = 100, width = 5.3, positions = [], uvs = [], indices = [];
  for (let i = 0; i <= pts; i++) {
    const p = (STAGE_LENGTH * i) / pts;
    const x = pathX(route, p) + 0.06 * Math.sin((p / STAGE_LENGTH) * Math.PI);
    const z = stage * STAGE_LENGTH + p;
    const y = 4.14 + Math.sin((p / STAGE_LENGTH) * Math.PI) * 0.42;
    positions.push(x - width / 2, y, z, x + width / 2, y, z);
    uvs.push(0, p / 18, 1, p / 18);
    if (i < pts) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = standard(0xb3a691, { roughness: 0.74, metalness: 0.34, side: THREE.DoubleSide });
  material.map = texture;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.userData.route = route;
  mesh.userData.stage = stage;
  return mesh;
}

function trackEdge(scene, route, stage, sign) {
  const points = [];
  for (let i = 0; i <= 45; i++) {
    const p = (STAGE_LENGTH * i) / 45;
    points.push(new THREE.Vector3(pathX(route, p) + sign * 2.55, 4.37 + Math.sin((p / STAGE_LENGTH) * Math.PI) * 0.42, stage * STAGE_LENGTH + p));
  }
  const geom = new THREE.BufferGeometry().setFromPoints(points);
  const mesh = new THREE.Line(geom, new THREE.LineBasicMaterial({ color: route === "inner" ? 0xe2a25d : 0x7bc8b8, transparent: true, opacity: 0.74 }));
  scene.add(mesh);
}

function addHazards(scene, seed, stage, route, hazardNodes) {
  for (const h of hazardsFor(seed, stage, route)) {
    const group = new THREE.Group();
    const path = pathX(route, h.at);
    const y = 4.32 + Math.sin((h.at / STAGE_LENGTH) * Math.PI) * 0.42;
    group.position.set(path + h.center, y, stage * STAGE_LENGTH + h.at);
    const red = standard(0xff4936, { roughness: 0.3, metalness: 0.12, emissive: 0xff210d, emissiveIntensity: 0.7, transparent: true, opacity: 0.82 });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.25, 0.44), red);
    beam.castShadow = false;
    group.add(beam);
    const top = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.055, 5, 28), standard(0xff6f4a, { emissive: 0xff2410, emissiveIntensity: 0.4, transparent: true, opacity: 0.75 }));
    top.position.y = 0.7;
    top.rotation.x = Math.PI / 2;
    group.add(top);
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.5, 6), standard(0x4a3330, { metalness: 0.55, emissive: 0x8f210f, emissiveIntensity: 0.42 }));
      pylon.position.set(side * 1.1, 0.7, 0);
      group.add(pylon);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), standard(0xff9a66, { emissive: 0xff3416, emissiveIntensity: 1.3 }));
      lamp.position.set(side * 1.1, 1.47, 0);
      group.add(lamp);
    }
    group.userData.hazardId = h.id;
    group.userData.stage = stage;
    group.userData.route = route;
    scene.add(group);
    hazardNodes.push({ group, material: red, route, stage, at: h.at });
  }
}

function addPickups(scene, stage, route) {
  if (route !== "outer") return;
  for (const [i, at] of [82, 217].entries()) {
    const x = pathX(route, at) + (i ? 1.55 : -1.55);
    const y = 5.55 + Math.sin(i * 2.1) * 0.14;
    const group = new THREE.Group();
    group.position.set(x, y, stage * STAGE_LENGTH + at);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), standard(0x9de5d4, { roughness: 0.23, metalness: 0.38, emissive: 0x2be2ba, emissiveIntensity: 1.0 }));
    core.rotation.y = 0.42;
    group.add(core);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.045, 6, 20), standard(0xf0ad60, { metalness: 0.7, emissive: 0x71350e, emissiveIntensity: 0.5 }));
    hoop.rotation.x = Math.PI / 2;
    group.add(hoop);
    scene.add(group);
  }
}

function triangleWing(parent, material, side = 1) {
  const vertices = [
    0.2 * side, 0.05, 0.15,
    1.85 * side, -0.05, -1.0,
    0.42 * side, -0.03, -1.8,
    0.2 * side, 0.05, 0.15,
    0.42 * side, -0.03, -1.8,
    -0.08 * side, 0.03, -1.2,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.castShadow = true;
  parent.add(mesh);
}

function makeShip(parent, paint, accent, rival = false) {
  const group = new THREE.Group();
  parent.add(group);
  const hullMat = standard(paint, { roughness: 0.38, metalness: 0.64 });
  const trim = standard(accent, { roughness: 0.3, metalness: 0.76, emissive: accent, emissiveIntensity: 0.2 });
  const dark = standard(0x182628, { roughness: 0.44, metalness: 0.55 });
  const glass = standard(rival ? 0xffba7e : 0x99eddf, { roughness: 0.2, metalness: 0.32, emissive: rival ? 0xb53921 : 0x15685f, emissiveIntensity: 0.38 });
  const hull = new THREE.Mesh(new THREE.ConeGeometry(1.22, 3.85, 7, 1), hullMat);
  hull.rotation.x = Math.PI / 2;
  hull.position.y = 0;
  hull.castShadow = true;
  group.add(hull);
  const belly = new THREE.Mesh(new THREE.ConeGeometry(1.03, 3.52, 7, 1), dark);
  belly.rotation.x = Math.PI / 2;
  belly.scale.y = 0.8;
  belly.position.y = -0.28;
  group.add(belly);
  triangleWing(group, hullMat, -1);
  triangleWing(group, hullMat, 1);
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.82, 10, 7), glass);
  cockpit.scale.set(0.76, 0.5, 1.12);
  cockpit.position.set(0, 0.45, 0.28);
  cockpit.castShadow = true;
  group.add(cockpit);
  box(group, 0xd3c0a1, [0, 0.53, -0.64], [0.1, 0.08, 1.18], { metalness: 0.66, roughness: 0.36 });
  for (const s of [-1, 1]) {
    cylinder(group, 0x1f2829, [s * 0.56, -0.05, -1.56], 0.43, 0.53, 0.63, 8, { metalness: 0.68, roughness: 0.45 });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.27, 1.45, 8), standard(rival ? 0xff5640 : 0x72ddd2, { emissive: rival ? 0xff3618 : 0x12b4ac, emissiveIntensity: 1.65, transparent: true, opacity: 0.78 }));
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(s * 0.56, -0.06, -2.42);
    group.add(flame);
  }
  const modules = new THREE.Group();
  group.add(modules);
  if (!rival) {
    const coil = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.86 + i * 0.09, 0.045, 6, 18), standard(0xe3a253, { metalness: 0.75, emissive: 0x803d0d, emissiveIntensity: 0.55 }));
      ring.position.z = -0.82 - i * 0.35;
      coil.add(ring);
    }
    modules.add(coil);
    const ward = new THREE.Group();
    for (const side of [-1, 1]) {
      const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 6), standard(0x54cbbb, { metalness: 0.56, emissive: 0x169b8d, emissiveIntensity: 0.82, transparent: true, opacity: 0.8 }));
      hex.position.set(side * 1.44, 0.12, -0.45);
      hex.rotation.x = Math.PI / 2;
      ward.add(hex);
      rod(ward, 0x5dd9ca, [side * 1.32, 0.12, -0.4], [side * 1.78, 0.14, -0.82], 0.055, { emissive: 0x1ca294, emissiveIntensity: 0.7 });
    }
    modules.add(ward);
    const tow = new THREE.Group();
    rod(tow, 0xc79251, [0, 0.12, -1.2], [0, -0.28, -2.35], 0.09, { metalness: 0.7 });
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.07, 6, 12, Math.PI * 1.35), standard(0xe2b36e, { metalness: 0.72 }));
    hook.position.set(0, -0.34, -2.44);
    hook.rotation.y = Math.PI;
    tow.add(hook);
    modules.add(tow);
    modules.userData.coil = coil;
    modules.userData.ward = ward;
    modules.userData.tow = tow;
  }
  group.userData.modules = modules;
  group.userData.flames = group.children.filter((node) => node.geometry?.type === "ConeGeometry").slice(-2);
  return group;
}

function routePoint(route, stage, progress, offset = 0) {
  const p = clamp(progress, 0, STAGE_LENGTH);
  const x = pathX(route, p) + offset;
  const y = 4.2 + Math.sin((p / STAGE_LENGTH) * Math.PI) * 0.42;
  return new THREE.Vector3(x, y, stage * STAGE_LENGTH + p);
}

function createStarfield(scene, seed) {
  const r = seeded(seed + 9001);
  const p = [];
  for (let i = 0; i < 360; i++) p.push((r() - 0.5) * 170, 8 + r() * 46, r() * 1040 - 45);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  const dots = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xb7c8c4, size: 0.16, transparent: true, opacity: 0.55, sizeAttenuation: true }));
  scene.add(dots);
}

function fallbackRenderer(canvas, seed) {
  const ctx = canvas.getContext("2d");
  let width = 1, height = 1, scale = 1;
  function resize() {
    const r = canvas.getBoundingClientRect();
    scale = Math.min(1.55, window.devicePixelRatio || 1);
    width = Math.max(1, Math.floor(r.width * scale));
    height = Math.max(1, Math.floor(r.height * scale));
    canvas.width = width; canvas.height = height;
  }
  function render(s) {
    const w = width, h = height;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#12212a"); sky.addColorStop(0.58, "#52615c"); sky.addColorStop(1, "#172326");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.scale(scale, scale);
    const sw = w / scale, sh = h / scale;
    for (let i = 0; i < 8; i++) {
      const x = ((i * 173 + seed * 7) % (sw + 80)) - 40;
      const y = 35 + (i % 4) * 52;
      ctx.fillStyle = i % 2 ? "#293a3b" : "#364744";
      ctx.beginPath(); ctx.ellipse(x, y, 95 + (i % 3) * 16, 28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#d77a43"; ctx.fillRect(x - 20, y - 37, 40, 22);
      ctx.fillStyle = "#ffd184"; ctx.fillRect(x - 7, y - 34, 14, 12);
    }
    const horizon = sh * 0.43;
    ctx.strokeStyle = "#777761"; ctx.lineWidth = 1;
    for (const side of [-1, 1]) {
      for (let j = 0; j < 13; j++) {
        const p = (j + 1) / 13;
        const y = horizon + p * p * sh * 0.62;
        const span = p * sw * 0.32;
        const cx = sw / 2 + side * p * sw * 0.19;
        ctx.fillStyle = side < 0 ? "#394447" : "#41423d";
        ctx.beginPath(); ctx.moveTo(cx - span, y); ctx.lineTo(cx + span, y); ctx.lineTo(cx + span * 0.92, y + 11 * p + 2); ctx.lineTo(cx - span * 0.92, y + 11 * p + 2); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = side < 0 ? "#71c6b4" : "#d09a58";
        ctx.beginPath(); ctx.moveTo(cx - span, y); ctx.lineTo(cx + span, y); ctx.stroke();
      }
    }
    const local = ((s.stageProgress || 0) / STAGE_LENGTH) * 170;
    for (const hazard of s.hazards ?? []) {
      const ahead = hazard.at - (s.stageProgress || 0);
      if (ahead < -5 || ahead > 120) continue;
      const z = ahead / 120, y = horizon + (1 - z) * (sh * 0.48), x = sw / 2 + hazard.center * sw * 0.075;
      const sz = 10 + (1 - z) * 42;
      ctx.fillStyle = "#ff634d"; ctx.fillRect(x - sz, y - 4, sz * 2, 8);
      ctx.fillStyle = "#ffd5a0"; ctx.fillRect(x - sz, y - 5, sz * 2, 2);
    }
    const sx = sw / 2 + (s.laneOffset || 0) * sw * 0.025;
    const sy = sh * 0.74;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(-(s.laneVelocity || 0) * 0.025);
    ctx.fillStyle = "#172a2d"; ctx.beginPath(); ctx.moveTo(0, -29); ctx.lineTo(31, 13); ctx.lineTo(11, 9); ctx.lineTo(0, 19); ctx.lineTo(-11, 9); ctx.lineTo(-31, 13); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#d3a064"; ctx.beginPath(); ctx.moveTo(0, -25); ctx.lineTo(24, 10); ctx.lineTo(7, 5); ctx.lineTo(0, 13); ctx.lineTo(-7, 5); ctx.lineTo(-24, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#8ce8d8"; ctx.beginPath(); ctx.ellipse(0, -1, 7, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore(); ctx.restore();
  }
  resize();
  return { webgl: false, resize, render, dispose() {} };
}

export function createScene(canvas, seed = 113) {
  let gl;
  try { gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "low-power" }); } catch { gl = null; }
  if (!gl) return fallbackRenderer(canvas, seed);

  let gpu;
  try { gpu = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: false, powerPreference: "low-power" }); }
  catch { return fallbackRenderer(canvas, seed); }
  gpu.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 720 ? 1.2 : 1.55));
  gpu.outputColorSpace = THREE.SRGBColorSpace;
  gpu.toneMapping = THREE.ACESFilmicToneMapping;
  gpu.toneMappingExposure = 1.12;
  gpu.shadowMap.enabled = true;
  gpu.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const backdrop = skyTexture();
  scene.background = backdrop;
  scene.fog = new THREE.Fog(0x44524e, 82, 365);
  const camera = new THREE.PerspectiveCamera(56, 1, 0.12, 540);
  scene.add(new THREE.HemisphereLight(0xc6d7d1, 0x3b3026, 3.05));
  const sun = new THREE.DirectionalLight(0xffd2a1, 4.1);
  sun.position.set(-16, 33, -8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -35; sun.shadow.camera.right = 35; sun.shadow.camera.top = 38; sun.shadow.camera.bottom = -24;
  sun.shadow.camera.near = 0.1; sun.shadow.camera.far = 120;
  sun.shadow.bias = -0.0003;
  scene.add(sun);
  const warmFill = new THREE.DirectionalLight(0x8ccac2, 1.55);
  warmFill.position.set(20, 12, 25);
  scene.add(warmFill);

  const texture = plateTexture();
  const hazardNodes = [];
  const player = makeShip(scene, 0xb66d3f, 0xf0b76f, false);
  const rival = makeShip(scene, 0x824239, 0xff8660, true);
  player.scale.setScalar(0.76);
  rival.scale.setScalar(0.76);
  for (let i = 0; i <= 3; i++) addFactory(scene, seed + i * 71, 0, i * STAGE_LENGTH, 1, true);
  for (let i = 0; i < 3; i++) {
    addFactory(scene, seed + 1200 + i * 23, i % 2 ? -17 : 17, i * STAGE_LENGTH + STAGE_LENGTH * 0.5, 0.86, false);
  }
  for (let stage = 0; stage < 3; stage++) {
    for (const route of ["outer", "inner"]) {
      scene.add(ribbon(route, stage, seed, texture));
      trackEdge(scene, route, stage, -1);
      trackEdge(scene, route, stage, 1);
      addHazards(scene, seed, stage, route, hazardNodes);
      addPickups(scene, stage, route);
    }
  }
  createStarfield(scene, seed);
  const exhaustLights = [];
  for (const side of [-1, 1]) {
    const l = new THREE.PointLight(0x44d4d0, 7, 8, 2);
    l.position.set(side * 0.6, 0, -2.4);
    player.add(l); exhaustLights.push(l);
  }
  const shipShadow = new THREE.Mesh(new THREE.CircleGeometry(1.8, 16), standard(0x081113, { transparent: true, opacity: 0.22, side: THREE.DoubleSide, shadow: false }));
  shipShadow.rotation.x = -Math.PI / 2;
  shipShadow.position.y = -3.2;
  player.add(shipShadow);

  let width = 1, height = 1, lastResize = 0;
  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    width = Math.max(1, r.width); height = Math.max(1, r.height);
    gpu.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = width / height < 1 ? 61 : 54;
    camera.updateProjectionMatrix();
    lastResize = performance.now();
  }
  function render(state) {
    if (lastResize < performance.now() - 1500 && (Math.abs(canvas.clientWidth - width) > 2 || Math.abs(canvas.clientHeight - height) > 2)) resize();
    const progress = state.phase === "dock" ? 0 : state.stageProgress;
    const route = state.route ?? "outer";
    const p = routePoint(route, state.stage ?? 0, progress, state.laneOffset || 0);
    const sway = Math.sin((state.time || 0) * 1.8) * 0.035;
    player.position.set(p.x, p.y + 0.72 + sway, p.z);
    player.rotation.set(0.025 + (state.speed || 0) * 0.0015, Math.sin((state.time || 0) * 1.15) * 0.018, clamp(-(state.laneVelocity || 0) * 0.075, -0.32, 0.32));
    const moduleGroup = player.userData.modules;
    if (moduleGroup) {
      for (const type of ["coil", "ward", "tow"]) moduleGroup.userData[type].visible = state.module === type;
    }
    for (let i = 0; i < exhaustLights.length; i++) exhaustLights[i].intensity = state.boostTimer > 0 ? 15 : 5.2;

    const rStage = clamp(Math.floor(state.rivalDistance / STAGE_LENGTH), 0, 2);
    const rProgress = clamp(state.rivalDistance - rStage * STAGE_LENGTH, 0, STAGE_LENGTH);
    const rRoute = route === "inner" ? "outer" : "inner";
    const rp = routePoint(rRoute, rStage, rProgress, 1.6);
    rival.position.set(rp.x, rp.y + 0.72, rp.z);
    rival.rotation.z = Math.sin((state.time || 0) * 1.3 + 1) * 0.045;

    const camTarget = new THREE.Vector3(p.x * 0.96, p.y + 0.48, p.z + 20);
    camera.position.set(p.x * 0.92, p.y + 5.2, p.z - 14.2);
    camera.lookAt(camTarget);
    camera.updateMatrixWorld();
    const currentHazard = state.hazards?.find((h) => !h.hit && h.at >= (state.stageProgress || 0) && h.at - (state.stageProgress || 0) < 47);
    for (const node of hazardNodes) {
      if (node.stage !== state.stage || node.route !== route) continue;
      const active = currentHazard?.at === node.at;
      node.material.emissiveIntensity = active ? 1.15 + Math.sin((state.time || 0) * 12) * 0.22 : 0.6;
      node.material.opacity = active ? 0.98 : 0.72;
      node.group.scale.y = active ? 1.1 : 1;
    }
    gpu.render(scene, camera);
  }
  function dispose() {
    texture.dispose();
    backdrop.dispose();
    gpu.dispose();
  }
  resize();
  return { webgl: true, resize, render, dispose };
}
