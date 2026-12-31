import * as THREE from "../vendor/three.module.min.js";
import { LANES, STAGE_DISTANCE, layoutFor } from "./game.js";

const PALETTE = {
  ink: 0x111a1c,
  steel: 0x394442,
  slate: 0x596360,
  edge: 0x858980,
  brass: 0xd6a96d,
  copper: 0xa95e3d,
  teal: 0x62d9c4,
  ember: 0xf16d45,
  cream: 0xdcd8c9,
};
const BOX_CACHE = new Map();

function plateTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#59605a";
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 12; y < 512; y += 64) {
    for (let x = 12; x < 512; x += 128) {
      ctx.fillStyle = (x + y) % 3 ? "#646a62" : "#505952";
      ctx.fillRect(x, y, 112, 48);
      ctx.strokeStyle = "#343c3a";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, 110, 46);
      for (const [dx, dy] of [[8, 8], [104, 8], [8, 40], [104, 40]]) {
        ctx.fillStyle = "#1c2525";
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#a6a18d";
        ctx.fillRect(x + dx - 1, y + dy - 1, 1, 1);
      }
    }
  }
  ctx.globalAlpha = 0.23;
  for (let i = 0; i < 680; i++) {
    ctx.fillStyle = i % 4 ? "#d2b88e" : "#111a1b";
    const x = (i * 97) % 512;
    const y = (i * 151) % 512;
    ctx.fillRect(x, y, i % 9 === 0 ? 14 : 3, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.4, 5.4);
  return texture;
}

function mat(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: options.metalness ?? 0.2,
    roughness: options.roughness ?? 0.72,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    side: options.side ?? THREE.FrontSide,
    map: options.map ?? null,
  });
}

function addBox(parent, geometry, material, position, rotation = null, castShadow = false) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  if (rotation) mesh.rotation.set(...rotation);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function boxGeometry(w, h, d) {
  const key = `${w}/${h}/${d}`;
  if (!BOX_CACHE.has(key)) BOX_CACHE.set(key, new THREE.BoxGeometry(w, h, d));
  return BOX_CACHE.get(key);
}

function instanceRepeatedMeshes(parent) {
  for (const child of [...parent.children]) {
    if (child.isGroup) instanceRepeatedMeshes(child);
  }
  const pools = new Map();
  for (const child of parent.children) {
    if (!child.isMesh || child.isInstancedMesh || Array.isArray(child.material)) continue;
    const key = `${child.geometry.uuid}/${child.material.uuid}/${child.castShadow}/${child.receiveShadow}`;
    if (!pools.has(key)) pools.set(key, []);
    pools.get(key).push(child);
  }
  for (const meshes of pools.values()) {
    if (meshes.length < 3) continue;
    const first = meshes[0];
    const instances = new THREE.InstancedMesh(first.geometry, first.material, meshes.length);
    instances.castShadow = first.castShadow;
    instances.receiveShadow = first.receiveShadow;
    const matrix = new THREE.Matrix4();
    meshes.forEach((mesh, index) => {
      mesh.updateMatrix();
      matrix.copy(mesh.matrix);
      instances.setMatrixAt(index, matrix);
      parent.remove(mesh);
    });
    instances.instanceMatrix.needsUpdate = true;
    instances.computeBoundingSphere();
    parent.add(instances);
  }
}

function tube(parent, radius, length, material, position, orientation = "z") {
  const geometry = new THREE.CylinderGeometry(radius, radius, length, 10, 1, true);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  if (orientation === "x") mesh.rotation.z = Math.PI / 2;
  if (orientation === "z") mesh.rotation.x = Math.PI / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function gearRing(parent, radius, tubeRadius, material, position, horizontal = true) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tubeRadius, 9, 56), material);
  mesh.position.set(...position);
  if (horizontal) mesh.rotation.x = Math.PI / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeSky() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 0, 512);
  gradient.addColorStop(0, "#15252c");
  gradient.addColorStop(0.38, "#334746");
  gradient.addColorStop(0.55, "#877765");
  gradient.addColorStop(0.64, "#b06d4b");
  gradient.addColorStop(1, "#1a2525");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 120; i++) {
    const x = (i * 173) % 1024;
    const y = 124 + ((i * 71) % 210);
    const w = 30 + ((i * 43) % 140);
    ctx.fillStyle = i % 3 ? "#c9ad8a1c" : "#e6c48a22";
    ctx.fillRect(x, y, w, 2 + (i % 4));
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
}

