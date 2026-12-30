import * as THREE from "../vendor/three.module.min.js";
import { previewShot } from "./game.js";

const sharedGeometry = {};
const mats = {
  rock: new THREE.MeshStandardMaterial({ color: 0x30414b, metalness: 0.16, roughness: 0.82 }),
  slate: new THREE.MeshStandardMaterial({ color: 0x5c7471, metalness: 0.25, roughness: 0.56 }),
  top: new THREE.MeshStandardMaterial({ color: 0x637f75, metalness: 0.16, roughness: 0.75 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xd4a263, metalness: 0.73, roughness: 0.32 }),
  bronze: new THREE.MeshStandardMaterial({ color: 0x75533c, metalness: 0.77, roughness: 0.38 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x172329, metalness: 0.42, roughness: 0.47 }),
  crystal: new THREE.MeshStandardMaterial({ color: 0x68d9df, emissive: 0x126a7a, emissiveIntensity: 1.65, metalness: 0.15, roughness: 0.19 }),
  enemy: new THREE.MeshStandardMaterial({ color: 0xc46f77, emissive: 0x541622, emissiveIntensity: 0.74, metalness: 0.38, roughness: 0.3 }),
  enemyGlow: new THREE.MeshBasicMaterial({ color: 0xff7c8d }),
  aim: new THREE.MeshBasicMaterial({ color: 0x6fe6d8 }),
  aimGood: new THREE.MeshBasicMaterial({ color: 0xffd27b }),
  cloud: new THREE.MeshBasicMaterial({ color: 0x526b75, transparent: true, opacity: 0.16, depthWrite: false }),
  ward: new THREE.MeshStandardMaterial({ color: 0x72d3e1, emissive: 0x125977, emissiveIntensity: 1.2, transparent: true, opacity: 0.33, roughness: 0.2 }),
};

sharedGeometry.ball = new THREE.SphereGeometry(1, 20, 14);
sharedGeometry.stone = new THREE.DodecahedronGeometry(1, 1);
sharedGeometry.post = new THREE.CylinderGeometry(0.11, 0.16, 0.5, 8);
sharedGeometry.cannon = new THREE.CylinderGeometry(0.12, 0.2, 0.85, 10);
sharedGeometry.ring = new THREE.TorusGeometry(0.78, 0.035, 8, 40);

