import * as T from "../vendor/three.module.min.js";
import { CAMPAIGN } from "./game.js";

const TAU = Math.PI * 2;
const material = (color, roughness = 0.62, metalness = 0.38, extra = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });

function plateTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const base = ctx.createLinearGradient(0, 0, 512, 512);
  base.addColorStop(0, "#515855");
  base.addColorStop(0.48, "#202827");
  base.addColorStop(1, "#62605a");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = "rgba(220,226,211,.05)";
  for (let y = 0; y < 512; y += 18) ctx.fillRect(0, y, 512, 1);
  ctx.save();
  ctx.translate(256, 256);
  ctx.rotate(-Math.PI / 4);
  for (let x = -720; x < 720; x += 74) {
    ctx.fillStyle = x % 148 ? "rgba(230,185,104,.08)" : "rgba(230,185,104,.24)";
    ctx.fillRect(x, -520, 19, 1040);
  }
  ctx.restore();
  let seed = 24871;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 580; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.strokeStyle = rand() > 0.65 ? "rgba(223,174,92,.23)" : "rgba(216,225,218,.13)";
    ctx.lineWidth = 0.45 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - .5) * 24, y + rand() * 3);
    ctx.stroke();
  }
  for (const [x, y] of [[24, 24], [488, 24], [24, 488], [488, 488]]) {
    ctx.beginPath(); ctx.arc(x, y, 10, 0, TAU); ctx.fillStyle = "#111819"; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fillStyle = "#89928b"; ctx.fill();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.anisotropy = 6;
  return texture;
}

const addBox = (root, x, y, z, sx, sy, sz, mat, extra = {}) => {
  const mesh = new T.Mesh(new T.BoxGeometry(sx, sy, sz), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  Object.assign(mesh, extra);
  root.add(mesh);
  return mesh;
};
const addCylinder = (root, x, y, z, top, bottom, height, mat, sides = 12) => {
  const mesh = new T.Mesh(new T.CylinderGeometry(top, bottom, height, sides), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
};
const addSphere = (root, x, y, z, radius, mat, width = 16, height = 10) => {
  const mesh = new T.Mesh(new T.SphereGeometry(radius, width, height), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  root.add(mesh);
  return mesh;
};
function beam(root, a, b, radius, mat, sides = 8) {
  const from = new T.Vector3(a.x, a.y, a.z);
  const to = new T.Vector3(b.x, b.y, b.z);
  const delta = to.clone().sub(from);
  const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius, delta.length(), sides), mat);
  mesh.position.copy(from.clone().add(to).multiplyScalar(.5));
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}

function routePoint(index, count, y = .2) {
  const t = index / count * 4;
  const side = Math.floor(t) % 4;
  const f = t - Math.floor(t);
  const corners = [[-7.0, -5.1], [7.0, -5.1], [7.0, 5.1], [-7.0, 5.1], [-7.0, -5.1]];
  const a = corners[side], b = corners[side + 1];
  return new T.Vector3(a[0] + (b[0] - a[0]) * f, y, a[1] + (b[1] - a[1]) * f);
}
function edgePoint(edge, count, y = .2) {
  return routePoint(edge, count, y).lerp(routePoint((edge + 1) % count, count, y), .5);
}

function makeTrackSegment(root, a, b, materials, closed) {
  const group = new T.Group();
  const delta = b.clone().sub(a);
  const length = delta.length();
  const perpendicular = new T.Vector3(-delta.z, 0, delta.x).normalize().multiplyScalar(.25);
  const elevatedA = a.clone(); elevatedA.y = .22;
  const elevatedB = b.clone(); elevatedB.y = .22;
  for (const side of [-1, 1]) {
    const offset = perpendicular.clone().multiplyScalar(side);
    beam(group, elevatedA.clone().add(offset), elevatedB.clone().add(offset), .085, closed ? materials.railLit : materials.rail, 8);
  }
  const steps = Math.max(3, Math.floor(length / .58));
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const p = a.clone().lerp(b, f); p.y = .12;
    const sleeper = addBox(group, p.x, p.y, p.z, .78, .09, .19, i % 3 === 0 ? materials.ivory : materials.sleeper);
    const angle = Math.atan2(delta.x, delta.z);
    sleeper.rotation.y = angle;
  }
  root.add(group);
  return group;
}

