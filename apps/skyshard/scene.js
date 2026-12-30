import * as T from "../vendor/three.module.min.js";

const colors = {
  deep: 0x0a121a, stone: 0x28343b, edge: 0x69727a, gold: 0xd7ad6c,
  teal: 0x61d2c0, tealGlow: 0x4de7d2, moon: 0x91b6ef, moonGlow: 0x77baff,
  ember: 0xffb56f, violet: 0xb9a5ff, enemy: 0x8d514c, enemyGlow: 0xff755e,
  pale: 0xdedbca,
};
const material = (color, roughness = 0.72, metalness = 0.12, extra = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const M = {
  tile: [material(0x5b7078, 0.82, 0.18), material(0x708187, 0.76, 0.24), material(0x4d626b, 0.86, 0.2)],
  side: material(0x2a3a43, 0.84, 0.26), edge: material(0x89979a, 0.48, 0.64),
  dark: material(0x131e26, 0.82, 0.3), gold: material(colors.gold, 0.38, 0.67),
  teal: material(colors.teal, 0.36, 0.32, { emissive: 0x0b473d, emissiveIntensity: 0.7 }),
  tealGlow: material(colors.tealGlow, 0.24, 0.08, { emissive: 0x1c9885, emissiveIntensity: 1.8 }),
  moon: material(colors.moon, 0.36, 0.22, { emissive: 0x263f85, emissiveIntensity: 0.65 }),
  moonGlow: material(colors.moonGlow, 0.26, 0.12, { emissive: 0x315999, emissiveIntensity: 1.7 }),
  ember: material(colors.ember, 0.3, 0.16, { emissive: 0x78411b, emissiveIntensity: 1.15 }),
  violet: material(colors.violet, 0.28, 0.15, { emissive: 0x493374, emissiveIntensity: 0.95 }),
  enemy: material(colors.enemy, 0.65, 0.34), enemyLight: material(colors.enemyGlow, 0.32, 0.16, { emissive: 0x78251c, emissiveIntensity: 1.4 }),
  pale: material(colors.pale, 0.48, 0.3),
};

function makeStoneMap() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d");
  const base = c.createLinearGradient(0, 0, 256, 256);
  base.addColorStop(0, "#deded4"); base.addColorStop(0.5, "#afb7b4"); base.addColorStop(1, "#757f83");
  c.fillStyle = base; c.fillRect(0, 0, 256, 256);
  let seed = 731;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 1500; i++) {
    const x = rand() * 256, y = rand() * 256, r = 0.3 + rand() * 2.2;
    c.fillStyle = rand() > 0.48 ? "rgba(245,247,239,0.18)" : "rgba(27,38,43,0.17)";
    c.beginPath(); c.ellipse(x, y, r * 1.4, r, rand() * Math.PI, 0, Math.PI * 2); c.fill();
  }
  for (let i = 0; i < 15; i++) {
    const x = rand() * 230 + 13, y = rand() * 220 + 18;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rand() - 0.5) * 18, y + 3 + rand() * 12);
    c.lineTo(x + (rand() - 0.5) * 16, y + 15 + rand() * 13);
    c.strokeStyle = i % 3 ? "rgba(26,40,46,0.25)" : "rgba(242,221,177,0.28)";
    c.lineWidth = 1 + rand() * 1.5; c.stroke();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 4;
  for (const mat of [...M.tile, M.side]) { mat.map = texture; mat.roughnessMap = texture; mat.needsUpdate = true; }
  return texture;
}

const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g;
};
function mesh(parent, geometry, mat, x = 0, y = 0, z = 0) {
  const object = new T.Mesh(geometry, mat);
  object.position.set(x, y, z); object.castShadow = true; object.receiveShadow = true;
  parent.add(object); return object;
}
const box = (p, x, y, z, w, h, d, mat, bevel = false) =>
  mesh(p, new T.BoxGeometry(w, h, d), mat, x, y, z);
const cylinder = (p, x, y, z, radiusTop, radiusBottom, h, mat, sides = 10) =>
  mesh(p, new T.CylinderGeometry(radiusTop, radiusBottom, h, sides), mat, x, y, z);
