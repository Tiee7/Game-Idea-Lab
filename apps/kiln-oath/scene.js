import * as T from "../vendor/three.module.min.js";
import { coverSectors, laneCount } from "./game.js";

const TAU = Math.PI * 2;
const STEP = TAU / 8;
const mat = (color, roughness = 0.56, metalness = 0.42, extra = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const box = (root, x, y, z, sx, sy, sz, material) => {
  const mesh = new T.Mesh(new T.BoxGeometry(sx, sy, sz), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
};
const cylinder = (root, x, y, z, top, bottom, height, material, sides = 12) => {
  const mesh = new T.Mesh(new T.CylinderGeometry(top, bottom, height, sides), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
};
const sphere = (root, x, y, z, radius, material, width = 16, height = 10) => {
  const mesh = new T.Mesh(new T.SphereGeometry(radius, width, height), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
};
const polar = (radius, sector) => {
  const angle = sector * STEP;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
};

function plateTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d");
  const base = c.createLinearGradient(0, 0, 512, 512);
  base.addColorStop(0, "#38454a");
  base.addColorStop(0.48, "#18252a");
  base.addColorStop(1, "#4c4a40");
  c.fillStyle = base;
  c.fillRect(0, 0, 512, 512);
  c.fillStyle = "rgba(214,220,208,.08)";
  for (let y = 8; y < 512; y += 18) c.fillRect(0, y, 512, 1);
  c.save();
  c.translate(256, 256);
  c.rotate(-Math.PI / 4);
  for (let i = -720; i < 720; i += 56) {
    c.fillStyle = i % 112 ? "rgba(229,151,66,.10)" : "rgba(229,151,66,.28)";
    c.fillRect(i, -520, 18, 1040);
  }
  c.restore();
  for (const [x, y] of [[32, 32], [480, 32], [32, 480], [480, 480]]) {
    c.beginPath();
    c.arc(x, y, 10, 0, TAU);
    c.fillStyle = "#080e11";
    c.fill();
    c.beginPath();
    c.arc(x, y, 5, 0, TAU);
    c.fillStyle = "#748187";
    c.fill();
    c.fillStyle = "#263237";
    c.fillRect(x - 5, y - 1, 10, 2);
  }
  let seed = 6403;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 460; i++) {
    const x = rand() * 512, y = rand() * 512;
    c.strokeStyle = rand() > 0.72 ? "rgba(238,179,105,.23)" : "rgba(198,213,210,.12)";
    c.lineWidth = rand() * 1.2 + 0.35;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (rand() - 0.5) * 22, y + rand() * 3);
    c.stroke();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 6;
  return texture;
}

function sectorPlate(root, inner, outer, sector, material, y = 0.04) {
  const start = sector * STEP + 0.025;
  const mesh = new T.Mesh(new T.RingGeometry(inner, outer, 1, 1, start, STEP - 0.05), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}

function makeRider(root, materials) {
  const sled = new T.Group();
  const chassis = new T.Group();
  sled.add(chassis);
  box(chassis, 0, 0.48, 0, 1.75, 0.38, 0.86, materials.iron);
  box(chassis, -0.11, 0.7, 0, 0.95, 0.19, 0.68, materials.brass);
  box(chassis, 0.48, 0.77, 0, 0.37, 0.2, 0.55, materials.glass);
  box(chassis, -0.83, 0.4, 0, 0.18, 0.22, 1.08, materials.dark);
  for (const z of [-0.52, 0.52]) {
    const wheel = cylinder(chassis, -0.02, 0.29, z, 0.3, 0.3, 0.17, materials.rubber, 12);
    wheel.rotation.x = Math.PI / 2;
    const hub = cylinder(chassis, -0.02, 0.29, z * 1.18, 0.13, 0.13, 0.04, materials.copper, 10);
    hub.rotation.x = Math.PI / 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const spoke = box(chassis, -0.02 + Math.cos(a) * 0.18, 0.29 + Math.sin(a) * 0.18, z * 1.18, 0.24, 0.035, 0.035, materials.steel);
      spoke.rotation.z = a;
    }
  }
  for (const z of [-0.22, 0.22]) {
    const pipe = cylinder(chassis, 0.66, 0.46, z, 0.1, 0.12, 0.76, materials.copper, 8);
    pipe.rotation.z = Math.PI / 2;
  }
  cylinder(chassis, 0.81, 0.63, 0, 0.1, 0.14, 0.16, materials.cyan, 10).rotation.z = Math.PI / 2;
  const lamp = new T.PointLight(0x56e4dd, 1.5, 5, 2);
  lamp.position.set(0.96, 0.78, 0);
  chassis.add(lamp);
  root.add(sled);
  return { sled, chassis, lamp };
}

function makeWarden(root, materials) {
  const body = new T.Group();
  cylinder(body, 0, 0.4, 0, 1.08, 1.36, 0.68, materials.dark, 10);
  cylinder(body, 0, 0.88, 0, 0.76, 0.88, 0.45, materials.steel, 10);
  const mantle = new T.Mesh(new T.DodecahedronGeometry(0.86, 1), materials.iron);
  mantle.position.y = 1.6;
  mantle.scale.set(0.87, 1.13, 0.87);
  mantle.castShadow = true;
  body.add(mantle);
  cylinder(body, 0, 1.55, 0, 0.48, 0.48, 0.18, materials.gold, 8);
  const heart = sphere(body, 0, 1.55, 0, 0.29, materials.heart, 24, 16);
  const crown = cylinder(body, 0, 2.28, 0, 0.04, 0.5, 0.62, materials.brass, 8);
  crown.rotation.z = Math.PI;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const fin = box(body, Math.cos(a) * 0.87, 1.5, Math.sin(a) * 0.87, 0.16, 0.68, 0.42, materials.copper);
    fin.rotation.y = -a;
  }
  const arms = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const pivot = new T.Group();
    pivot.position.set(Math.cos(a) * 0.72, 1.45, Math.sin(a) * 0.72);
    pivot.rotation.y = -a;
    const upper = box(pivot, 0.55, 0, 0, 1.1, 0.2, 0.22, materials.steel);
    upper.rotation.z = i % 2 ? 0.2 : -0.2;
    const joint = sphere(pivot, 1.08, 0, 0, 0.23, materials.gold, 12, 8);
    box(pivot, 1.34, -0.05, 0, 0.72, 0.18, 0.16, materials.iron);
    box(pivot, 1.68, -0.12, 0, 0.3, 0.26, 0.25, materials.red);
    body.add(pivot);
    arms.push(pivot);
  }
  const halo = new T.Mesh(new T.TorusGeometry(1.33, 0.055, 10, 64), materials.goldGlow);
  halo.position.y = 2.13;
  halo.rotation.x = Math.PI / 2;
  body.add(halo);
  const aura = new T.PointLight(0xff5429, 2.1, 8, 1.7);
  aura.position.set(0, 1.5, 0);
  body.add(aura);
  root.add(body);
  return { body, heart, arms, aura, halo };
}