function makeCart(root, materials) {
  const cart = new T.Group();
  addBox(cart, 0, .43, 0, 1.48, .42, .98, materials.iron);
  addBox(cart, -.08, .69, -.01, .78, .24, .74, materials.white);
  addBox(cart, -.11, .83, -.01, .43, .1, .53, materials.glass);
  addBox(cart, .58, .44, 0, .25, .3, 1.07, materials.dark);
  addBox(cart, -.68, .46, 0, .19, .22, 1.1, materials.dark);
  addBox(cart, -.14, .83, -.02, .68, .12, .65, materials.dark);
  const pilot = addCylinder(cart, -.12, 1.12, -.02, .29, .36, .58, materials.dark, 8);
  pilot.rotation.z = -.1;
  addSphere(cart, -.03, 1.53, -.02, .3, materials.ivory, 12, 9);
  addBox(cart, .2, 1.56, .05, .26, .12, .39, materials.glass);
  addBox(cart, -.12, 1.33, .02, .49, .08, .62, materials.amber);
  for (const side of [-1, 1]) {
    const arm = addCylinder(cart, .19, 1.15, side * .28, .1, .13, .56, materials.iron, 8);
    arm.rotation.z = -.45;
    addSphere(cart, .44, .95, side * .28, .11, materials.rubber, 10, 7);
  }
  for (const z of [-.46, .46]) {
    const wheel = addCylinder(cart, .02, .24, z, .27, .27, .15, materials.rubber, 12);
    wheel.rotation.x = Math.PI / 2;
    const hub = addCylinder(cart, .02, .24, z * 1.18, .11, .11, .04, materials.copper, 10);
    hub.rotation.x = Math.PI / 2;
  }
  const blade = new T.Group();
  blade.position.set(.82, .52, 0);
  const arc = new T.Mesh(new T.TorusGeometry(.47, .09, 10, 32, Math.PI * .86), materials.blade);
  arc.rotation.y = Math.PI / 2;
  arc.rotation.z = -.42;
  blade.add(arc);
  for (let i = 0; i < 5; i++) {
    const angle = -.42 + i * Math.PI * .86 / 4;
    const tooth = addBox(blade, Math.sin(angle) * .49, Math.cos(angle) * .49, 0, .18, .12, .15, materials.ivory);
    tooth.rotation.z = -angle;
  }
  cart.add(blade);
  const lamp = addSphere(cart, .79, .76, 0, .12, materials.cyan, 12, 8);
  const glow = new T.PointLight(0x68ddc1, 1.55, 5, 2);
  glow.position.set(.98, .8, 0);
  cart.add(glow);
  root.add(cart);
  return { cart, blade, lamp, glow };
}

function makeEnemy(root, materials, id, type) {
  const body = new T.Group();
  const shell = type === "shield" ? materials.black : materials.white;
  const hull = addCylinder(body, 0, .42, 0, .5, .72, .75, shell, 8);
  hull.rotation.z = Math.PI;
  addCylinder(body, 0, .91, 0, .37, .44, .31, type === "shield" ? materials.iron : materials.ivory, 8);
  addSphere(body, .03, 1.01, .35, .12, type === "shield" ? materials.amber : materials.red, 12, 8);
  addCylinder(body, -.05, 1.27, -.02, .07, .13, .56, type === "shield" ? materials.amber : materials.copper, 6);
  addSphere(body, -.05, 1.57, -.02, .12, type === "shield" ? materials.red : materials.amber, 10, 7);
  addBox(body, 0, .37, -.42, .78, .16, .24, materials.rubber);
  addBox(body, 0, .37, .42, .78, .16, .24, materials.rubber);
  for (const side of [-1, 1]) {
    const arm = addBox(body, side * .53, .59, 0, .2, .62, .24, materials.dark);
    arm.rotation.z = side * -.2;
    const wheel = addCylinder(body, 0, .18, side * .5, .25, .25, .16, materials.rubber, 10);
    wheel.rotation.x = Math.PI / 2;
  }
  if (type === "shield") {
    const shield = addBox(body, .5, .78, .01, .22, .93, .92, materials.iron);
    shield.rotation.y = -.22;
    addBox(body, .64, .79, .01, .06, .66, .68, materials.white);
    for (let i = 0; i < 4; i++) addBox(body, .68, .52 + i * .17, .02, .06, .035, .57, materials.black);
  } else {
    const spike = addCylinder(body, -.42, .47, 0, .05, .18, .8, materials.copper, 6);
    spike.rotation.z = Math.PI / 2;
  }
  body.traverse((child) => { child.userData.enemyId = id; });
  root.add(body);
  return body;
}