function buildFactory(scene, shared) {
  const factory = new THREE.Group();
  scene.add(factory);
  const { steel, slate, brass, dark, glow, texture } = shared;
  const span = boxGeometry(0.45, 14, 0.8);
  const beam = boxGeometry(16.5, 0.55, 0.75);
  const pillar = boxGeometry(1.1, 17, 1.8);
  const window = boxGeometry(0.16, 8, 0.28);
  for (let i = 0; i < 8; i++) {
    const z = -14 + i * 36;
    for (const side of [-1, 1]) {
      const x = side * (8.4 + (i % 3) * 0.7);
      addBox(factory, pillar, i % 2 ? slate : steel, [x, 3.7 + (i % 4) * 0.35, z]);
      addBox(factory, boxGeometry(1.45, 0.4, 2.25), dark, [x, -2.8, z]);
      for (let row = 0; row < 4; row++) {
        addBox(factory, window, i % 2 ? glow : brass, [x - side * 0.58, -0.3 + row * 1.55, z + 1.05], [0, 0, -side * 0.08]);
      }
      tube(factory, 0.09, 12 + (i % 2) * 4, brass, [x - side * 1.05, 6.4, z - 2], "z");
      tube(factory, 0.13, 11, dark, [x - side * 0.4, 9.5, z + 3], "z");
    }
    addBox(factory, beam, steel, [0, 12 + (i % 3) * 0.4, z]);
    addBox(factory, boxGeometry(11, 0.16, 0.34), i % 3 ? brass : glow, [0, 11.6 + (i % 3) * 0.4, z]);
    for (const x of [-5.9, 5.9]) {
      addBox(factory, span, dark, [x, 4, z + 2]);
      addBox(factory, boxGeometry(0.56, 0.48, 1), i % 2 ? brass : steel, [x, 9.7, z + 2]);
    }
  }
  // Furnace mouths, cooling stacks, and large toothed wheels give the course depth.
  for (let i = 0; i < 4; i++) {
    const z = 12 + i * 58;
    for (const side of [-1, 1]) {
      const x = side * (11.2 + (i % 2) * 1.8);
      addBox(factory, boxGeometry(5.5, 0.48, 8.5), dark, [x, -1.8, z]);
      addBox(factory, boxGeometry(3.6, 0.22, 5.2), mat(PALETTE.ember, { emissive: PALETTE.ember, emissiveIntensity: 1.25 }), [x, -1.5, z]);
      for (let n = 0; n < 3; n++) {
        const h = 6 + n * 1.7 + ((i + n) % 2);
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.6 + n * 0.12, 0.9 + n * 0.12, h, 12), n % 2 ? steel : slate);
        stack.position.set(x + side * (1.4 + n * 1.5), h / 2 - 0.1, z + (n - 1) * 1.9);
        stack.castShadow = true;
        factory.add(stack);
        addBox(factory, boxGeometry(1.3, 0.24, 1.3), brass, [stack.position.x, h - 0.05, stack.position.z]);
      }
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(2.8 + (i % 2) * 0.7, 0.22, 9, 32), i % 2 ? brass : steel);
      wheel.position.set(x - side * 3.8, 3.4 + (i % 2) * 1.2, z + 5);
      wheel.rotation.y = Math.PI / 2;
      wheel.castShadow = true;
      factory.add(wheel);
      for (let spoke = 0; spoke < 6; spoke++) {
        const angle = (spoke / 6) * Math.PI * 2;
        const p = [wheel.position.x, wheel.position.y + Math.sin(angle) * 2.45, wheel.position.z + Math.cos(angle) * 2.45];
        const r = new THREE.Mesh(boxGeometry(0.18, 0.2, 4.7), i % 2 ? steel : brass);
        r.position.set(...p);
        r.rotation.x = angle;
        r.rotation.y = Math.PI / 2;
        factory.add(r);
      }
    }
  }
  instanceRepeatedMeshes(factory);
  return factory;
}

