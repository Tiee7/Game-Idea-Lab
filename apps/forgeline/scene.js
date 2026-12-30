import * as T from "../vendor/three.module.min.js";

const mat = (color, roughness = 0.65, metalness = 0.15, extra = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const M = {
  deck: mat(0x263634, 0.82, 0.32),
  tile: mat(0x53635a, 0.78, 0.25),
  tileLight: mat(0x6c7969, 0.73, 0.26),
  dark: mat(0x172223, 0.6, 0.45),
  rail: mat(0x879084, 0.42, 0.72),
  gold: mat(0xc9a66f, 0.42, 0.68),
  copper: mat(0x9b5a39, 0.38, 0.52),
  aqua: mat(0x6dd1bd, 0.35, 0.32, { emissive: 0x174940 }),
  aquaGlow: mat(0x77ead0, 0.25, 0.08, { emissive: 0x218f7c, emissiveIntensity: 1.7 }),
  orange: mat(0xe57b59, 0.4, 0.28, { emissive: 0x552016 }),
  orangeGlow: mat(0xff9763, 0.28, 0.05, { emissive: 0x9f2d10, emissiveIntensity: 1.45 }),
  pale: mat(0xd8d4bf, 0.5, 0.22),
  enemy: mat(0x77463e, 0.55, 0.36),
  enemyLight: mat(0xc66b53, 0.42, 0.33),
  shade: mat(0x10191a, 0.9, 0.15),
};

const box = (parent, x, y, z, w, h, d, material, bevel = false) => {
  const geometry = bevel ? new T.BoxGeometry(w, h, d, 1, 1, 1) : new T.BoxGeometry(w, h, d);
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};
const cylinder = (parent, x, y, z, top, bottom, h, material, sides = 12) => {
  const mesh = new T.Mesh(new T.CylinderGeometry(top, bottom, h, sides), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};
const sphere = (parent, x, y, z, r, material, segments = 12) => {
  const mesh = new T.Mesh(new T.SphereGeometry(r, segments, Math.max(6, segments >> 1)), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};
const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};

function point(s, x, y) {
  const spacing = 1.16;
  return [(x - (s.width - 1) / 2) * spacing, (y - (s.height - 1) / 2) * spacing];
}

function placeStructure(parent, x, z, seed, scale = 1) {
  const g = group(parent, x, 0, z);
  const h = 0.68 + (seed % 3) * 0.18;
  box(g, 0, h * 0.47, 0, 0.44 * scale, h * scale, 0.4 * scale, seed % 2 ? M.dark : M.copper);
  box(g, 0, h * scale + 0.08, 0, 0.58 * scale, 0.13 * scale, 0.54 * scale, M.rail);
  cylinder(g, 0, h * scale + 0.22, 0, 0.12 * scale, 0.15 * scale, 0.3 * scale, M.gold, 8);
  cylinder(g, 0, 0.04, 0, 0.34 * scale, 0.38 * scale, 0.09, M.dark, 8);
  return g;
}

function makeMap(scene, s) {
  const world = new T.Group();
  scene.add(world);
  const radiusX = s.width * 1.16;
  const radiusZ = s.height * 1.16;
  box(world, 0, -0.37, 0, radiusX + 0.9, 0.5, radiusZ + 0.92, M.dark);
  box(world, 0, -0.08, 0, radiusX + 0.5, 0.08, radiusZ + 0.5, M.deck);
  for (let y = 0; y < s.height; y++) {
    for (let x = 0; x < s.width; x++) {
      const [wx, wz] = point(s, x, y);
      if (x < s.width - 1) {
        const [nx] = point(s, x + 1, y);
        box(world, (wx + nx) / 2, 0.015, wz, 1.12, 0.055, 0.075, M.rail);
        box(world, (wx + nx) / 2, 0.052, wz + 0.12, 1.12, 0.03, 0.035, M.gold);
      }
      if (y < s.height - 1) {
        const [, nz] = point(s, x, y + 1);
        box(world, wx, 0.015, (wz + nz) / 2, 0.075, 0.055, 1.12, M.rail);
        box(world, wx + 0.12, 0.052, (wz + nz) / 2, 0.035, 0.03, 1.12, M.gold);
      }
      const isHot = x === s.hazard.x && y === s.hazard.y;
      const plate = new T.Mesh(new T.CylinderGeometry(0.48, 0.52, 0.14, 6), isHot ? M.copper : (x + y) % 3 === 0 ? M.tileLight : M.tile);
      plate.rotation.y = Math.PI / 6;
      plate.position.set(wx, 0.08, wz);
      plate.castShadow = plate.receiveShadow = true;
      plate.userData.cell = [x, y];
      plate.userData.hot = isHot;
      world.add(plate);
      const rivetMaterial = isHot ? M.orangeGlow : M.gold;
      for (const [dx, dz] of [[-0.32, -0.28], [0.32, -0.28], [-0.32, 0.28], [0.32, 0.28]])
        sphere(world, wx + dx, 0.159, wz + dz, 0.025, rivetMaterial, 7);
      if (isHot) {
        const ring = new T.Mesh(new T.TorusGeometry(0.32, 0.036, 8, 28), M.orangeGlow);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(wx, 0.2, wz);
        world.add(ring);
        const slash = box(world, wx, 0.188, wz, 0.68, 0.025, 0.055, M.orangeGlow);
        slash.rotation.y = Math.PI / 4;
      }
    }
  }

  const [cx, cy] = [Math.floor(s.width > 4 ? 2 : 1), Math.floor(s.height > 4 ? 2 : 1)];
  const [coreX, coreZ] = point(s, cx, cy);
  cylinder(world, coreX, 0.25, coreZ, 0.42, 0.48, 0.18, M.dark, 8);
  cylinder(world, coreX, 0.41, coreZ, 0.33, 0.38, 0.18, M.copper, 8);
  cylinder(world, coreX, 0.63, coreZ, 0.21, 0.31, 0.3, M.rail, 10);
  cylinder(world, coreX, 0.81, coreZ, 0.26, 0.26, 0.06, M.aquaGlow, 12);
  const coreRing = new T.Mesh(new T.TorusGeometry(0.49, 0.035, 8, 36), M.aquaGlow);
  coreRing.rotation.x = -Math.PI / 2;
  coreRing.position.set(coreX, 0.3, coreZ);
  world.add(coreRing);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    cylinder(world, coreX + Math.cos(a) * 0.39, 0.47, coreZ + Math.sin(a) * 0.39, 0.045, 0.06, 0.42, M.gold, 8);
  }

  for (let i = 0; i < s.width + 2; i++) {
    const x = -radiusX / 2 + i * 0.9;
    placeStructure(world, x, -radiusZ / 2 - 0.62, i, 0.78);
  }
  for (let i = 0; i < s.height; i++) {
    placeStructure(world, -radiusX / 2 - 0.62, -radiusZ / 2 + i * 1.2, i + 4, 0.55);
    placeStructure(world, radiusX / 2 + 0.62, -radiusZ / 2 + i * 1.1, i + 7, 0.65);
  }
  for (let i = 0; i < 3; i++) {
    const x = -radiusX / 2 + i * 1.4;
    cylinder(world, x, 0.45, radiusZ / 2 + 0.5, 0.08, 0.1, 0.9, M.rail, 8);
    const lamp = sphere(world, x, 0.94, radiusZ / 2 + 0.5, 0.1, i === s.sector ? M.orangeGlow : M.aquaGlow, 10);
    lamp.scale.set(1, 0.65, 1);
  }
  return { world, tileMeshes: world.children.filter((item) => item.userData.cell) };
}

function heroMesh(parent, hero, active, cellPoint) {
  const [x, z] = cellPoint;
  const g = group(parent, x, 0.2, z);
  const isShield = hero.id === 1;
  const main = isShield ? M.copper : M.aqua;
  const trim = isShield ? M.gold : M.pale;
  const halo = new T.Mesh(new T.TorusGeometry(active ? 0.42 : 0.34, active ? 0.045 : 0.025, 8, 24), active ? M.gold : main);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.1;
  g.add(halo);
  cylinder(g, 0, 0.12, 0, 0.25, 0.3, 0.12, M.dark, 10);
  cylinder(g, 0, 0.26, 0, 0.17, 0.22, 0.19, trim, 8);
  box(g, 0, 0.51, 0, 0.28, 0.42, 0.2, main);
  box(g, isShield ? 0.22 : -0.21, 0.52, 0, 0.15, 0.2, 0.26, trim);
  cylinder(g, 0, 0.8, 0, 0.16, 0.17, 0.2, isShield ? M.pale : M.gold, 8);
  sphere(g, 0, 0.81, 0.14, 0.055, isShield ? M.orangeGlow : M.aquaGlow, 8);
  box(g, isShield ? 0.26 : 0.26, 0.48, -0.1, 0.42, 0.09, 0.09, M.dark);
  cylinder(g, 0, 0.08, 0, 0.35, 0.35, 0.06, active ? M.gold : main, 12);
  return g;
}

function enemyMesh(parent, enemy, cellPoint) {
  const [x, z] = cellPoint;
  const g = group(parent, x, 0.22, z);
  const heavy = enemy.kind === "bulwark";
  const drone = enemy.kind === "drone";
  const base = new T.Mesh(new T.TorusGeometry(enemy.windup ? 0.43 : 0.34, enemy.windup ? 0.06 : 0.035, 8, 24), enemy.windup ? M.orangeGlow : M.enemyLight);
  base.rotation.x = -Math.PI / 2;
  base.position.y = 0.1;
  g.add(base);
  cylinder(g, 0, 0.11, 0, heavy ? 0.33 : 0.25, 0.31, 0.12, M.dark, heavy ? 8 : 10);
  if (drone) {
    sphere(g, 0, 0.44, 0, 0.25, M.enemyLight, 10);
    box(g, -0.34, 0.43, 0, 0.26, 0.07, 0.11, M.rail);
    box(g, 0.34, 0.43, 0, 0.26, 0.07, 0.11, M.rail);
  } else {
    box(g, 0, 0.43, 0, heavy ? 0.46 : 0.31, heavy ? 0.46 : 0.35, heavy ? 0.4 : 0.29, heavy ? M.enemy : M.enemyLight);
    cylinder(g, 0, 0.71, 0, heavy ? 0.19 : 0.14, heavy ? 0.22 : 0.16, 0.17, M.dark, 8);
    sphere(g, 0, 0.72, 0.13, 0.05, M.orangeGlow, 8);
    if (heavy) {
      box(g, 0.32, 0.44, 0.04, 0.13, 0.48, 0.34, M.gold);
      box(g, -0.27, 0.48, 0, 0.27, 0.08, 0.09, M.rail);
    } else box(g, 0.23, 0.42, -0.12, 0.35, 0.08, 0.08, M.dark);
  }
  for (let i = 0; i < enemy.hp; i++) {
    const bar = box(g, -0.12 + i * 0.12, 0.93, 0, 0.085, 0.04, 0.045, M.orangeGlow);
    bar.rotation.z = -0.18;
  }
  return g;
}

function tokenGroup(s, intent) {
  const g = new T.Group();
  const pts = (x, y) => point(s, x, y);
  for (const hero of s.heroes) {
    const active = s.phase === "live" && hero.id === s.active;
    heroMesh(g, hero, active, pts(hero.x, hero.y));
  }
  for (const enemy of s.enemies) {
    const [x, z] = pts(enemy.x, enemy.y);
    const piece = enemyMesh(g, enemy, [x, z]);
    if (s.markedId === enemy.id) {
      const marker = new T.Mesh(new T.TorusGeometry(0.49, 0.027, 6, 28), M.aquaGlow);
      marker.rotation.x = -Math.PI / 2;
      marker.position.set(x, 0.3, z);
      g.add(marker);
    }
    if (enemy.windup) {
      const arrow = new T.Mesh(new T.ConeGeometry(0.13, 0.23, 4), M.orangeGlow);
      arrow.rotation.x = Math.PI;
      arrow.position.set(x, 1.18, z);
      g.add(arrow);
    }
    piece.userData.enemyId = enemy.id;
  }
  if (intent === "move" || intent === "leap") {
    const hero = s.heroes[s.active];
    for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) {
      const dx = x - hero.x, dy = y - hero.y;
      const isCandidate = intent === "move" ? Math.abs(dx) + Math.abs(dy) === 1 : Math.abs(dx) + Math.abs(dy) === 2 && (dx === 0 || dy === 0);
      if (!isCandidate) continue;
      const [px, pz] = pts(x, y);
      const ring = new T.Mesh(new T.TorusGeometry(0.31, 0.022, 6, 20), M.aquaGlow);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(px, 0.22, pz);
      g.add(ring);
    }
  }
  return g;
}