function canvasFallback(canvas, run, setup) {
  const box = canvas.getBoundingClientRect();
  const ratio = Math.min(devicePixelRatio || 1, 1.5);
  const width = Math.max(1, box.width), height = Math.max(1, box.height);
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
  }
  const c = canvas.getContext("2d");
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, width, height);
  const bg = c.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, "#182221"); bg.addColorStop(.52, "#0d1516"); bg.addColorStop(1, "#251d17");
  c.fillStyle = bg; c.fillRect(0, 0, width, height);
  c.strokeStyle = "#202d2b"; c.lineWidth = 1;
  for (let x = 0; x < width; x += 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, height); c.stroke(); }
  for (let y = 0; y < height; y += 24) { c.beginPath(); c.moveTo(0, y); c.lineTo(width, y); c.stroke(); }
  const cx = width * .5, cy = height * .52, rx = width * .36, rz = height * .32;
  const points = Array.from({ length: run.stations }, (_, i) => {
    const t = i / run.stations * Math.PI * 2;
    const cs = Math.cos(t), sn = Math.sin(t);
    return { x: cx + Math.sign(cs) * Math.abs(cs) ** .62 * rx, y: cy + Math.sign(sn) * Math.abs(sn) ** .62 * rz };
  });
  c.lineCap = "round";
  for (let i = 0; i < run.stations; i++) {
    const p = points[i], q = points[(i + 1) % run.stations];
    const open = run.gaps.includes(i);
    if (!open) {
      c.strokeStyle = "#9a9e90"; c.lineWidth = Math.max(5, width * .008);
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
      c.strokeStyle = "#d4b36e"; c.lineWidth = 2;
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
    } else {
      c.setLineDash([7, 6]); c.strokeStyle = "#e36e4f"; c.lineWidth = 3;
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); c.setLineDash([]);
    }
  }
  c.fillStyle = "#161e1d"; c.strokeStyle = "#b89459"; c.lineWidth = 2;
  c.fillRect(cx - rx * .22, cy - rz * .2, rx * .44, rz * .4); c.strokeRect(cx - rx * .22, cy - rz * .2, rx * .44, rz * .4);
  c.fillStyle = "#e7c67f"; c.font = "700 11px system-ui"; c.textAlign = "center";
  c.fillText("FREIGHT CORE", cx, cy + 4);
  for (let i = 0; i < points.length; i++) {
    c.fillStyle = run.gaps.includes(i) ? "#e57953" : "#727c75";
    c.beginPath(); c.arc(points[i].x, points[i].y, 4, 0, TAU); c.fill();
  }
  const p = points[run.player.pos];
  c.save(); c.translate(p.x, p.y); c.rotate(run.player.facing > 0 ? .25 : Math.PI + .25);
  c.fillStyle = "#dfe4dc"; c.strokeStyle = "#101716"; c.lineWidth = 2;
  c.beginPath(); c.roundRect(-10, -17, 20, 34, 4); c.fill(); c.stroke();
  c.fillStyle = "#73dfc2"; c.fillRect(4, -5, 8, 10); c.restore();
  for (const enemy of run.enemies) {
    const station = enemy.phase === "loop" ? enemy.pos : enemy.gate;
    const ep = points[station];
    const offset = enemy.phase === "incoming" ? 11 : 0;
    c.fillStyle = enemy.type === "shield" ? "#d2d0c4" : "#e97857";
    c.beginPath(); c.arc(ep.x + offset, ep.y + offset, 7, 0, TAU); c.fill();
    c.fillStyle = "#111716"; c.font = "700 8px system-ui"; c.fillText(enemy.phase === "incoming" ? String(enemy.eta) : String(enemy.hp), ep.x + offset, ep.y + offset + 3);
  }
  c.fillStyle = "#d5dfd8"; c.font = "700 10px system-ui"; c.textAlign = "left";
  c.fillText(`${setup.title} · 轨位 ${run.player.pos + 1}`, 14, height - 16);
}