function buildCourse(scene, shared) {
  const root = new THREE.Group();
  scene.add(root);
  const { steel, slate, edge, brass, dark, glow, texture, railDark, railActive, hazard, hidden } = shared;
  const road = mat(PALETTE.slate, { map: texture, roughness: 0.9, metalness: 0.12 });
  const floorMain = addBox(root, boxGeometry(7.5, 0.48, STAGE_DISTANCE + 65), road, [0, -0.05, 126]);
  floorMain.receiveShadow = true;
  addBox(root, boxGeometry(8.3, 0.12, STAGE_DISTANCE + 70), dark, [0, -0.37, 126]);
  for (let z = -24; z < STAGE_DISTANCE + 42; z += 8.5) {
    addBox(root, boxGeometry(8.35, 0.18, 0.4), (z / 5.5) % 2 ? steel : dark, [0, -0.29, z]);
    for (const x of [-3.7, 3.7]) {
      addBox(root, boxGeometry(0.16, 0.28, 0.5), brass, [x, 0.18, z]);
    }
  }
  // Two separated side rails are wide and safe on the outside, narrow and quick on the inside.
  for (const route of ["outer", "inner"]) {
    const x = -LANES[route];
    const width = route === "outer" ? 3.15 : 2.3;
    const routeMat = route === "outer" ? railActive : railDark;
    addBox(root, boxGeometry(width, 0.34, STAGE_DISTANCE - 15), routeMat, [x, 0.27, 148]);
    addBox(root, boxGeometry(width + 0.16, 0.16, STAGE_DISTANCE - 14), dark, [x, 0.06, 148]);
    for (let z = 53; z < STAGE_DISTANCE + 42; z += 4.5) {
      addBox(root, boxGeometry(width + 0.24, 0.16, 0.42), z % 9 ? steel : brass, [x, 0.48, z]);
    }
    for (const dx of [-width / 2 + 0.12, width / 2 - 0.12]) {
      addBox(root, boxGeometry(0.13, 0.28, STAGE_DISTANCE - 12), route === "outer" ? brass : steel, [x + dx, 0.52, 148]);
    }
  }
  // The approach fans from the start line to the two real physical branches.
  for (const x of [-2.1, 2.1]) {
    const ramp = addBox(root, boxGeometry(2.25, 0.34, 36), railActive, [x / 2, 0.25, 27]);
    ramp.rotation.y = x < 0 ? -0.17 : 0.17;
  }

  const turntable = new THREE.Group();
  turntable.position.set(0, 0.24, 45);
  root.add(turntable);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.3, 0.45, 56), steel);
  disc.position.y = -0.08;
  disc.castShadow = true;
  disc.receiveShadow = true;
  turntable.add(disc);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(4.65, 4.65, 0.13, 56), road);
  top.position.y = 0.18;
  top.receiveShadow = true;
  turntable.add(top);
  gearRing(turntable, 4.2, 0.1, brass, [0, 0.3, 0]);
  gearRing(turntable, 3.3, 0.055, glow, [0, 0.3, 0]);
  const rotor = new THREE.Group();
  turntable.add(rotor);
  addBox(rotor, boxGeometry(2.3, 0.2, 8.2), railActive, [0, 0.34, 0]);
  addBox(rotor, boxGeometry(0.2, 0.15, 8.1), brass, [-0.86, 0.5, 0]);
  addBox(rotor, boxGeometry(0.2, 0.15, 8.1), brass, [0.86, 0.5, 0]);
  for (let i = -3; i <= 3; i++) addBox(rotor, boxGeometry(2.05, 0.12, 0.12), dark, [0, 0.48, i * 1.02]);
  addBox(turntable, boxGeometry(0.55, 0.55, 0.6), brass, [0, 0.62, 0]);
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), i % 3 ? glow : brass);
    lamp.position.set(Math.cos(angle) * 4.85, 0.25, Math.sin(angle) * 4.85);
    turntable.add(lamp);
  }

  const eventGroups = [];
  const moldGroups = [];
  const platformMats = [mat(PALETTE.copper, { emissive: PALETTE.copper, emissiveIntensity: 0.3 }), mat(PALETTE.cream, { emissive: 0x5b6865, emissiveIntensity: 0.35 }), mat(PALETTE.brass, { emissive: PALETTE.brass, emissiveIntensity: 0.35 })];
  for (let stage = 0; stage < 3; stage++) {
    const layout = layoutFor(stage);
    for (const route of ["outer", "inner"]) {
      const x = LANES[route];
      const mold = new THREE.Group();
      mold.position.set(-x, 1.35, layout.moldAt);
      root.add(mold);
      const geometry = stage === 0 ? new THREE.OctahedronGeometry(0.73, 0) : stage === 1 ? new THREE.TorusGeometry(0.56, 0.2, 9, 20) : new THREE.TetrahedronGeometry(0.83, 0);
      const core = new THREE.Mesh(geometry, platformMats[stage]);
      if (stage === 1) core.rotation.x = Math.PI / 2;
      core.castShadow = true;
      mold.add(core);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.035, 6, 32), glow);
      halo.rotation.x = Math.PI / 2;
      mold.add(halo);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1.2, 7), brass);
      beam.position.y = -0.8;
      mold.add(beam);
      moldGroups.push({ stage, route, group: mold });

      for (const event of layout[route]) {
        const group = new THREE.Group();
        group.position.set(-event.lane, 0.54, event.at);
        root.add(group);
        if (event.type === "gap") {
          const pit = new THREE.Mesh(boxGeometry(route === "outer" ? 3.0 : 2.1, 0.18, 7.8), dark);
          pit.position.y = -0.3;
          group.add(pit);
          for (let i = -2; i <= 2; i++) {
            addBox(group, boxGeometry(route === "outer" ? 2.7 : 1.9, 0.12, 0.18), i % 2 ? brass : hazard, [0, -0.18, i * 1.42]);
          }
          for (const dx of [route === "outer" ? -1.45 : -0.98, route === "outer" ? 1.45 : 0.98]) {
            addBox(group, boxGeometry(0.15, 0.3, 7.8), railActive, [dx, 0.05, 0]);
          }
          const arch = new THREE.Mesh(new THREE.TorusGeometry(route === "outer" ? 1.65 : 1.25, 0.08, 7, 20, Math.PI), brass);
          arch.position.set(0, 0.3, 0);
          group.add(arch);
        } else {
          const pad = new THREE.Mesh(boxGeometry(route === "outer" ? 3.0 : 2.1, 0.16, 6.7), event.type === "arm" ? hidden : hazard);
          pad.position.y = -0.04;
          group.add(pad);
          for (let i = -3; i <= 3; i++) {
            const stripe = addBox(group, boxGeometry(0.5, 0.035, 0.45), i % 2 ? dark : brass, [i * 0.42, 0.08, 0]);
            stripe.rotation.y = 0.48;
          }
          const press = new THREE.Group();
          group.add(press);
          addBox(press, boxGeometry(0.4, 3.3, 0.45), steel, [-1.0, 1.65, 0]);
          addBox(press, boxGeometry(0.4, 3.3, 0.45), steel, [1.0, 1.65, 0]);
          addBox(press, boxGeometry(2.65, 0.55, 1.0), event.type === "arm" ? brass : hazard, [0, 2.95, 0]);
          addBox(press, boxGeometry(2.0, 0.22, 0.65), dark, [0, 2.55, 0]);
          for (let i = -2; i <= 2; i++) {
            const tooth = addBox(press, boxGeometry(0.16, 0.24, 0.8), brass, [i * 0.4, 2.38, 0]);
            tooth.rotation.z = 0.12;
          }
          group.userData.press = press;
        }
        const light = new THREE.PointLight(event.type === "gap" ? PALETTE.ember : PALETTE.ember, 0, 8, 2);
        light.position.set(0, 2.2, 0);
        group.add(light);
        group.userData.light = light;
        group.userData.event = event;
        eventGroups.push({ stage, route, event, group });
      }
    }
  }
  const productGroup = new THREE.Group();
  root.add(productGroup);
  for (let i = 0; i < 7; i++) {
    const z = 66 + i * 26;
    const side = i % 2 ? 1 : -1;
    const x = side * (5.25 + (i % 3) * 0.35);
    addBox(productGroup, boxGeometry(2.7, 0.18, 3.2), steel, [x, 0.2, z]);
    addBox(productGroup, boxGeometry(2.2, 0.28, 2.6), i % 2 ? brass : railActive, [x, 0.43, z]);
    for (const dx of [-0.72, 0.72]) addBox(productGroup, boxGeometry(0.14, 0.24, 2.45), dark, [x + dx, 0.65, z]);
  }
  instanceRepeatedMeshes(root);
  return { root, turntable, rotor, eventGroups, moldGroups, productGroup };
}