export function createView(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  const scene = new T.Scene();
  scene.background = new T.Color(0x152426);
  scene.fog = new T.FogExp2(0x152426, 0.028);
  scene.add(new T.HemisphereLight(0xc3e1d4, 0x182120, 1.45));
  const sun = new T.DirectionalLight(0xffdcaa, 3.0);
  sun.position.set(-4, 8, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -8; sun.shadow.camera.right = 8; sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -8;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  const fill = new T.PointLight(0x4ac2ad, 17, 8, 2);
  fill.position.set(0, 3.2, -0.6);
  scene.add(fill);
  const forge = new T.PointLight(0xe2774e, 13, 7, 2);
  forge.position.set(-3.5, 1.5, 2.6);
  scene.add(forge);

  const camera = new T.OrthographicCamera(-5, 5, 4, -4, 0.1, 100);
  camera.position.set(7.3, 9.3, 8.4);
  camera.lookAt(0, 0.15, 0);
  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  let map = null;
  let tokens = null;
  let tokenStamp = "";
  let lastSector = -1;
  let currentState = null;
  let currentIntent = null;
  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const aspect = rect.width / rect.height;
    const height = Math.max(5.8, 7.2 / Math.max(1, currentState?.height || 4));
    camera.left = -height * aspect / 2;
    camera.right = height * aspect / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(Math.round(rect.width), Math.round(rect.height), false);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  function render(s, intent, now = 0) {
    currentState = s;
    currentIntent = intent;
    if (lastSector !== s.sector) {
      if (map) scene.remove(map.world);
      map = makeMap(scene, s);
      lastSector = s.sector;
      tokenStamp = "";
      resize();
    }
    const stamp = JSON.stringify([s.phase, s.active, s.heroes, s.enemies, s.hazard, s.markedId, s.guard, intent]);
    if (stamp !== tokenStamp) {
      if (tokens) scene.remove(tokens);
      tokens = tokenGroup(s, intent);
      scene.add(tokens);
      tokenStamp = stamp;
    }
    if (map) {
      for (const plate of map.tileMeshes) {
        const hot = plate.userData.hot;
        plate.material = hot && Math.floor(now / 430) % 2 === 0 ? M.orange : hot ? M.copper : plate.material;
      }
    }
    renderer.render(scene, camera);
  }
  function pick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(map?.tileMeshes || [], false);
    return hits.length ? hits[0].object.userData.cell : null;
  }
  function project(x, y) {
    const rect = canvas.getBoundingClientRect();
    const [wx, wz] = point(currentState, x, y);
    const p = new T.Vector3(wx, 0.2, wz).project(camera);
    return { x: (p.x + 1) * rect.width / 2, y: (1 - p.y) * rect.height / 2 };
  }
  return { render, pick, project, resize };
}