function add(group, geometry, material, position, scale = [1, 1, 1], rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function block(group, material, position, scale, rotation = [0, 0, 0]) {
  return add(group, new THREE.BoxGeometry(1, 1, 1), material, position, scale, rotation);
}

function releaseGroup(group) {
  const shared = new Set(Object.values(sharedGeometry));
  group.traverse((object) => {
    if (object.geometry && !shared.has(object.geometry)) object.geometry.dispose();
  });
  group.parent?.remove(group);
}

function makeIsland(island) {
  const group = new THREE.Group();
  group.position.set(island.x, island.height, island.z);
  add(group, new THREE.CylinderGeometry(1.06, 0.72, 0.45, 10), mats.rock, [0, -0.18, 0], [1, 1, 1], [0, Math.PI / 10, 0]);
  add(group, sharedGeometry.stone, mats.rock, [-0.5, -0.54, 0.2], [0.55, 0.7, 0.55], [0.2, 0.6, 0.4]);
  add(group, sharedGeometry.stone, mats.rock, [0.46, -0.58, -0.15], [0.52, 0.65, 0.48], [0.4, 0.2, 0.9]);
  add(group, new THREE.CylinderGeometry(0.96, 0.99, 0.18, 10), mats.slate, [0, 0.08, 0], [1, 1, 1], [0, Math.PI / 10, 0]);
  add(group, new THREE.CylinderGeometry(0.83, 0.88, 0.08, 10), mats.top, [0, 0.2, 0], [1, 1, 1], [0, Math.PI / 10, 0]);
  const topRing = add(group, sharedGeometry.ring, mats.brass, [0, 0.27, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  topRing.material = island.cover ? mats.crystal : mats.brass;
  const selectionHalo = add(group, new THREE.TorusGeometry(1.03, 0.035, 8, 40), mats.crystal, [0, 0.44, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  selectionHalo.visible = false;

  const mount = new THREE.Group();
  mount.position.set(0, 0.31, 0);
  group.add(mount);
  add(mount, new THREE.CylinderGeometry(0.34, 0.42, 0.18, 9), mats.bronze, [0, 0.03, 0]);
  add(mount, sharedGeometry.post, mats.brass, [0, 0.28, -0.05], [0.7, 1, 0.7]);
  const barrel = add(mount, sharedGeometry.cannon, mats.dark, [0, 0.44, 0.29], [1, 1, 1], [Math.PI / 2, 0, 0]);
  barrel.position.set(0, 0.44, 0.34);
  add(mount, new THREE.TorusGeometry(0.16, 0.035, 6, 16), mats.brass, [0, 0.44, 0.74], [1, 1, 1], [Math.PI / 2, 0, 0]);

  const antenna = add(group, new THREE.ConeGeometry(0.12, 0.34, 7), mats.crystal, [0.63, 0.36, -0.55]);
  antenna.rotation.z = Math.PI * 0.12;
  for (let index = 0; index < 3; index++) {
    const point = (index / 3) * Math.PI * 2 + 0.2;
    add(group, sharedGeometry.post, mats.bronze, [Math.cos(point) * 0.66, 0.32, Math.sin(point) * 0.66], [0.35, 0.7, 0.35]);
  }
  group.userData.mount = mount;
  group.userData.baseY = island.height;
  group.userData.id = island.id;
  group.userData.selected = false;
  group.userData.selectionHalo = selectionHalo;
  return group;
}

function makeCore() {
  const root = new THREE.Group();
  add(root, new THREE.CylinderGeometry(1.18, 1.3, 0.35, 12), mats.dark, [0, 0.02, 0]);
  add(root, new THREE.CylinderGeometry(0.94, 1.02, 0.22, 12), mats.brass, [0, 0.3, 0]);
  add(root, new THREE.CylinderGeometry(0.56, 0.74, 1.15, 10), mats.slate, [0, 0.94, 0]);
  add(root, new THREE.CylinderGeometry(0.37, 0.56, 0.38, 9), mats.bronze, [0, 1.69, 0]);
  add(root, new THREE.OctahedronGeometry(0.38, 1), mats.crystal, [0, 2.11, 0], [1, 1.22, 1]);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    add(root, sharedGeometry.post, mats.brass, [Math.cos(angle) * 0.9, 0.48, Math.sin(angle) * 0.9], [0.45, 0.85, 0.45]);
  }
  return root;
}

function makeEnemy(enemy) {
  const root = new THREE.Group();
  root.position.set(enemy.x, 1.1 + (enemy.eta % 2) * 0.12, enemy.z);
  add(root, sharedGeometry.ball, mats.enemy, [0, 0, 0], [0.42, 0.24, 0.68]);
  add(root, new THREE.ConeGeometry(0.18, 0.8, 6), mats.bronze, [-0.45, 0.05, 0.12], [1, 0.45, 0.9], [0, 0, -Math.PI / 3]);
  add(root, new THREE.ConeGeometry(0.18, 0.8, 6), mats.bronze, [0.45, 0.05, 0.12], [1, 0.45, 0.9], [0, 0, Math.PI / 3]);
  add(root, new THREE.SphereGeometry(0.1, 12, 8), mats.enemyGlow, [0, 0.06, 0.59]);
  add(root, new THREE.TorusGeometry(enemy.shield ? 0.62 : 0.49, 0.035, 7, 28), enemy.shield ? mats.crystal : mats.enemyGlow, [0, -0.02, 0], [1, 0.58, 1], [Math.PI / 2, 0, 0]);
  root.userData.id = enemy.id;
  root.userData.baseY = root.position.y;
  root.userData.eta = enemy.eta;
  root.userData.shield = enemy.shield;
  return root;
}

function makeWarning(scene, enemy) {
  const from = new THREE.Vector3(enemy.x * 0.87, 0.14, enemy.z * 0.87);
  const to = new THREE.Vector3(enemy.x * 0.28, 0.14, enemy.z * 0.28);
  const geometry = new THREE.BufferGeometry().setFromPoints([from, to]);
  const material = new THREE.LineDashedMaterial({ color: 0xf16b76, dashSize: 0.18, gapSize: 0.1, transparent: true, opacity: enemy.eta === 1 ? 0.92 : 0.46 });
  const line = new THREE.Line(geometry, material);
  line.computeLineDistances();
  scene.add(line);
  return line;
}

function makeRay(origin, angle, length, material) {
  const direction = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
  const start = new THREE.Vector3(origin.x, (origin.height ?? origin.y ?? 0) + 0.9, origin.z);
  const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, length, 7, 1, true), material);
  ray.position.copy(start).addScaledVector(direction, length / 2);
  ray.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
  return ray;
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x18242c);
  scene.fog = new THREE.FogExp2(0x18242c, 0.019);
  const cloudfield = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI * 2 * i) / 8;
    const x = Math.cos(angle) * 8.3;
    const z = Math.sin(angle) * 8.3;
    const patch = new THREE.Group();
    patch.position.set(x, -0.5 + (i % 3) * 0.08, z);
    patch.rotation.y = -angle;
    for (const [offset, scale] of [[0, [1.9, 0.2, 0.8]], [-0.7, [1.15, 0.14, 0.55]], [0.7, [1.25, 0.17, 0.62]]]) {
      add(patch, sharedGeometry.ball, mats.cloud, [offset, 0, 0], scale);
    }
    cloudfield.add(patch);
  }
  scene.add(cloudfield);
  scene.add(new THREE.HemisphereLight(0xcbe7e2, 0x18212a, 1.9));
  const key = new THREE.DirectionalLight(0xffd4a0, 3.3);
  key.position.set(-6, 11, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -12;
  key.shadow.camera.right = 12;
  key.shadow.camera.top = 12;
  key.shadow.camera.bottom = -12;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x62b8cf, 1.8);
  fill.position.set(8, 5, -7);
  scene.add(fill);
  const lantern = new THREE.PointLight(0x36cce0, 2.3, 7, 2);
  lantern.position.set(0, 2.5, 0);
  scene.add(lantern);
  const ember = new THREE.PointLight(0xe19a56, 1.2, 8, 2);
  ember.position.set(-2, 1.1, 1.6);
  scene.add(ember);

  const world = new THREE.Group();
  scene.add(world);
  const core = makeCore();
  core.position.set(0, 0.05, 0);
  world.add(core);
  const islandGroups = new Map();
  const enemyGroups = new Map();
  let effects = [];
  let aimRay = null;
  let latest = null;
  let paused = false;
  let reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const clock = new THREE.Clock();
  let raf = 0;
  const camera = new THREE.OrthographicCamera(-8, 8, 8, -8, 0.1, 80);
  let extent = 8;

  function resize() {
    const bounds = canvas.parentElement.getBoundingClientRect();
    const width = Math.max(1, Math.floor(bounds.width));
    const height = Math.max(1, Math.floor(bounds.height));
    const aspect = width / height;
    camera.left = -extent * aspect;
    camera.right = extent * aspect;
    camera.top = extent;
    camera.bottom = -extent;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  function rebuild(state) {
    for (const group of islandGroups.values()) releaseGroup(group);
    for (const group of enemyGroups.values()) releaseGroup(group);
    for (const effect of effects) {
      scene.remove(effect);
      effect.geometry.dispose();
      effect.material.dispose();
    }
    islandGroups.clear();
    enemyGroups.clear();
    effects = [];
    if (aimRay) {
      scene.remove(aimRay);
      aimRay.geometry.dispose();
      aimRay = null;
    }
    for (const island of state.islands) {
      const group = makeIsland(island);
      world.add(group);
      islandGroups.set(island.id, group);
    }
    for (const enemy of state.enemies) {
      if (!enemy.alive) continue;
      const group = makeEnemy(enemy);
      world.add(group);
      enemyGroups.set(enemy.id, group);
      const warning = makeWarning(scene, enemy);
      effects.push(warning);
    }
    extent = 7.2 + (state.stage - 1) * 0.8;
    camera.position.set(8.8, 12.5, 10.2);
    camera.lookAt(0, 0.1, 0);
    resize();
  }

  function draw(state, isPaused = false) {
    latest = state;
    paused = isPaused;
    if (!draw.key || draw.key !== `${state.seed}-${state.stage}`) {
      draw.key = `${state.seed}-${state.stage}`;
      rebuild(state);
    } else if (enemyGroups.size !== state.enemies.filter((item) => item.alive).length) {
      rebuild(state);
    }
    for (const island of state.islands) {
      const group = islandGroups.get(island.id);
      if (!group) continue;
      group.userData.selected = island.id === state.selectedIsland;
      group.userData.selectionHalo.visible = group.userData.selected;
      group.rotation.y = island.rotation * Math.PI / 4;
      const bob = !reduced && !paused ? Math.sin(clock.elapsedTime * 1.12 + island.x * 0.6 + island.z) * 0.07 : 0;
      group.position.y = island.height + bob;
      group.scale.setScalar(island.id === state.selectedIsland ? 1.05 : 1);
    }
    const selected = state.islands.find((item) => item.id === state.selectedIsland);
    const preview = selected && state.selectedTarget ? previewShot(state) : null;
    if (aimRay) {
      scene.remove(aimRay);
      aimRay.geometry.dispose();
      aimRay = null;
    }
    if (selected && preview) {
      const bearing = ((preview.cannonBearing + state.aimOffset) * Math.PI) / 180;
      aimRay = makeRay(selected, bearing, 7.3, preview.accurate ? mats.aimGood : mats.aim);
      scene.add(aimRay);
    }
    for (const enemy of state.enemies) {
      const group = enemyGroups.get(enemy.id);
      if (group) {
        group.userData.eta = enemy.eta;
        const bob = !reduced && !paused ? Math.sin(clock.elapsedTime * 1.9 + enemy.x) * 0.06 : 0;
        group.position.y = group.userData.baseY + bob;
        group.scale.setScalar(enemy.id === state.selectedTarget ? 1.16 : 1);
      }
    }
    if (state.guardActive && !core.children.some((child) => child.userData.guardShell)) {
      const shell = new THREE.Mesh(new THREE.SphereGeometry(1.6, 24, 18), mats.ward);
      shell.position.set(0, 0.95, 0);
      shell.userData.guardShell = true;
      core.add(shell);
    } else if (!state.guardActive) {
      for (const child of [...core.children]) {
        if (child.userData.guardShell) {
          core.remove(child);
          child.geometry.dispose();
        }
      }
    }
    renderer.render(scene, camera);
  }

  function animate() {
    if (latest && latest.phase === "command" && !paused && !reduced) {
      world.rotation.y = Math.sin(clock.elapsedTime * 0.12) * 0.012;
      renderer.render(scene, camera);
    }
    raf = requestAnimationFrame(animate);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas.parentElement);
  window.matchMedia?.("(prefers-reduced-motion: reduce)").addEventListener?.("change", (event) => { reduced = event.matches; });
  raf = requestAnimationFrame(animate);
  return {
    draw,
    resize,
    dispose() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      for (const group of islandGroups.values()) releaseGroup(group);
      for (const group of enemyGroups.values()) releaseGroup(group);
      for (const effect of effects) {
        scene.remove(effect);
        effect.geometry.dispose();
        effect.material.dispose();
      }
      if (aimRay) {
        scene.remove(aimRay);
        aimRay.geometry.dispose();
      }
      releaseGroup(core);
      releaseGroup(cloudfield);
      renderer.dispose();
    },
  };
}