const sphere = (p, x, y, z, r, mat, segments = 12) =>
  mesh(p, new T.SphereGeometry(r, segments, Math.max(6, segments >> 1)), mat, x, y, z);

function point(s, x, y) {
  const spacing = 1.47;
  return [(x - (s.width - 1) / 2) * spacing, (y - 2) * spacing];
}

function addRuin(parent, x, z, height, seed) {
  const p = group(parent, x, 0, z);
  cylinder(p, 0, 0.12, 0, 0.4, 0.47, 0.22, M.dark, 8);
  cylinder(p, 0, height * 0.45, 0, 0.21, 0.34, height * 0.8, seed % 2 ? M.side : M.tile[2], 6);
  cylinder(p, 0, height * 0.85, 0, 0.34, 0.3, 0.18, M.edge, 6);
  const jewel = sphere(p, 0, height + 0.14, 0, 0.09, seed % 2 ? M.tealGlow : M.gold, 8);
  jewel.userData.phase = seed * 0.7;
  return p;
}

function addRelic(parent, relic, p) {
  const item = group(parent, p[0], 0.29, p[1]);
  const mat = relic.kind === "ember" ? M.ember : relic.kind === "gale" ? M.tealGlow : M.violet;
  cylinder(item, 0, 0.03, 0, 0.37, 0.42, 0.08, M.dark, 8);
  const halo = mesh(item, new T.TorusGeometry(0.34, 0.025, 7, 28), mat, 0, 0.1, 0);
  halo.rotation.x = Math.PI / 2;
  const crystal = mesh(item, new T.OctahedronGeometry(0.28, 0), mat, 0, 0.38, 0);
  crystal.rotation.set(0.15, 0.4, Math.PI / 4);
  for (const [dx, dz] of [[-0.2, 0.1], [0.19, -0.08]]) {
    const shard = mesh(item, new T.OctahedronGeometry(0.12, 0), M.pale, dx, 0.27, dz);
    shard.rotation.set(0.4, 0.2, 0.8);
  }
  item.userData.kind = relic.kind;
  return item;
}

function addHero(parent, p) {
  const avatar = group(parent, p[0], 0.2, p[1]);
  cylinder(avatar, 0, 0.05, 0, 0.32, 0.39, 0.1, M.dark, 10);
  const robe = mesh(avatar, new T.ConeGeometry(0.31, 0.72, 6), M.teal, 0, 0.47, 0);
  robe.rotation.y = Math.PI / 6;
  cylinder(avatar, 0, 0.86, 0, 0.18, 0.19, 0.14, M.pale, 8);
  sphere(avatar, 0, 0.92, 0.1, 0.11, M.dark, 10);
  const mantle = box(avatar, 0, 0.46, -0.2, 0.28, 0.52, 0.12, M.moon);
  mantle.rotation.x = -0.14;
  cylinder(avatar, 0.34, 0.54, 0.04, 0.035, 0.045, 0.88, M.gold, 6);
  sphere(avatar, 0.34, 1.02, 0.04, 0.11, M.tealGlow, 8);
  const ring = mesh(avatar, new T.TorusGeometry(0.43, 0.037, 8, 28), M.gold, 0, 0.13, 0);
  ring.rotation.x = Math.PI / 2;
  return avatar;
}

