import * as THREE from "../vendor/three.module.min.js";

const shared = (geometry, material) => new THREE.Mesh(geometry, material);
const squareCell = new THREE.BoxGeometry(0.94, 0.22, 0.94);
const smallSphere = new THREE.SphereGeometry(1, 18, 12);
const brass = new THREE.MeshStandardMaterial({ color: 0xd5a66c, metalness: 0.72, roughness: 0.31 });
const darkBrass = new THREE.MeshStandardMaterial({ color: 0x4d3829, metalness: 0.73, roughness: 0.42 });
const obsidian = new THREE.MeshStandardMaterial({ color: 0x1b2a2d, metalness: 0.38, roughness: 0.48 });
const tileMats = [
  new THREE.MeshStandardMaterial({ color: 0x62766e, metalness: 0.2, roughness: 0.63 }),
  new THREE.MeshStandardMaterial({ color: 0x718078, metalness: 0.24, roughness: 0.59 }),
  new THREE.MeshStandardMaterial({ color: 0x5c7175, metalness: 0.25, roughness: 0.57 }),
];
const pathMat = new THREE.MeshStandardMaterial({ color: 0xf2b86b, emissive: 0x7a3210, emissiveIntensity: 1.7, metalness: 0.62, roughness: 0.24 });
const pathNodeMat = new THREE.MeshBasicMaterial({ color: 0xffd99b });
const eyeMat = new THREE.MeshStandardMaterial({ color: 0xe8fff0, emissive: 0x6de4d2, emissiveIntensity: 2.4, roughness: 0.2 });
const wingMat = new THREE.MeshStandardMaterial({ color: 0x93e6d8, emissive: 0x16443e, emissiveIntensity: 0.6, metalness: 0.12, roughness: 0.42, transparent: true, opacity: 0.88 });
const floorGeometry = new THREE.BoxGeometry(1, 0.72, 1);
const beamGeometry = new THREE.BoxGeometry(1, 0.18, 0.18);
const ventGlow = new THREE.MeshStandardMaterial({ color: 0xff624b, emissive: 0x9f1e12, emissiveIntensity: 1.8, roughness: 0.27, metalness: 0.3 });
const sharedMaterials = new Set([brass, darkBrass, obsidian, pathMat, pathNodeMat, eyeMat, wingMat, ventGlow, ...tileMats]);

function textSprite(text, color = "#f5ddaf") {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "rgba(11,20,20,.76)";
  context.beginPath();
  context.roundRect(24, 28, 208, 74, 24);
  context.fill();
  context.strokeStyle = "rgba(213,170,107,.85)";
  context.lineWidth = 4;
  context.stroke();
  context.fillStyle = color;
  context.font = "600 42px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, 128, 66);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(1.12, 0.56, 1);
  return sprite;
}

function pbrTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#bac4bb";
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 4; y < 128; y += 13) {
    for (let x = 3; x < 128; x += 17) {
      const shade = ((x * 31 + y * 19) % 21) - 10;
      ctx.fillStyle = `rgba(45,67,62,${0.025 + Math.abs(shade) / 850})`;
      ctx.fillRect(x + shade / 7, y, 8 + Math.abs(shade), 1);
      ctx.fillStyle = "rgba(8,20,20,.13)";
      ctx.fillRect(x, y + 4, 1, 3);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const stoneMap = pbrTexture();
tileMats.forEach((material) => { material.map = stoneMap; material.needsUpdate = true; });

function add(group, geometry, material, position, scale = [1, 1, 1], rotation = [0, 0, 0]) {
  const mesh = shared(geometry, material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function tube(group, points, material, radius = 0.035) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  const geometry = new THREE.TubeGeometry(curve, Math.max(8, points.length * 5), radius, 7, false);
  return add(group, geometry, material, [0, 0, 0]);
}

function cellWorld(x, y, size, height = 0) {
  return [x - (size - 1) / 2, height, y - (size - 1) / 2];
}

function vertexWorld(point, size, height = 0.33) {
  return [point.x - size / 2, height, point.y - size / 2];
}

function creatureMaterial(color, roughness = 0.42) {
  return new THREE.MeshStandardMaterial({ color, metalness: 0.18, roughness, emissive: color, emissiveIntensity: 0.11 });
}

function makeCreature(pair, creature, size) {
  const species = pair.revealed ? speciesFor(creature.speciesId) : null;
  const root = new THREE.Group();
  const [x, , z] = cellWorld(creature.x, creature.y, size, 0.3);
  root.position.set(x, 0.3, z);
  const bodyMat = species ? creatureMaterial(species.color) : new THREE.MeshStandardMaterial({ color: 0x718184, metalness: 0.12, roughness: 0.84, transparent: true, opacity: 0.52 });
  const trimMat = species ? creatureMaterial(species.accent, 0.31) : darkBrass;
  const point = (px, py, pz) => [px, py, pz];
  const sphere = (p, s, mat = bodyMat) => add(root, smallSphere, mat, p, s);
  const cone = (p, s, mat = trimMat, rz = 0) => add(root, new THREE.ConeGeometry(0.15, 0.4, 7), mat, p, s, [0, 0, rz]);
  const rod = (p, q, radius, mat = trimMat) => {
    const a = new THREE.Vector3(...p);
    const b = new THREE.Vector3(...q);
    const direction = new THREE.Vector3().subVectors(b, a);
    const mesh = add(root, new THREE.CylinderGeometry(radius * 0.65, radius, direction.length(), 7), mat, a.add(b).multiplyScalar(0.5).toArray());
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return mesh;
  };
  if (!species) {
    sphere(point(0, 0.27, 0), [0.33, 0.38, 0.33], bodyMat);
    add(root, new THREE.IcosahedronGeometry(0.23, 1), new THREE.MeshStandardMaterial({ color: 0x9bb0aa, emissive: 0x213437, transparent: true, opacity: 0.44, roughness: 0.25 }), [0, 0.32, 0]);
    root.add(textSprite("未识纹", "#cbd7cf"));
  } else {
    sphere(point(0, 0.23, 0), [0.29, 0.22, 0.42]);
    sphere(point(0, 0.39, 0.21), [0.23, 0.2, 0.22], trimMat);
    sphere(point(-0.082, 0.43, 0.395), [0.042, 0.052, 0.032], eyeMat);
    sphere(point(0.082, 0.43, 0.395), [0.042, 0.052, 0.032], eyeMat);
    sphere(point(0, 0.31, 0.414), [0.09, 0.06, 0.08], bodyMat);
    switch (species.form) {
      case "moth":
        sphere(point(-0.32, 0.33, -0.02), [0.3, 0.07, 0.26], wingMat);
        sphere(point(0.32, 0.33, -0.02), [0.3, 0.07, 0.26], wingMat);
        sphere(point(-0.37, 0.37, 0.12), [0.14, 0.05, 0.14], trimMat);
        sphere(point(0.37, 0.37, 0.12), [0.14, 0.05, 0.14], trimMat);
        rod(point(-0.05, 0.53, 0.29), point(-0.16, 0.7, 0.21), 0.027);
        rod(point(0.05, 0.53, 0.29), point(0.16, 0.7, 0.21), 0.027);
        break;
      case "otter":
        sphere(point(0, 0.14, -0.02), [0.31, 0.18, 0.43]);
        rod(point(0, 0.22, -0.33), point(0.26, 0.39, -0.5), 0.09, trimMat);
        sphere(point(0, 0.43, 0.39), [0.16, 0.13, 0.16], trimMat);
        break;
      case "ram":
        sphere(point(-0.18, 0.53, 0.08), [0.1, 0.12, 0.1], trimMat);
        sphere(point(0.18, 0.53, 0.08), [0.1, 0.12, 0.1], trimMat);
        tube(root, [point(-0.18, 0.56, 0.1), point(-0.34, 0.7, 0.04), point(-0.27, 0.79, 0.2), point(-0.11, 0.69, 0.25)], trimMat, 0.052);
        tube(root, [point(0.18, 0.56, 0.1), point(0.34, 0.7, 0.04), point(0.27, 0.79, 0.2), point(0.11, 0.69, 0.25)], trimMat, 0.052);
        break;
      case "heron":
        rod(point(0, 0.4, 0.15), point(0, 0.78, 0.24), 0.09, bodyMat);
        rod(point(0, 0.78, 0.24), point(0.01, 0.84, 0.43), 0.105, trimMat);
        cone(point(0, 0.79, 0.63), [0.48, 0.49, 0.48], bodyMat, Math.PI / 2);
        sphere(point(-0.36, 0.3, -0.12), [0.29, 0.06, 0.22], wingMat);
        sphere(point(0.36, 0.3, -0.12), [0.29, 0.06, 0.22], wingMat);
        break;
      case "lynx":
      case "fox":
        cone(point(-0.15, 0.61, 0.18), [0.84, 0.9, 0.84], trimMat, -0.27);
        cone(point(0.15, 0.61, 0.18), [0.84, 0.9, 0.84], trimMat, 0.27);
        tube(root, [point(0.1, 0.2, -0.34), point(0.31, 0.25, -0.51), point(0.34, 0.41, -0.62)], trimMat, 0.085);
        break;
      case "ray":
        sphere(point(0, 0.24, 0), [0.25, 0.14, 0.3]);
        sphere(point(-0.43, 0.25, -0.03), [0.37, 0.08, 0.21], wingMat);
        sphere(point(0.43, 0.25, -0.03), [0.37, 0.08, 0.21], wingMat);
        tube(root, [point(0, 0.21, -0.25), point(0, 0.16, -0.47), point(0.06, 0.23, -0.68)], trimMat, 0.035);
        break;
      case "stag":
        for (const side of [-1, 1]) {
          tube(root, [point(side * 0.13, 0.52, 0.1), point(side * 0.22, 0.69, 0.12), point(side * 0.34, 0.73, 0.09), point(side * 0.36, 0.83, 0.21)], trimMat, 0.036);
          rod(point(side * 0.3, 0.7, 0.1), point(side * 0.42, 0.77, -0.02), 0.031, trimMat);
        }
        break;
      case "tortoise":
        sphere(point(0, 0.36, -0.02), [0.35, 0.24, 0.39], trimMat);
        for (const dx of [-1, 1]) for (const dz of [-1, 1]) sphere(point(dx * 0.22, 0.13, dz * 0.2), [0.12, 0.11, 0.15], bodyMat);
        break;
    }
    for (const dx of [-0.2, 0.2]) {
      sphere(point(dx, 0.07, 0.02), [0.07, 0.1, 0.09], trimMat);
      sphere(point(dx, 0.08, -0.23), [0.07, 0.1, 0.09], trimMat);
    }
    root.add(textSprite(species.name, "#f4dfb5"));
  }
  const badge = root.children.find((child) => child.isSprite);
  if (badge) badge.position.set(0, 0.95, -0.02);
  root.userData.baseY = 0.3;
  root.userData.pairId = creature.pairId;
  root.userData.creatureId = creature.id;
  return root;
}

// Tiny local lookup keeps render data away from the game rule module.
function speciesFor(id) {
  return {
    "lumen-moth": { name: "金纱灵蛾", form: "moth", color: 0x50d7cc, accent: 0xf7c36f },
    "kiln-otter": { name: "炉背獭", form: "otter", color: 0xe49a59, accent: 0x66d8e8 },
    "ward-ram": { name: "影篁角兽", form: "ram", color: 0x78946e, accent: 0xe1d69b },
    "rain-heron": { name: "雨纹鹭", form: "heron", color: 0x6489c5, accent: 0xb9e2ee },
    "brass-lynx": { name: "铜鬃山猫", form: "lynx", color: 0xd28b55, accent: 0x63cab7 },
    "hush-ray": { name: "静潮飞鳐", form: "ray", color: 0x8b71b8, accent: 0xf3d38b },
    "glass-stag": { name: "琉璃鹿", form: "stag", color: 0x7ba99a, accent: 0xd2bf83 },
    "cinder-fox": { name: "灰烬狐", form: "fox", color: 0xc77460, accent: 0x7cc9b5 },
    "moss-tortoise": { name: "青苔甲灵", form: "tortoise", color: 0x73916d, accent: 0xe5b66f },
  }[id];
}

function addBeam(group, a, b, thickness, material) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const delta = new THREE.Vector3().subVectors(end, start);
  const mesh = add(group, new THREE.BoxGeometry(delta.length(), thickness, thickness), material, start.add(end).multiplyScalar(0.5).toArray());
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), delta.normalize());
  return mesh;
}