function fanGeometry(target, radius) {
  const start = target * STEP - STEP * 1.6;
  const count = 14;
  const positions = [0, 0.13, 0];
  const indices = [];
  for (let i = 0; i <= count; i++) {
    const a = start + (i / count) * STEP * 3.2;
    positions.push(Math.cos(a) * radius, 0.13, Math.sin(a) * radius);
    if (i) indices.push(0, i, i + 1);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createView(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.7));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.45;
  const scene = new T.Scene();
  scene.background = new T.Color(0x080d11);
  scene.fog = new T.Fog(0x080d11, 23, 54);
  const camera = new T.PerspectiveCamera(39, 1, 0.1, 120);
  camera.position.set(13.8, 22, 19.5);
  camera.lookAt(0, 0.1, 0);
  scene.add(new T.HemisphereLight(0xb6d8e2, 0x39271d, 2.05));
  const key = new T.DirectionalLight(0xffdab2, 4.05);
  key.position.set(-9, 17, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -16;
  key.shadow.camera.right = key.shadow.camera.top = 16;
  key.shadow.bias = -0.00035;
  scene.add(key);
  const cold = new T.PointLight(0x54d8de, 2.6, 30, 2);
  cold.position.set(-10, 6, -5);
  scene.add(cold);
  const hot = new T.PointLight(0xff743d, 2.8, 28, 2);
  hot.position.set(8, 4, 8);
  scene.add(hot);

  const texture = plateTexture();
  const materials = {
    iron: mat(0x566166, 0.55, 0.68, { map: texture }),
    dark: mat(0x283236, 0.76, 0.34),
    steel: mat(0x839095, 0.35, 0.75),
    brass: mat(0x99703d, 0.38, 0.68),
    copper: mat(0xb96437, 0.42, 0.64),
    gold: mat(0xe5b761, 0.34, 0.58),
    rubber: mat(0x101518, 0.94, 0.07),
    glass: mat(0x5fd8d5, 0.2, 0.48, { transparent: true, opacity: 0.78, emissive: 0x123638, emissiveIntensity: 0.35 }),
    cyan: mat(0x6af2e9, 0.26, 0.42, { emissive: 0x2ad2cd, emissiveIntensity: 2.1 }),
    heart: mat(0xff6841, 0.22, 0.36, { emissive: 0xec311b, emissiveIntensity: 2.7 }),
    red: mat(0xfa5537, 0.28, 0.55, { emissive: 0xa32011, emissiveIntensity: 1.6 }),
    goldGlow: mat(0xefb65e, 0.26, 0.6, { emissive: 0xb97522, emissiveIntensity: 1.1 }),
  };

  const floor = new T.Group();
  scene.add(floor);
  const foundation = cylinder(floor, 0, -0.52, 0, 11.7, 12.2, 0.64, materials.dark, 48);
  foundation.receiveShadow = true;
  const lanes = [];
  const laneMaterials = [mat(0x526065, 0.67, 0.38, { map: texture }), mat(0x657276, 0.58, 0.36, { map: texture }), mat(0x505d61, 0.68, 0.38, { map: texture }), mat(0x66675e, 0.58, 0.42, { map: texture })];
  for (let lane = 1; lane <= 4; lane++) {
    const group = new T.Group();
    const inner = 2.75 + (lane - 1) * 2.12;
    const outer = inner + 2.02;
    for (let sector = 0; sector < 8; sector++) {
      const plate = sectorPlate(group, inner, outer, sector, laneMaterials[(lane + sector) % laneMaterials.length], 0.035 + lane * 0.006);
      if ((lane + sector) % 3 === 0) {
        const [x, z] = polar((inner + outer) / 2, sector + 0.5);
        const marker = box(group, x, 0.09, z, 0.9, 0.045, 0.075, (sector + lane) % 2 ? materials.copper : materials.steel);
        marker.rotation.y = -(sector + 0.5) * STEP;
      }
      for (const edge of [inner + 0.15, outer - 0.15]) {
        const [x, z] = polar(edge, sector + 0.5);
        const bolt = cylinder(group, x, 0.11 + lane * 0.004, z, 0.055, 0.055, 0.04, materials.gold, 8);
        bolt.rotation.x = Math.PI / 2;
      }
      plate.userData.sector = sector;
    }
    const railIn = new T.Mesh(new T.TorusGeometry(inner, 0.07, 7, 64), materials.copper);
    railIn.rotation.x = Math.PI / 2;
    railIn.position.y = 0.2;
    group.add(railIn);
    const railOut = new T.Mesh(new T.TorusGeometry(outer, 0.1, 8, 72), materials.steel);
    railOut.rotation.x = Math.PI / 2;
    railOut.position.y = 0.23;
    railOut.castShadow = true;
    group.add(railOut);
    for (let sector = 0; sector < 8; sector++) {
      const [x, z] = polar((inner + outer) / 2, sector);
      const seam = box(group, x, 0.13, z, outer - inner, 0.035, 0.05, materials.dark);
      seam.rotation.y = -(sector * STEP + Math.PI / 2);
    }
    lanes.push(group);
    floor.add(group);
  }

  const center = new T.Group();
  scene.add(center);
  cylinder(center, 0, 0.04, 0, 2.8, 3, 0.3, materials.dark, 24);
  const furnace = cylinder(center, 0, 0.23, 0, 2.35, 2.55, 0.16, materials.copper, 24);
  const coreRing = new T.Mesh(new T.TorusGeometry(1.9, 0.11, 12, 64), materials.goldGlow);
  coreRing.rotation.x = Math.PI / 2;
  coreRing.position.y = 0.4;
  center.add(coreRing);
  cylinder(center, 0, 0.42, 0, 1.48, 1.65, 0.2, materials.dark, 12);
  cylinder(center, 0, 0.57, 0, 0.78, 0.95, 0.24, materials.heart, 12);
  const molten = new T.PointLight(0xff512c, 3.1, 12, 1.5);
  molten.position.set(0, 1.5, 0);
  center.add(molten);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const [x, z] = polar(2.45, i / 1.5);
    const rib = box(center, x, 0.73, z, 0.2, 0.55, 0.36, i % 3 ? materials.steel : materials.brass);
    rib.rotation.y = -a;
  }
  for (let i = 0; i < 8; i++) {
    const [x, z] = polar(2.2, i);
    const pipe = cylinder(center, x, 1.1, z, 0.1, 0.13, 1.2, materials.steel, 8);
    pipe.rotation.x = Math.PI / 2;
    const cap = cylinder(center, x, 1.1, z, 0.13, 0.13, 0.12, materials.gold, 8);
  }

  const coverGroup = new T.Group();
  scene.add(coverGroup);
  const covers = [];
  for (let i = 0; i < 2; i++) {
    const plate = new T.Group();
    const shield = box(plate, 0, 0.95, 0, 0.5, 1.8, 1.45, materials.steel);
    shield.rotation.y = Math.PI / 4;
    for (const z of [-0.65, 0.65]) cylinder(plate, -0.05, 0.96, z, 0.12, 0.12, 0.22, materials.gold, 10).rotation.x = Math.PI / 2;
    const lamp = sphere(plate, 0, 1.95, 0, 0.12, materials.cyan, 12, 8);
    covers.push(plate);
    coverGroup.add(plate);
  }

  const rider = makeRider(scene, materials);
  const warden = makeWarden(scene, materials);
  const attackGroup = new T.Group();
  scene.add(attackGroup);
  const attackMaterial = mat(0xff4934, 0.28, 0.25, { color: 0xff4934, emissive: 0x9b160d, emissiveIntensity: 1.35, transparent: true, opacity: 0.62, side: T.DoubleSide, depthWrite: false });
  const sparks = [];
  for (let i = 0; i < 32; i++) {
    const glow = sphere(scene, 0, -20, 0, 0.07 + (i % 3) * 0.035, i % 2 ? materials.goldGlow : materials.cyan, 7, 5);
    sparks.push(glow);
  }

  const grid = new T.GridHelper(40, 40, 0x263337, 0x121b20);
  grid.position.y = -1;
  scene.add(grid);
  const horizon = new T.Mesh(new T.CircleGeometry(48, 48), mat(0x10171a, 0.95, 0.05));
  horizon.rotation.x = -Math.PI / 2;
  horizon.position.y = -1.06;
  scene.add(horizon);

  let lastAttackKey = "";
  function renderAttack(run) {
    while (attackGroup.children.length) {
      const child = attackGroup.children[0];
      child.geometry?.dispose?.();
      attackGroup.remove(child);
    }
    const intent = run.intent;
    if (!intent || run.exposed) return;
    const radius = 10.55;
    if (intent.type === "fan") {
      const mesh = new T.Mesh(fanGeometry(intent.sector, radius), attackMaterial);
      mesh.position.y = 0.02;
      attackGroup.add(mesh);
    } else if (intent.type === "crush") {
      const circle = new T.Mesh(new T.CircleGeometry(3.0, 32), attackMaterial);
      circle.rotation.x = -Math.PI / 2;
      circle.position.y = 0.14;
      attackGroup.add(circle);
      const ring = new T.Mesh(new T.TorusGeometry(3.15, 0.08, 8, 40), materials.red);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.2;
      attackGroup.add(ring);
    } else {
      const a = intent.sector * STEP;
      const dir = new T.Vector3(Math.cos(a), 0.01, Math.sin(a)).normalize();
      const beam = new T.Mesh(new T.CylinderGeometry(0.075, 0.14, radius, 8), attackMaterial);
      beam.position.set(dir.x * radius / 2, 0.23, dir.z * radius / 2);
      beam.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
      attackGroup.add(beam);
      const [x, z] = polar(radius, intent.sector);
      const reticle = new T.Mesh(new T.TorusGeometry(0.7, 0.095, 8, 32), materials.red);
      reticle.position.set(x, 0.19, z);
      reticle.rotation.x = Math.PI / 2;
      attackGroup.add(reticle);
    }
  }

  function paint(run, time = 0) {
    const rings = laneCount(run);
    lanes.forEach((group, index) => {
      group.visible = index < rings;
    });
    const coversNow = coverSectors(run);
    for (let i = 0; i < covers.length; i++) {
      const sector = coversNow[i];
      const radius = 3.75 + run.wave * 0.25;
      const [x, z] = polar(radius, sector);
      covers[i].position.set(x, 0, z);
      covers[i].rotation.y = -sector * STEP;
      covers[i].children[0].material = run.intent && run.intent.sector === sector && run.player.lane > 1 ? materials.cyan : materials.steel;
    }
    const playerRadius = 3.75 + (run.player.lane - 1) * 2.12;
    const [px, pz] = polar(playerRadius, run.player.sector);
    rider.sled.position.set(px, 0.12 + Math.sin(time * 0.004) * 0.035, pz);
    rider.sled.rotation.y = -run.player.sector * STEP + Math.PI / 2;
    rider.chassis.rotation.z = run.exposed ? Math.sin(time * 0.009) * 0.025 : Math.sin(time * 0.004) * 0.012;
    const hotState = run.status === "lost" ? 0x9e2420 : run.status === "won" ? 0x37c6b3 : run.exposed ? 0x51e3d8 : 0xff6541;
    materials.heart.color.setHex(hotState);
    materials.heart.emissive.setHex(hotState);
    materials.heart.emissiveIntensity = run.exposed ? 2.9 + Math.sin(time * 0.012) * 0.65 : 1.9 + Math.sin(time * 0.004) * 0.3;
    warden.aura.color.setHex(hotState);
    warden.aura.intensity = run.exposed ? 2.8 : 1.4 + Math.sin(time * 0.004) * 0.35;
    warden.body.rotation.y = Math.sin(time * 0.00025) * 0.12;
    warden.arms.forEach((arm, i) => {
      arm.rotation.z = Math.sin(time * 0.0018 + i * 1.4) * (run.intent ? 0.18 : 0.09) + (run.intent?.type === "fan" ? 0.12 : 0);
    });
    warden.heart.material = materials.heart;
    const v = run.intent ? `${run.intent.type}/${run.intent.sector}` : "open";
    if (v !== lastAttackKey) {
      renderAttack(run);
      lastAttackKey = v;
    }
    for (let i = 0; i < sparks.length; i++) {
      const a = i * 2.399 + time * 0.00014;
      const radius = 5.2 + (i % 6) * 0.9;
      sparks[i].position.set(Math.cos(a) * radius, 0.3 + (i % 5) * 0.55, Math.sin(a) * radius);
      sparks[i].visible = run.status !== "ready" && run.status !== "paused";
    }
    molten.intensity = 2.8 + Math.sin(time * 0.003) * 0.25;
    renderer.render(scene, camera);
  }

  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.x = width / height < 0.95 ? 10 : 11.8;
    camera.position.z = width / height < 0.95 ? 17.4 : 16.3;
    camera.position.y = width / height < 0.95 ? 19 : 19.6;
    camera.updateProjectionMatrix();
    camera.lookAt(0, 0.1, 0);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  return { render: paint, dispose: () => { observer.disconnect(); renderer.dispose(); } };
}