function addEnemy(parent, enemy) {
  const avatar = group(parent);
  const heavy = enemy.kind === "warden";
  const wraith = enemy.kind === "wraith";
  const baseMat = enemy.windup ? M.enemyLight : M.enemy;
  const ring = mesh(avatar, new T.TorusGeometry(enemy.windup ? 0.43 : 0.34, enemy.windup ? 0.05 : 0.028, 8, 24), enemy.windup ? M.enemyLight : M.gold, 0, 0.1, 0);
  ring.rotation.x = Math.PI / 2;
  cylinder(avatar, 0, 0.05, 0, heavy ? 0.38 : 0.29, 0.4, 0.12, M.dark, 8);
  if (wraith) {
    const shell = sphere(avatar, 0, 0.48, 0, 0.28, M.moon, 12);
    shell.scale.set(0.92, 1.2, 0.83);
    for (const sign of [-1, 1]) {
      const wing = mesh(avatar, new T.ConeGeometry(0.16, 0.68, 4), M.enemy, sign * 0.31, 0.42, -0.04);
      wing.rotation.z = sign * 0.82;
    }
  } else {
    box(avatar, 0, 0.44, 0, heavy ? 0.51 : 0.38, heavy ? 0.47 : 0.38, 0.34, baseMat);
    const head = mesh(avatar, new T.IcosahedronGeometry(heavy ? 0.24 : 0.19, 0), heavy ? M.edge : M.enemyLight, 0, 0.74, 0.03);
    head.rotation.y = Math.PI / 5;
    for (const sign of [-1, 1]) {
      const horn = mesh(avatar, new T.ConeGeometry(0.09, heavy ? 0.48 : 0.31, 5), M.gold, sign * 0.22, 0.79, 0);
      horn.rotation.z = sign * -0.42;
    }
  }
  sphere(avatar, 0, wraith ? 0.5 : 0.75, 0.23, 0.065, M.enemyLight, 8);
  if (heavy) {
    box(avatar, 0.36, 0.47, 0, 0.11, 0.42, 0.4, M.gold);
    box(avatar, -0.36, 0.47, 0, 0.11, 0.42, 0.4, M.gold);
  }
  avatar.userData.alertRing = ring;
  return avatar;
}