function make2DView(worldCanvas, fallbackCanvas) {
  worldCanvas.hidden = true;
  fallbackCanvas.hidden = false;
  return {
    render(run) { canvasFallback(fallbackCanvas, run, CAMPAIGN[run.chapter]); },
    pick() { return null; },
    dispose() {},
    fallback: true,
  };
}

export function createView(canvas, fallbackCanvas) {
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  } catch {
    return make2DView(canvas, fallbackCanvas);
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.52;
  const scene = new T.Scene();
  scene.background = new T.Color(0x0a1011);
  scene.fog = new T.Fog(0x0a1011, 18, 39);
  const camera = new T.OrthographicCamera(-10.5, 10.5, 7, -7, .1, 80);
  camera.position.set(11, 20, 14);
  camera.lookAt(0, 0, 0);
  scene.add(new T.HemisphereLight(0xd9e4dc, 0x3f3328, 2.35));
  scene.add(new T.AmbientLight(0x8d9991, .56));
  const key = new T.DirectionalLight(0xffe2b8, 4.2);
  key.position.set(-8, 14, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -16; key.shadow.camera.right = 16; key.shadow.camera.top = 13; key.shadow.camera.bottom = -13;
  key.shadow.bias = -.0004; scene.add(key);
  const fill = new T.DirectionalLight(0x7bd3c4, 1.05);
  fill.position.set(9, 7, -10); scene.add(fill);
  const teal = new T.PointLight(0x43d8bd, 2.2, 25, 2); teal.position.set(-8, 5, -5); scene.add(teal);
  const amber = new T.PointLight(0xe99b48, 2.0, 20, 2); amber.position.set(7, 4, 6); scene.add(amber);

  const texture = plateTexture();
  const materials = {
    iron: material(0x5d6662, .55, .66, { map: texture }),
    dark: material(0x222a29, .8, .34),
    black: material(0x151a1a, .67, .47),
    white: material(0xd5d5c9, .51, .42),
    ivory: material(0xb7b7a8, .72, .22),
    steel: material(0x818a84, .4, .76),
    rail: material(0x555e5a, .37, .79),
    railLit: material(0x75bda3, .29, .66, { emissive: 0x2c7964, emissiveIntensity: .5 }),
    sleeper: material(0x373d39, .82, .2, { map: texture }),
    rubber: material(0x111615, .93, .06),
    copper: material(0xa9663d, .38, .65),
    amber: material(0xe8bd6e, .3, .58, { emissive: 0x986227, emissiveIntensity: .85 }),
    red: material(0xe75e43, .28, .35, { emissive: 0x9b2418, emissiveIntensity: 1.1 }),
    cyan: material(0x71e4c5, .2, .47, { emissive: 0x36c9a9, emissiveIntensity: 1.8 }),
    glass: material(0x6acbbd, .2, .45, { transparent: true, opacity: .82, emissive: 0x1a5e55, emissiveIntensity: .38 }),
    blade: material(0xe7e9dc, .25, .84, { emissive: 0x777a6e, emissiveIntensity: .22 }),
    core: material(0xf28a53, .2, .42, { emissive: 0xb84424, emissiveIntensity: 2.2 }),
  };

  const floor = new T.Group(); scene.add(floor);
  const deck = addBox(floor, 0, -.52, 0, 20, .72, 15.6, materials.dark);
  deck.receiveShadow = true;
  const top = addBox(floor, 0, -.13, 0, 19.5, .12, 15.1, materials.iron);
  top.receiveShadow = true;
  for (const z of [-7.15, 7.15]) {
    addBox(floor, 0, -.03, z, 18.8, .06, .52, materials.black);
    for (let x = -8.9; x < 9; x += .76) {
      const stripe = addBox(floor, x, .012, z, .35, .035, .55, x % 1.52 < .5 ? materials.amber : materials.dark);
      stripe.rotation.y = .26;
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = -9 + ((i * 37) % 18);
    const z = -6.4 + ((i * 29) % 12.8);
    if (Math.abs(x) < 6.8 && Math.abs(z) < 4.2) continue;
    const crate = addBox(floor, x, .1, z, .5 + (i % 3) * .22, .2 + (i % 4) * .12, .45 + (i % 2) * .28, i % 3 ? materials.dark : materials.iron);
    crate.rotation.y = (i % 5) * .17;
    addBox(floor, x, crate.scale.y + .24, z, .18, .28, .18, materials.copper);
  }
  const pipeA = addCylinder(floor, -8.7, .28, -3.7, .2, .2, 7.2, materials.copper, 10); pipeA.rotation.x = Math.PI / 2;
  const pipeB = addCylinder(floor, 8.4, .24, 4.1, .14, .14, 6.3, materials.steel, 8); pipeB.rotation.x = Math.PI / 2;
  const smokestack = new T.Group(); scene.add(smokestack);
  for (const [x, z, h] of [[-8.1, 5.9, 2.8], [8.2, -5.7, 3.6]]) {
    addCylinder(smokestack, x, h / 2, z, .48, .61, h, materials.dark, 10);
    addCylinder(smokestack, x, h + .08, z, .6, .6, .18, materials.copper, 10);
    const light = addSphere(smokestack, x, h + .22, z, .12, materials.red, 10, 7);
    light.userData.pulse = true;
  }

  const coreGroup = new T.Group(); scene.add(coreGroup);
  addBox(coreGroup, 0, .11, 0, 5.4, .28, 2.5, materials.black);
  addBox(coreGroup, -.2, .36, 0, 3.9, .46, 1.9, materials.iron);
  const cargo = addBox(coreGroup, -.25, .78, 0, 2.25, .7, 1.65, materials.white);
  cargo.rotation.y = .08;
  for (let x = -1.18; x <= .82; x += .5) {
    const stripe = addBox(coreGroup, x, .8, .85, .17, .74, .035, x % 1 > -.1 ? materials.black : materials.amber);
    stripe.rotation.y = .08;
  }
  addBox(coreGroup, 1.45, .59, 0, .92, 1.1, 1.4, materials.dark);
  addBox(coreGroup, 1.45, 1.14, 0, .48, .06, 1.44, materials.amber);
  const coreLamp = addSphere(coreGroup, 1.45, 1.31, .06, .19, materials.core, 16, 10);
  const coreLight = new T.PointLight(0xf17947, 2.5, 5, 2); coreLight.position.set(1.45, 1.55, .06); coreGroup.add(coreLight);
  const coreRing = new T.Mesh(new T.TorusGeometry(2.45, .035, 8, 64), materials.amber);
  coreRing.rotation.x = Math.PI / 2; coreRing.position.y = .02; coreGroup.add(coreRing);
  for (let i = 0; i < 6; i++) {
    const wheel = addCylinder(coreGroup, -1.8 + i * .7, .15, (i % 2 ? .78 : -.78), .24, .24, .14, materials.rubber, 12);
    wheel.rotation.x = Math.PI / 2;
  }

  const trackRoot = new T.Group(); scene.add(trackRoot);
  const switchRoot = new T.Group(); scene.add(switchRoot);
  const railSegments = [];
  const switchMeshes = new Map();
  let builtStations = 0;
  function clearGroup(group) {
    while (group.children.length) {
      const child = group.children[0];
      child.traverse?.((node) => { if (node.geometry) node.geometry.dispose(); });
      group.remove(child);
    }
  }
  function buildRoute(count) {
    clearGroup(trackRoot); clearGroup(switchRoot); railSegments.length = 0; switchMeshes.clear();
    builtStations = count;
    for (let i = 0; i < count; i++) {
      const a = routePoint(i, count); const b = routePoint((i + 1) % count, count);
      const seg = makeTrackSegment(trackRoot, a, b, materials, false);
      railSegments.push(seg);
      const station = addCylinder(trackRoot, a.x, .12, a.z, .35, .41, .19, i % 2 ? materials.dark : materials.iron, 10);
      addCylinder(trackRoot, a.x, .24, a.z, .13, .13, .06, i % 2 ? materials.ivory : materials.amber, 8);
      station.userData.station = i;
    }
    for (const edge of CAMPAIGN.find((stage) => stage.stations === count).switches) {
      const p = edgePoint(edge, count, .1);
      const sw = new T.Group();
      sw.position.copy(p);
      const base = addCylinder(sw, 0, .14, 0, .67, .67, .22, materials.dark, 12);
      base.rotation.y = .3;
      addCylinder(sw, 0, .29, 0, .38, .38, .12, materials.copper, 12);
      const lever = addBox(sw, .38, .49, 0, .8, .13, .16, materials.red);
      lever.rotation.y = .25;
      addCylinder(sw, -.42, .49, 0, .1, .1, .35, materials.ivory, 8);
      const lamp = addSphere(sw, -.42, .79, 0, .13, materials.red, 12, 8);
      const spurs = new T.Group();
      const inside = p.clone().setLength(Math.max(0, p.length() - 2.1)); inside.y = .28;
      const outside = p.clone().setLength(p.length() + 1.5); outside.y = .28;
      beam(spurs, p.clone().setY(.22), inside, .06, materials.red, 7);
      beam(spurs, p.clone().setY(.22), outside, .06, materials.railLit, 7);
      sw.add(spurs);
      switchRoot.add(sw); switchMeshes.set(edge, { group: sw, lever, lamp, spurs, inside, outside });
    }
  }

  const player = makeCart(scene, materials);
  const enemyRoot = new T.Group(); scene.add(enemyRoot);
  const enemyModels = new Map();
  const sparks = [];
  for (let i = 0; i < 18; i++) {
    const spark = addSphere(scene, 0, -40, 0, .055 + i % 3 * .025, i % 2 ? materials.amber : materials.cyan, 7, 5);
    sparks.push(spark);
  }
  const grid = new T.GridHelper(35, 35, 0x263331, 0x101716); grid.position.y = -.08; scene.add(grid);
  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  let previousTurn = -1, transitionAt = 0, previousPlayer = null;
  const previousEnemies = new Map();
  let previousChapter = -1;

  function smooth(now, duration = 230) {
    const x = Math.min(1, Math.max(0, (now - transitionAt) / duration));
    return x * x * (3 - 2 * x);
  }
  function targetPosition(enemy, count) {
    if (enemy.phase === "loop") return routePoint(enemy.pos, count, .2);
    const p = edgePoint(enemy.gate, count, .65);
    const direction = p.clone().setY(0).normalize();
    return p.add(direction.multiplyScalar(.95));
  }
  function render(run, now = performance.now()) {
    if (run.chapter !== previousChapter || run.stations !== builtStations) {
      buildRoute(run.stations);
      previousChapter = run.chapter;
      previousTurn = -1;
    }
    if (run.turn !== previousTurn) {
      transitionAt = now;
      previousPlayer = player.cart.position.clone();
      previousEnemies.clear();
      for (const [id, item] of enemyModels) previousEnemies.set(id, item.group.position.clone());
      previousTurn = run.turn;
    }
    const amount = smooth(now);
    const playerTarget = routePoint(run.player.pos, run.stations, .22);
    if (previousPlayer) player.cart.position.copy(previousPlayer).lerp(playerTarget, amount);
    else player.cart.position.copy(playerTarget);
    const from = routePoint(run.player.pos, run.stations);
    const to = routePoint(nextStation(run.player.pos, run.player.facing, run.stations), run.stations);
    const tangent = to.clone().sub(from);
    player.cart.rotation.y = Math.atan2(tangent.x, tangent.z);
    player.blade.rotation.y = run.player.facing > 0 ? -.3 : Math.PI + .3;
    player.cart.rotation.z = run.player.hull < run.player.maxHull ? Math.sin(now * .003) * .012 : Math.sin(now * .0018) * .006;
    player.glow.intensity = run.status === "playing" ? 1.6 + Math.sin(now * .006) * .22 : 1.05;

    for (let i = 0; i < railSegments.length; i++) {
      const open = run.gaps.includes(i);
      railSegments[i].visible = !open;
      if (open) {
        const switchItem = switchMeshes.get(i);
        if (switchItem) {
          switchItem.lamp.material = materials.red;
          switchItem.lever.material = materials.red;
          switchItem.group.rotation.y = -.18;
        }
      }
    }
    for (const [edge, item] of switchMeshes) {
      const open = run.gaps.includes(edge);
      item.lamp.material = open ? materials.red : materials.cyan;
      item.lever.material = open ? materials.red : materials.railLit;
      item.group.rotation.y = open ? -.18 : Math.PI / 2 - .18;
      item.spurs.children[0].visible = open;
      item.spurs.children[1].visible = !open;
      item.lamp.scale.setScalar(open ? 1 + Math.sin(now * .008) * .18 : 1);
    }

    const liveIds = new Set(run.enemies.map((enemy) => enemy.id));
    for (const [id, item] of enemyModels) {
      if (!liveIds.has(id)) { enemyRoot.remove(item.group); enemyModels.delete(id); }
    }
    for (const enemy of run.enemies) {
      let item = enemyModels.get(enemy.id);
      if (!item) {
        item = { group: makeEnemy(enemyRoot, materials, enemy.id, enemy.type), enemy };
        enemyModels.set(enemy.id, item);
      }
      item.enemy = enemy;
      const target = targetPosition(enemy, run.stations);
      const prior = previousEnemies.get(enemy.id) ?? item.group.position;
      item.group.position.copy(prior).lerp(target, amount);
      if (enemy.phase === "loop") {
        const ahead = routePoint(nextStation(enemy.pos, enemy.dir, run.stations), run.stations);
        const vec = ahead.sub(routePoint(enemy.pos, run.stations));
        item.group.rotation.y = Math.atan2(vec.x, vec.z);
      } else item.group.rotation.y = Math.atan2(target.x, target.z);
      const scale = enemy.stun ? .86 + Math.sin(now * .02) * .08 : 1;
      item.group.scale.setScalar(scale);
    }

    coreLamp.material = run.core <= 1 ? materials.red : materials.core;
    coreLight.intensity = run.core <= 1 ? 3.3 + Math.sin(now * .012) * .8 : 2.5 + Math.sin(now * .003) * .2;
    coreRing.material = run.gaps.length ? materials.amber : materials.railLit;
    coreRing.scale.setScalar(run.gaps.length ? .88 : 1.03 + Math.sin(now * .004) * .012);
    for (let i = 0; i < sparks.length; i++) {
      const angle = i * 2.399 + now * .00018;
      const radius = 2.3 + (i % 5) * .18;
      sparks[i].position.set(Math.cos(angle) * radius, .32 + (i % 4) * .24, Math.sin(angle) * radius);
      sparks[i].visible = run.status === "playing";
    }
    renderer.render(scene, camera);
  }

  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    const aspect = width / height;
    const viewHeight = aspect < 1.05 ? 20 : aspect < 1.42 ? 17 : 14.5;
    const viewWidth = viewHeight * aspect;
    camera.left = -viewWidth / 2; camera.right = viewWidth / 2;
    camera.top = viewHeight / 2; camera.bottom = -viewHeight / 2;
    camera.position.set(aspect < 1 ? 8 : 10, aspect < 1 ? 22 : 19, aspect < 1 ? 13 : 13);
    camera.updateProjectionMatrix(); camera.lookAt(0, 0, 0);
    renderer.setSize(width, height, false);
  }
  const observer = new ResizeObserver(resize); observer.observe(canvas); resize();
  function pick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects([...enemyModels.values()].map((item) => item.group), true)[0];
    let object = hit?.object;
    while (object && !object.userData.enemyId) object = object.parent;
    return object?.userData.enemyId ?? null;
  }
  return {
    render,
    pick,
    dispose() { observer.disconnect(); renderer.dispose(); texture.dispose(); },
    fallback: false,
  };
}

function nextStation(station, direction, count) { return (station + direction + count) % count; }