function buildStage(scene, state, groups) {
  for (const child of groups.root.children) {
    child.traverse?.((node) => {
      if (node.geometry && node.geometry !== squareCell && node.geometry !== smallSphere) node.geometry.dispose();
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of materials) if (material && !sharedMaterials.has(material)) material.dispose();
    });
  }
  groups.root.clear();
  groups.creatures.clear();
  groups.path.clear();
  const size = state.size;
  const span = size + 1.9;
  const platform = add(groups.root, new THREE.BoxGeometry(span, 0.82, span), obsidian, [0, -0.49, 0], [1, 1, 1]);
  platform.receiveShadow = true;
  add(groups.root, new THREE.BoxGeometry(span + 0.32, 0.16, span + 0.32), brass, [0, -0.92, 0]);
  add(groups.root, new THREE.BoxGeometry(span + 0.58, 0.12, span + 0.58), darkBrass, [0, -1.05, 0]);
  add(groups.root, new THREE.BoxGeometry(span - 0.12, 0.11, span - 0.12), new THREE.MeshStandardMaterial({ color: 0x172327, metalness: 0.34, roughness: 0.63 }), [0, -0.04, 0]);
  const grid = size;
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const shade = ((x * 7 + y * 3 + state.wave) % tileMats.length);
      const tile = add(groups.root, squareCell, tileMats[shade], cellWorld(x, y, size, 0.06));
      tile.receiveShadow = true;
      if ((x + y) % 3 === 0) add(groups.root, new THREE.BoxGeometry(0.16, 0.025, 0.035), darkBrass, cellWorld(x, y, size, 0.185), [1, 1, 1], [0, 0, Math.PI / 4]);
    }
  }
  const half = size / 2;
  const edgeY = 0.18;
  addBeam(groups.root, [-half, edgeY, -half], [half, edgeY, -half], 0.14, brass);
  addBeam(groups.root, [half, edgeY, -half], [half, edgeY, half], 0.14, brass);
  addBeam(groups.root, [half, edgeY, half], [-half, edgeY, half], 0.14, brass);
  addBeam(groups.root, [-half, edgeY, half], [-half, edgeY, -half], 0.14, brass);
  for (let i = 0; i <= size; i++) {
    const x = i - half;
    const z = i - half;
    add(groups.root, new THREE.CylinderGeometry(0.055, 0.07, 0.08, 9), brass, [x, 0.25, -half]);
    add(groups.root, new THREE.CylinderGeometry(0.055, 0.07, 0.08, 9), brass, [x, 0.25, half]);
    add(groups.root, new THREE.CylinderGeometry(0.055, 0.07, 0.08, 9), brass, [-half, 0.25, z]);
    add(groups.root, new THREE.CylinderGeometry(0.055, 0.07, 0.08, 9), brass, [half, 0.25, z]);
  }

  const forge = cellWorld(state.forge.x, state.forge.y, size, 0.2);
  const forgeBase = add(groups.root, new THREE.CylinderGeometry(0.42, 0.5, 0.14, 10), brass, forge);
  forgeBase.rotation.x = 0;
  add(groups.root, new THREE.TorusGeometry(0.28, 0.035, 7, 22), pathMat, [forge[0], 0.3, forge[2]], [1, 1, 1], [Math.PI / 2, 0, 0]);
  add(groups.root, new THREE.OctahedronGeometry(0.19, 0), new THREE.MeshStandardMaterial({ color: 0xf0a45b, emissive: 0xc95616, emissiveIntensity: 1.2, metalness: 0.2, roughness: 0.25 }), [forge[0], 0.42, forge[2]]);
  for (const dx of [-0.34, 0.34]) {
    add(groups.root, new THREE.CylinderGeometry(0.065, 0.1, 0.42, 7), darkBrass, [forge[0] + dx, 0.39, forge[2] - 0.05]);
    add(groups.root, new THREE.TorusGeometry(0.1, 0.018, 5, 12), brass, [forge[0] + dx, 0.57, forge[2] - 0.05], [1, 1, 1], [Math.PI / 2, 0, 0]);
  }

  const vent = cellWorld(state.vent.x, state.vent.y, size, 0.2);
  add(groups.root, new THREE.CylinderGeometry(0.28, 0.32, 0.08, 9), darkBrass, vent);
  add(groups.root, new THREE.TorusGeometry(0.34, 0.05, 7, 24), ventGlow, [vent[0], 0.29, vent[2]], [1, 1, 1], [Math.PI / 2, 0, 0]);
  add(groups.root, new THREE.OctahedronGeometry(0.2, 1), ventGlow, [vent[0], 0.35, vent[2]], [0.72, 0.42, 0.72]);
  const ventLight = new THREE.PointLight(0xff513a, 2.1, 2.2, 2);
  ventLight.position.set(vent[0], 0.5, vent[2]);
  groups.root.add(ventLight);
  for (const radius of [0.53, 0.71]) {
    add(groups.root, new THREE.TorusGeometry(radius, 0.012, 5, 20), new THREE.MeshBasicMaterial({ color: 0xd83e32, transparent: true, opacity: 0.56 }), [vent[0], 0.22, vent[2]], [1, 1, 1], [Math.PI / 2, 0, 0]);
  }

  const orb = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const angle = (Math.PI / 2) * i;
    const marker = add(orb, new THREE.OctahedronGeometry(0.09, 0), pathNodeMat, [Math.cos(angle) * (span * 0.52), 0.2, Math.sin(angle) * (span * 0.52)]);
    marker.rotation.y = angle;
  }
  groups.root.add(orb);
  for (const creature of state.creatures) {
    const pair = state.pairs.find((item) => item.id === creature.pairId);
    const model = makeCreature(pair, creature, size);
    groups.creatures.add(model);
  }
  groups.root.add(groups.creatures);
  groups.root.add(groups.path);
  groups.size = size;
  groups.wave = state.wave;
  groups.seed = state.seed;
  groups.lastPath = "";
  groups.lastSelection = "";
}