function buildVehicle(scene, shared) {
  const { steel, slate, brass, dark, glow, cream, tire } = shared;
  const car = new THREE.Group();
  scene.add(car);
  const chassis = new THREE.Group();
  car.add(chassis);
  addBox(chassis, boxGeometry(1.38, 0.62, 2.45), brass, [0, 0.84, 0]);
  addBox(chassis, boxGeometry(1.1, 0.48, 1.55), steel, [0, 1.25, -0.04]);
  addBox(chassis, boxGeometry(0.94, 0.42, 0.92), mat(PALETTE.teal, { emissive: PALETTE.teal, emissiveIntensity: 0.44 }), [0, 1.34, 0.36]);
  addBox(chassis, boxGeometry(1.24, 0.14, 0.2), cream, [0, 1.55, 0.41]);
  addBox(chassis, boxGeometry(1.35, 0.2, 0.48), dark, [0, 0.56, 0.74]);
  addBox(chassis, boxGeometry(1.32, 0.16, 0.36), brass, [0, 0.62, -0.98]);
  for (const side of [-1, 1]) {
    addBox(chassis, boxGeometry(0.18, 0.35, 1.35), cream, [side * 0.63, 0.85, -0.05]);
    for (const z of [-0.74, 0.72]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.27, 14), tire);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 0.77, 0.62, z);
      wheel.castShadow = true;
      car.add(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.29, 10), brass);
      hub.rotation.z = Math.PI / 2;
      hub.position.copy(wheel.position);
      car.add(hub);
    }
    addBox(chassis, boxGeometry(0.18, 0.32, 0.35), glow, [side * 0.52, 0.9, 0.97]);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.6, 9), steel);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(side * 0.46, 0.9, -1.26);
    car.add(exhaust);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.66, 8), mat(PALETTE.ember, { emissive: PALETTE.ember, emissiveIntensity: 1.7, transparent: true, opacity: 0.85 }));
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(side * 0.46, 0.9, -1.73);
    car.add(flame);
  }
  // A small visible pilot makes the vehicle role legible in screenshots.
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.37, 4, 8), mat(PALETTE.cream, { roughness: 0.87 }));
  torso.position.set(0, 1.6, -0.17);
  torso.castShadow = true;
  car.add(torso);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), brass);
  helmet.position.set(0, 1.99, 0.12);
  helmet.castShadow = true;
  car.add(helmet);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), mat(PALETTE.teal, { emissive: PALETTE.teal, emissiveIntensity: 0.75 }));
  visor.scale.set(1, 0.52, 0.55);
  visor.position.set(0, 2.02, 0.32);
  car.add(visor);
  const lamp = new THREE.PointLight(PALETTE.teal, 2.4, 12, 2);
  lamp.position.set(0, 1.35, 1.1);
  car.add(lamp);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.35, 24), mat(0x0d1515, { transparent: true, opacity: 0.48, side: THREE.DoubleSide }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.03, 0);
  car.add(shadow);
  return { car, wheels: car.children.filter((obj) => obj.geometry?.type === "CylinderGeometry"), chassis, shadow };
}

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  const gl = renderer.getContext();
  const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
  const rendererName = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : "";
  const compact = /swiftshader|llvmpipe|software/i.test(rendererName)
    || (navigator.hardwareConcurrency || 8) <= 4
    || matchMedia("(max-width: 760px)").matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 0.9 : 1));
  renderer.shadowMap.enabled = !compact;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene();
  scene.background = makeSky();
  scene.fog = new THREE.FogExp2(0x293636, 0.0088);
  const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 260);
  camera.position.set(0, 8.8, -17.5);
  camera.lookAt(0, 1.3, 15);
  const hemi = new THREE.HemisphereLight(0xd5e3d8, 0x202a2c, 1.75);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd3a0, 3.4);
  sun.position.set(-18, 26, 20);
  sun.castShadow = renderer.shadowMap.enabled;
  sun.shadow.mapSize.set(768, 768);
  sun.shadow.camera.left = -22;
  sun.shadow.camera.right = 22;
  sun.shadow.camera.top = 27;
  sun.shadow.camera.bottom = -9;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 84;
  sun.shadow.bias = -0.00035;
  scene.add(sun);
  const orange = new THREE.PointLight(PALETTE.ember, 35, 35, 2);
  orange.position.set(-8, 3.5, 23);
  scene.add(orange);
  const teal = new THREE.PointLight(PALETTE.teal, 18, 28, 2);
  teal.position.set(8, 7, 51);
  scene.add(teal);

  const texture = plateTexture();
  const shared = {
    steel: mat(PALETTE.steel, { metalness: 0.7, roughness: 0.38 }),
    slate: mat(PALETTE.slate, { metalness: 0.48, roughness: 0.52, map: texture }),
    edge: mat(PALETTE.edge, { metalness: 0.64, roughness: 0.42 }),
    brass: mat(PALETTE.brass, { metalness: 0.72, roughness: 0.32 }),
    dark: mat(PALETTE.ink, { metalness: 0.5, roughness: 0.55 }),
    glow: mat(PALETTE.teal, { emissive: PALETTE.teal, emissiveIntensity: 1.4, metalness: 0.16, roughness: 0.28 }),
    cream: mat(PALETTE.cream, { metalness: 0.22, roughness: 0.66 }),
    tire: mat(0x171d1d, { metalness: 0.04, roughness: 0.9 }),
    railDark: mat(0x4e5b55, { metalness: 0.56, roughness: 0.55, map: texture }),
    railActive: mat(0x83877a, { metalness: 0.58, roughness: 0.42, map: texture }),
    hazard: mat(PALETTE.ember, { emissive: PALETTE.ember, emissiveIntensity: 0.55, metalness: 0.22, roughness: 0.6 }),
    hidden: mat(0x6c6560, { emissive: PALETTE.brass, emissiveIntensity: 0.06, transparent: true, opacity: 0.56, metalness: 0.22, roughness: 0.82 }),
    texture,
  };
  const factory = buildFactory(scene, shared);
  const factoryFar = factory.clone(true);
  scene.add(factoryFar);
  factoryFar.position.z = STAGE_DISTANCE;
  const course = buildCourse(scene, shared);
  const vehicle = buildVehicle(scene, shared);
  const sparks = new THREE.Group();
  scene.add(sparks);
  for (let i = 0; i < 28; i++) {
    const particle = new THREE.Mesh(new THREE.OctahedronGeometry(0.045 + (i % 4) * 0.013, 0), i % 4 ? shared.brass : shared.glow);
    particle.position.set(Math.sin(i * 3.2) * (8 + (i % 5)), 0.4 + (i % 11) * 0.46, 2 + i * 2.8);
    sparks.add(particle);
  }

  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    const lowPower = compact || width <= 760;
    const pixel = Math.min(window.devicePixelRatio || 1, lowPower ? 0.9 : 1);
    renderer.shadowMap.enabled = !lowPower;
    sun.castShadow = !lowPower;
    renderer.setPixelRatio(pixel);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  function draw(state, time = 0) {
    factory.position.z = -state.stageDistance;
    factoryFar.position.z = STAGE_DISTANCE - state.stageDistance;
    course.root.position.z = -state.stageDistance;
    course.turntable.rotation.y += (state.rotation * Math.PI / 2 - course.turntable.rotation.y) * 0.13;
    course.root.visible = state.phase !== "won" || state.stage === 2;
    const activeRoute = state.route || (state.rotation ? "inner" : "outer");
    for (const item of course.eventGroups) {
      if (item.stage !== state.stage || item.route !== activeRoute) {
        item.group.visible = false;
        continue;
      }
      item.group.visible = true;
      item.group.position.y = 0.54 + (item.event.hidden && state.revealTime > 0 ? Math.sin(time * 3 + item.event.at) * 0.08 : 0);
      const showHidden = !item.event.hidden || state.revealTime > 0;
      if (item.event.hidden) {
        const material = showHidden ? shared.hazard : shared.hidden;
        item.group.traverse((node) => {
          if (node.isMesh && node.material !== material) node.material = material;
        });
      }
      const warning = state.warning?.id === item.event.id;
      item.group.userData.light.intensity = warning ? 5 : item.event.resolved ? 0 : 0.12;
      if (item.group.userData.press) item.group.userData.press.position.y = warning ? 0.85 + Math.sin(time * 16) * 0.12 : 0;
    }
    for (const item of course.moldGroups) {
      const isActive = item.stage === state.stage && (state.route ? item.route === state.route : true);
      const mold = ["copper", "ceramic", "titanium"][item.stage];
      item.group.visible = isActive && !state.molds.includes(mold) && Math.abs(item.group.position.z - state.stageDistance) < 150;
      item.group.position.y = 1.36 + Math.sin(time * 2.2 + item.stage) * 0.13;
      item.group.rotation.y = time * 0.82 + item.stage * 0.8;
      item.group.scale.setScalar(state.revealTime > 0 ? 1.12 : 1);
    }
    course.productGroup.visible = state.produced.length > 0;
    course.productGroup.position.z = -state.stageDistance;
    course.productGroup.scale.x = 1 + (state.produced.includes("copper") ? 0.12 : 0);

    const air = state.jumpTime > 0 ? Math.sin(Math.PI * (1 - state.jumpTime / 0.88)) : 0;
    vehicle.car.position.set(-state.x, Math.max(0, air) * 2.4, 0);
    vehicle.car.rotation.set(0, Math.sin(time * 0.9) * 0.025, state.xVelocity * 0.035);
    vehicle.chassis.rotation.x = state.speed > 15 ? -0.025 : 0.015;
    vehicle.shadow.material.opacity = 0.48 - Math.max(0, air) * 0.23;
    vehicle.shadow.scale.setScalar(1 - Math.max(0, air) * 0.2);
    vehicle.wheels.forEach((wheel) => { wheel.rotation.x += state.speed * 0.015; });

    for (const particle of sparks.children) {
      const worldZ = ((particle.position.z - state.stageDistance) % 36 + 36) % 36;
      particle.position.z = state.stageDistance + worldZ;
      particle.material = state.revealTime > 0 ? shared.glow : (particle.id % 4 ? shared.brass : shared.glow);
      particle.visible = worldZ < 28;
    }
    const beat = 0.9 + Math.sin(time * 4.4) * 0.12;
    orange.intensity = 32 * beat;
    renderer.render(scene, camera);
  }

  return {
    draw,
    dispose() {
      observer.disconnect();
      renderer.dispose();
      texture.dispose();
    },
  };
}