export function createView(canvas) {
  makeStoneMap();
  const renderer = new T.WebGLRenderer({ canvas, alpha: false, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.8));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  const scene = new T.Scene();
  scene.background = new T.Color(colors.deep);
  scene.fog = new T.FogExp2(colors.deep, 0.035);
  const camera = new T.PerspectiveCamera(34, 1, 0.1, 80);
  const ambient = new T.HemisphereLight(0xb6c8d6, 0x293036, 2.55);
  scene.add(ambient);
  const keyLight = new T.DirectionalLight(0xffe2bd, 3.1);
  keyLight.position.set(-5, 9, 7); keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(768, 768); keyLight.shadow.camera.left = -8; keyLight.shadow.camera.right = 8;
  keyLight.shadow.camera.top = 8; keyLight.shadow.camera.bottom = -8; keyLight.shadow.bias = -0.001;
  scene.add(keyLight);
  const fill = new T.PointLight(0x588ed2, 27, 15); fill.position.set(2, 4, -3); scene.add(fill);
  const warm = new T.PointLight(0xff9e5c, 22, 14); warm.position.set(-4, 3, 2); scene.add(warm);
  const board = new T.Group(); scene.add(board);
  const dynamic = new T.Group(); scene.add(dynamic);
  const raycaster = new T.Raycaster();
  const ndc = new T.Vector2();
  let tiles = [];
  let currentSector = -1;
  let currentSize = "";
  let entitySignature = "";
  let lastWidth = 0;
  let lastHeight = 0;
  let latest = null;
  let relicObjects = new Map();
  let heroObject = null;
  let enemyObjects = new Map();
  let switchRing = null;

  function clear(group) {
    group.traverse((item) => {
      if (item.geometry) item.geometry.dispose();
    });
    while (group.children.length) group.remove(group.children[0]);
  }
  function rebuild(s) {
    clear(board); clear(dynamic);
    tiles = []; relicObjects = new Map(); enemyObjects = new Map(); heroObject = null;
    currentSector = s.sector; currentSize = `${s.width}x${s.height}`;
    const spacing = 1.47;
    const span = (s.width - 1) * spacing;
    const depth = 2 * spacing;
    box(board, 0, -0.58, 0, span + 2.0, 0.42, depth + 2.0, M.dark);
    box(board, 0, -0.34, 0, span + 1.55, 0.12, depth + 1.5, M.side);
    const nodes = [];
    for (let x = 0; x <= 2; x++) nodes.push([x, 2]);
    for (let x = 2; x < s.width; x++) nodes.push([x, 1], [x, 3]);
    const nodeSet = new Set(nodes.map(([x, y]) => `${x},${y}`));
    for (const [x, y] of nodes) {
      const [wx, wz] = point(s, x, y);
      const seed = (x * 3 + y * 5 + s.sector) % 3;
      cylinder(board, wx, -0.18, wz, 0.66, 0.72, 0.2, M.side, 6);
      const plate = cylinder(board, wx, -0.045, wz, 0.62, 0.67, 0.16, M.tile[seed], 6);
      plate.rotation.y = Math.PI / 6;
      plate.userData.cell = [x, y];
      tiles.push(plate);
      const rim = mesh(board, new T.TorusGeometry(0.57, 0.028, 6, 6), x === 0 && y === 2 ? M.gold : M.edge, wx, 0.05, wz);
      rim.rotation.x = Math.PI / 2; rim.rotation.z = Math.PI / 6;
      for (const [dx, dz] of [[-0.36, -0.34], [0.36, -0.34], [0.36, 0.34], [-0.36, 0.34]])
        sphere(board, wx + dx, 0.05, wz + dz, 0.035, M.gold, 7);
      if ((x + y + s.sector) % 4 === 0) {
        const inlay = box(board, wx, 0.05, wz, 0.46, 0.018, 0.035, M.gold);
        inlay.rotation.y = 0.4;
      }
      if (x === 0 && y === 2) {
        const entry = mesh(board, new T.TorusGeometry(0.39, 0.035, 7, 28), M.tealGlow, wx, 0.08, wz);
        entry.rotation.x = Math.PI / 2;
      }
      if (x === 2 && y === 2) {
        cylinder(board, wx, 0.13, wz, 0.32, 0.38, 0.12, M.dark, 8);
        const rune = mesh(board, new T.TorusGeometry(0.28, 0.03, 7, 6), M.gold, wx, 0.21, wz);
        rune.rotation.x = Math.PI / 2; rune.rotation.z = Math.PI / 6;
      }
    }
    for (const [x, y] of nodes) {
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const nx = x + dx, ny = y + dy;
        if (!nodeSet.has(`${nx},${ny}`)) continue;
        const [wx, wz] = point(s, x, y), [vx, vz] = point(s, nx, ny);
        const bridge = box(board, (wx + vx) / 2, -0.12, (wz + vz) / 2, dx ? 0.94 : 0.12, 0.085, dy ? 0.94 : 0.12, M.edge);
        if ((x === 2 && nx === 3) || (x === 1 && nx === 2 && y === 2)) bridge.material = M.gold;
      }
    }
    for (let x = 0; x < s.width + 1; x++) {
      const wx = (x - (s.width - 1) / 2) * spacing;
      for (const z of [-depth / 2 - 0.48, depth / 2 + 0.48]) {
        addRuin(board, wx, z, 0.85 + ((x + s.sector) % 3) * 0.22, x + (z < 0 ? 5 : 12));
      }
    }
    for (const [x, z, scale] of [
      [-span / 2 - 1.25, -1.9, 0.42], [span / 2 + 1.1, -1.8, 0.3],
      [-span / 2 - 0.95, 2.0, 0.34], [span / 2 + 1.05, 2.0, 0.4],
    ]) {
      const rock = mesh(board, new T.IcosahedronGeometry(scale, 0), M.side, x, -0.76, z);
      rock.rotation.set(x * 0.12, z * 0.18, 0.5);
    }
    for (const y of [1, 3]) {
      const [gx, gz] = point(s, 2, y);
      const active = (y === 1 && s.phaseKey === "sun") || (y === 3 && s.phaseKey === "moon");
      const mat = active ? y === 1 ? M.tealGlow : M.moonGlow : M.side;
      cylinder(board, gx, 0.3, gz, 0.52, 0.56, 0.11, M.dark, 8);
      const arch = mesh(board, new T.TorusGeometry(0.48, active ? 0.055 : 0.035, 8, 30), mat, gx, 0.58, gz);
      arch.rotation.x = Math.PI / 2;
      arch.scale.set(1, 1.05, 0.85);
      const postA = box(board, gx - 0.42, 0.45, gz, 0.075, 0.6, 0.075, M.edge);
      const postB = box(board, gx + 0.42, 0.45, gz, 0.075, 0.6, 0.075, M.edge);
      for (const post of [postA, postB]) post.rotation.y = Math.PI / 8;
    }
    switchRing = mesh(board, new T.TorusGeometry(0.31, 0.03, 8, 28), s.phaseKey === "sun" ? M.tealGlow : M.moonGlow, ...[point(s, 2, 2)[0], 0.25, point(s, 2, 2)[1]]);
    switchRing.rotation.x = Math.PI / 2;
    camera.position.set(0, 8.8, 10.5);
    camera.lookAt(0, -0.05, 0);
  }

  function syncEntities(s) {
    if (!heroObject) heroObject = addHero(dynamic, point(s, s.player.x, s.player.y));
    const heroAt = point(s, s.player.x, s.player.y);
    heroObject.position.set(heroAt[0], 0.2, heroAt[1]);
    const groundByKind = new Map(s.ground.map((relic) => [relic.kind, relic]));
    for (const [kind, object] of relicObjects) {
      if (groundByKind.has(kind)) continue;
      object.traverse((child) => { if (child.geometry) child.geometry.dispose(); });
      dynamic.remove(object); relicObjects.delete(kind);
    }
    for (const [kind, relic] of groundByKind) {
      const p = point(s, relic.x, relic.y);
      let item = relicObjects.get(kind);
      if (!item) { item = addRelic(dynamic, relic, p); relicObjects.set(kind, item); }
      else item.position.set(p[0], 0.29, p[1]);
    }
    const currentEnemies = new Set(s.enemies.map((enemy) => enemy.id));
    for (const [id, object] of enemyObjects) {
      if (currentEnemies.has(id)) continue;
      object.traverse((child) => { if (child.geometry) child.geometry.dispose(); });
      dynamic.remove(object); enemyObjects.delete(id);
    }
    for (const enemy of s.enemies) {
      let avatar = enemyObjects.get(enemy.id);
      if (!avatar) { avatar = addEnemy(dynamic, enemy); enemyObjects.set(enemy.id, avatar); }
      const [x, z] = point(s, enemy.x, enemy.y);
      avatar.position.set(x, 0.16, z);
      if (avatar.userData.alertRing) {
        avatar.userData.alertRing.material = enemy.windup ? M.enemyLight : M.gold;
        avatar.userData.alertRing.scale.setScalar(enemy.windup ? 1.22 : 1);
      }
    }
  }
  function size() {
    const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
    if (width !== lastWidth || height !== lastHeight) {
      lastWidth = width; lastHeight = height;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
  }
  function render(s, intent, time) {
    latest = s;
    if (currentSector !== s.sector || currentSize !== `${s.width}x${s.height}` || !switchRing) rebuild(s);
    else if (switchRing.material !== (s.phaseKey === "sun" ? M.tealGlow : M.moonGlow)) {
      switchRing.material = s.phaseKey === "sun" ? M.tealGlow : M.moonGlow;
      rebuild(s);
    }
    const signature = JSON.stringify([s.sector, s.phaseKey, s.player, s.cargo, s.ground, s.enemies]);
    if (signature !== entitySignature) {
      entitySignature = signature;
      syncEntities(s);
    }
    size();
    const seconds = (time || 0) * 0.001;
    for (const item of relicObjects.values()) {
      item.position.y = 0.29 + Math.sin(seconds * 2.1 + item.position.x) * 0.065;
      item.rotation.y = seconds * 0.24;
    }
    if (heroObject) heroObject.position.y = 0.2 + Math.sin(seconds * 1.55) * 0.035;
    scene.rotation.y = Math.sin(seconds * 0.16) * 0.012;
    renderer.render(scene, camera);
  }
  function project(x, y) {
    if (!latest) return { x: 0, y: 0 };
    const [wx, wz] = point(latest, x, y);
    const v = new T.Vector3(wx, 0.12, wz).project(camera);
    return { x: (v.x + 1) * 0.5 * canvas.clientWidth, y: (-v.y + 1) * 0.5 * canvas.clientHeight };
  }
  function pick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(tiles, false)[0];
    return hit?.object.userData.cell || null;
  }
  return { render, project, pick, dispose() { renderer.dispose(); } };
}