function updatePath(state, group, groups) {
  const key = state.path.map((point) => `${point.x},${point.y}`).join(";");
  const selection = state.selectedPair ?? "";
  if (key === groups.lastPath && selection === groups.lastSelection) return;
  groups.lastPath = key;
  groups.lastSelection = selection;
  while (group.children.length) {
    const child = group.children[0];
    group.remove(child);
    if (child.geometry && child.geometry !== squareCell && child.geometry !== smallSphere) child.geometry.dispose();
    if (child.material && child.material !== pathMat && child.material !== pathNodeMat) child.material.dispose?.();
  }
  if (state.path.length) {
    for (let index = 0; index < state.path.length - 1; index++) {
      const a = new THREE.Vector3(...vertexWorld(state.path[index], state.size, 0.35));
      const b = new THREE.Vector3(...vertexWorld(state.path[index + 1], state.size, 0.35));
      const direction = new THREE.Vector3().subVectors(b, a);
      const mesh = add(group, new THREE.CylinderGeometry(0.054, 0.054, direction.length(), 8), pathMat, a.clone().add(b).multiplyScalar(0.5).toArray());
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    }
    for (const point of state.path) add(group, new THREE.SphereGeometry(0.09, 10, 8), pathNodeMat, vertexWorld(point, state.size, 0.36));
  }
  if (state.selectedPair) {
    const pair = state.pairs.find((item) => item.id === state.selectedPair);
    if (pair) {
      for (const cell of pair.cells) {
        const pos = cellWorld(cell.x, cell.y, state.size, 0.205);
        add(group, new THREE.TorusGeometry(0.43, 0.019, 6, 22), pathNodeMat, pos, [1, 1, 1], [Math.PI / 2, 0, 0]);
      }
    }
  }
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x142124);
  scene.fog = new THREE.FogExp2(0x142124, 0.016);
  scene.add(new THREE.HemisphereLight(0xcce7dc, 0x233238, 1.55));
  const key = new THREE.DirectionalLight(0xffdfb2, 4.05);
  key.position.set(-5.2, 10.4, 7.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -11;
  key.shadow.camera.right = 11;
  key.shadow.camera.top = 11;
  key.shadow.camera.bottom = -11;
  key.shadow.bias = -0.00055;
  key.shadow.normalBias = 0.035;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x78c9c7, 1.5);
  fill.position.set(7, 5, -6);
  scene.add(fill);
  const warm = new THREE.PointLight(0xd79658, 1.5, 18, 2);
  warm.position.set(-3, 2.7, -4);
  scene.add(warm);

  const groups = { root: new THREE.Group(), creatures: new THREE.Group(), path: new THREE.Group(), size: 0, wave: 0, seed: 0, lastPath: "", lastSelection: "" };
  scene.add(groups.root);
  const camera = new THREE.OrthographicCamera(-8, 8, 8, -8, 0.1, 80);
  let extent = 8;
  let latest = null;
  let paused = false;
  let reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const clock = new THREE.Clock();
  let frame = 0;

  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    const width = Math.max(1, Math.floor(box.width));
    const height = Math.max(1, Math.floor(box.height));
    const aspect = width / height;
    const half = extent;
    camera.left = -half * aspect;
    camera.right = half * aspect;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  function frameScene(state) {
    extent = state.size * 0.7 + 2;
    camera.position.set(extent * 0.72, extent * 1.48, extent * 1.55);
    camera.lookAt(0, 0.03, 0);
    resize();
  }

  function draw(state, isPaused = false) {
    latest = state;
    paused = isPaused;
    if (groups.size !== state.size || groups.wave !== state.wave || groups.seed !== state.seed) {
      frameScene(state);
      buildStage(scene, state, groups);
    }
    updatePath(state, groups.path, groups);
    for (const model of groups.creatures.children) {
      const selected = model.userData.pairId === state.selectedPair;
      const breathe = !reduced && !paused ? Math.sin(clock.elapsedTime * 1.5 + model.position.x) * 0.045 : 0;
      model.position.y = model.userData.baseY + breathe;
      model.rotation.y = selected && !reduced && !paused ? Math.sin(clock.elapsedTime * 1.1) * 0.15 : 0;
      model.scale.setScalar(selected ? 1.06 : 1);
    }
    renderer.render(scene, camera);
  }

  function animate() {
    if (!latest) return;
    const dt = Math.min(0.04, clock.getDelta());
    if (!paused && !reduced) groups.root.rotation.y = Math.sin(clock.elapsedTime * 0.11) * 0.012;
    else groups.root.rotation.y = 0;
    for (const child of groups.root.children) {
      if (child.type === "PointLight" && child.position.y < 0.7) child.intensity = 1.75 + Math.sin(clock.elapsedTime * 3.2) * 0.26;
    }
    renderer.render(scene, camera);
    frame = requestAnimationFrame(animate);
    void dt;
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas.parentElement);
  const motionChange = (event) => { reduced = event.matches; };
  window.matchMedia?.("(prefers-reduced-motion: reduce)").addEventListener?.("change", motionChange);
  frame = requestAnimationFrame(animate);
  return {
    draw,
    resize,
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.dispose();
    },
  };
}
