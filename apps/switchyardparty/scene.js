import * as T from "../vendor/three.module.min.js";
import { TEAM_META, TEAM_IDS, connectedBelts } from "./game.js";

const WORLD = 1.38;
const at = (x, z, y = 0) => new T.Vector3((x - 2) * WORLD, y, (z - 2) * WORLD);
const mat = (color, roughness = .78, metalness = .12, extra = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });

function makeWearTexture(base = "#4c5146", accent = "#b18d60", seed = 11) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  let n = seed | 0;
  const rand = () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
  for (let i = 0; i < 950; i++) {
    const alpha = .04 + rand() * .16;
    ctx.fillStyle = rand() > .52 ? `rgba(230,220,188,${alpha})` : `rgba(4,9,7,${alpha * 1.5})`;
    const width = 1 + rand() * 25;
    const height = .6 + rand() * 2.1;
    ctx.fillRect(rand() * 256, rand() * 256, width, height);
  }
  ctx.strokeStyle = accent;
  ctx.globalAlpha = .5;
  ctx.lineWidth = 3;
  for (let y = 17; y < 256; y += 52) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(1, 1);
  return texture;
}

function cube(group, width, height, depth, material, position, options = {}) {
  const mesh = new T.Mesh(new T.BoxGeometry(width, height, depth), material);
  mesh.position.copy(position);
  mesh.castShadow = options.castShadow !== false;
  mesh.receiveShadow = options.receiveShadow !== false;
  if (options.rotation) mesh.rotation.set(...options.rotation);
  group.add(mesh);
  return mesh;
}

function buildForklift(teamId) {
  const group = new T.Group();
  const accent = mat(TEAM_META[teamId].color, .34, .35);
  const dark = mat("#18201b", .7, .2);
  const glass = new T.MeshStandardMaterial({ color: teamId === "copper" ? "#d7a26b" : "#79d5c7", roughness: .22, metalness: .12, transparent: true, opacity: .62 });
  cube(group, .83, .22, .7, accent, new T.Vector3(0, .23, 0));
  cube(group, .48, .34, .45, mat("#d3c6a3", .52, .23), new T.Vector3(-.1, .45, -.03));
  cube(group, .36, .28, .36, glass, new T.Vector3(-.11, .51, -.03));
  cube(group, .6, .1, .48, dark, new T.Vector3(.32, .19, .05));
  cube(group, .1, .42, .1, accent, new T.Vector3(.68, .36, -.24));
  cube(group, .1, .42, .1, accent, new T.Vector3(.68, .36, .24));
  cube(group, .38, .08, .08, mat("#e4c77e", .42, .24), new T.Vector3(.73, .19, 0));
  const wheelGeo = new T.CylinderGeometry(.16, .16, .14, 12);
  for (const x of [-.25, .28]) for (const z of [-.37, .37]) {
    const wheel = new T.Mesh(wheelGeo, dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, .14, z);
    wheel.castShadow = true;
    group.add(wheel);
  }
  const beacon = new T.Mesh(new T.CylinderGeometry(.04, .06, .09, 10), mat("#f3b762", .3, .1, { emissive: "#e58b3c", emissiveIntensity: .8 }));
  beacon.position.set(-.11, .72, -.03);
  group.add(beacon);
  group.userData.beacon = beacon;
  return group;
}

function buildCargo() {
  const group = new T.Group();
  const shell = mat("#c39b5d", .72, .18, { map: makeWearTexture("#765c3a", "#dbb56f", 49) });
  const dark = mat("#433a2a", .56, .45);
  cube(group, .48, .42, .48, shell, new T.Vector3(0, .28, 0));
  cube(group, .51, .06, .52, dark, new T.Vector3(0, .07, 0));
  cube(group, .53, .06, .53, dark, new T.Vector3(0, .48, 0));
  cube(group, .07, .45, .54, mat("#deb875", .52, .32), new T.Vector3(0, .28, 0));
  const top = cube(group, .14, .04, .14, mat("#ffe3a5", .28, .2, { emissive: "#d59548", emissiveIntensity: .3 }), new T.Vector3(0, .52, 0));
  top.castShadow = false;
  return group;
}

function buildObstacle() {
  const group = new T.Group();
  const orange = mat("#b8643e", .85, .05, { map: makeWearTexture("#754832", "#d5814c", 91) });
  const dark = mat("#292822", .75, .12);
  cube(group, .68, .54, .66, orange, new T.Vector3(0, .32, 0));
  cube(group, .71, .08, .7, dark, new T.Vector3(0, .08, 0));
  for (const z of [-.2, .2]) cube(group, .72, .08, .07, mat("#e3b46e", .64, .18), new T.Vector3(0, .33, z));
  return group;
}

function buildBelt(teamId, active = false) {
  const group = new T.Group();
  const glow = teamId === "copper" ? 0xf58b4b : 0x52c6b4;
  const rail = mat(teamId === "copper" ? "#a65c36" : "#367f76", .4, .52, { emissive: glow, emissiveIntensity: active ? .2 : .08 });
  const tread = mat("#111714", .8, .38);
  cube(group, 1.12, .11, 1.12, tread, new T.Vector3(0, .105, 0), { castShadow: false });
  cube(group, 1.13, .08, .08, rail, new T.Vector3(0, .19, -.48), { castShadow: false });
  cube(group, 1.13, .08, .08, rail, new T.Vector3(0, .19, .48), { castShadow: false });
  for (let x = -.42; x <= .43; x += .21) {
    const roller = new T.Mesh(new T.CylinderGeometry(.045, .045, .85, 9), mat("#60655b", .4, .56));
    roller.rotation.x = Math.PI / 2;
    roller.position.set(x, .18, 0);
    group.add(roller);
  }
  return group;
}

export function createYard(canvas, onCell) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

  const scene = new T.Scene();
  scene.background = new T.Color("#141b17");
  scene.fog = new T.Fog("#141b17", 10, 24);
  const camera = new T.PerspectiveCamera(39, 1, .1, 80);
  camera.position.set(5.6, 7.2, 8.9);
  camera.lookAt(0, .1, 0);
  scene.add(new T.HemisphereLight("#d8e4cc", "#2a2820", 2.75));
  const key = new T.DirectionalLight("#ffd4a0", 4.15);
  key.position.set(-4, 8, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -6; key.shadow.camera.right = 6; key.shadow.camera.top = 6; key.shadow.camera.bottom = -6;
  key.shadow.bias = -.0004;
  scene.add(key);
  const tealLight = new T.PointLight("#55c5b1", 64, 8.5, 2);
  tealLight.position.set(3.8, 3.2, -2.3); scene.add(tealLight);
  const amberLight = new T.PointLight("#e28c4f", 69, 8.5, 2);
  amberLight.position.set(-3.8, 3.1, 2.3); scene.add(amberLight);

  const floorMat = mat("#30372f", .94, .05, { map: makeWearTexture("#30372f", "#85816c", 8) });
  const deckMat = mat("#555b4d", .76, .22);
  cube(scene, 15, .22, 13, floorMat, new T.Vector3(0, -.72, 0), { castShadow: false });
  cube(scene, 8.4, .28, 8.4, deckMat, new T.Vector3(0, -.23, 0));
  for (let i = -4; i <= 4; i++) {
    cube(scene, .13, .18, .13, mat(i % 2 ? "#d08c53" : "#29312a", .6, .28), new T.Vector3(i * .89, -.04, -4.15), { castShadow: false });
    cube(scene, .13, .18, .13, mat(i % 2 ? "#d08c53" : "#29312a", .6, .28), new T.Vector3(i * .89, -.04, 4.15), { castShadow: false });
  }
  // Distant gantry rails frame the playfield without obscuring the board.
  const steel = mat("#65695c", .58, .55);
  for (const x of [-4.05, 4.05]) {
    cube(scene, .14, 2.1, .14, steel, new T.Vector3(x, .82, -3.9));
    cube(scene, .14, 2.1, .14, steel, new T.Vector3(x, .82, 3.9));
  }
  cube(scene, 8.2, .15, .15, steel, new T.Vector3(0, 1.83, -3.9));
  cube(scene, 8.2, .15, .15, steel, new T.Vector3(0, 1.83, 3.9));

  const base = new T.Group(); scene.add(base);
  const dynamic = new T.Group(); scene.add(dynamic);
  const materials = {
    cell: mat("#697063", .79, .18, { map: makeWearTexture("#60675a", "#a99a72", 22) }),
    cellAlt: mat("#535d52", .82, .18, { map: makeWearTexture("#51594f", "#818b74", 35) }),
    border: mat("#242c26", .46, .52),
    port: mat("#d0b87e", .42, .4, { emissive: "#c18f46", emissiveIntensity: .12 }),
    portMuted: mat("#394138", .66, .28),
    amber: mat("#f58b4b", .35, .24, { emissive: "#cb6035", emissiveIntensity: .25 }),
    teal: mat("#52c6b4", .35, .24, { emissive: "#2d8a79", emissiveIntensity: .25 }),
  };
  const pickables = [];
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
    const p = at(x, y, -.08);
    cube(base, 1.29, .18, 1.29, materials.border, p);
    const tile = cube(base, 1.18, .105, 1.18, (x + y) % 2 ? materials.cellAlt : materials.cell, at(x, y, .035), { castShadow: false });
    tile.userData.cell = { x, y };
    tile.userData.isPickSurface = true;
    pickables.push(tile);
    const seam = cube(base, 1.13, .015, .015, mat("#222a24", .7, .15), at(x, y - .48, .094), { castShadow: false });
    seam.scale.set(1, 1, 1);
  }
  const centerRune = new T.Group();
  const runeMetal = mat("#b99867", .43, .48, { emissive: "#ad6738", emissiveIntensity: .3 });
  const runeRing = new T.Mesh(new T.TorusGeometry(.54, .022, 8, 48), runeMetal);
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.y = .1;
  centerRune.add(runeRing);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const glyph = new T.Mesh(new T.OctahedronGeometry(i % 2 ? .055 : .075, 0), runeMetal);
    glyph.position.set(Math.cos(angle) * .55, .105, Math.sin(angle) * .55);
    glyph.rotation.y = angle;
    centerRune.add(glyph);
  }
  centerRune.position.copy(at(2, 2, 0));
  base.add(centerRune);
  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  let dragOrigin = null;
  const cellAt = (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    return hit?.object.userData.cell ?? null;
  };
  const handleDown = (event) => { dragOrigin = cellAt(event); };
  const handlePointer = (event) => {
    const target = cellAt(event);
    if (target) onCell?.(target, { dragged: Boolean(dragOrigin && !sameCell(dragOrigin, target)), from: dragOrigin });
    dragOrigin = null;
  };
  const handleCancel = () => { dragOrigin = null; };
  canvas.addEventListener("pointerdown", handleDown);
  canvas.addEventListener("pointerup", handlePointer);
  canvas.addEventListener("pointercancel", handleCancel);

  let state = null;
  let orderVisible = false;
  let lastWidth = 0, lastHeight = 0, disposed = false;
  const carGroups = { copper: buildForklift("copper"), teal: buildForklift("teal") };

  function clearDynamic() {
    while (dynamic.children.length) {
      const child = dynamic.children.pop();
      dynamic.remove(child);
      child.traverse((object) => {
        if (object.geometry && !object.geometry.userData.shared) object.geometry.dispose();
        if (object.material) {
          for (const item of Array.isArray(object.material) ? object.material : [object.material]) {
            if (item.map && item.map.image?.tagName === "CANVAS") item.map.dispose();
            if (![...Object.values(materials)].includes(item)) item.dispose();
          }
        }
      });
    }
  }

  function draw(next, reveal = false) {
    state = next;
    orderVisible = reveal;
    clearDynamic();
    const currentMeta = TEAM_META[state.current];
    for (const id of TEAM_IDS) {
      const side = TEAM_META[id].side;
      for (const y of [1, 3]) {
        const selected = reveal && id === state.current && state.teams[id].orderY === y;
        const port = new T.Group();
        const marker = new T.Mesh(new T.TorusGeometry(.32, .045, 8, 32), selected ? materials.port : materials.portMuted);
        marker.rotation.x = -Math.PI / 2;
        marker.position.y = .12;
        port.add(marker);
        const tick = cube(port, .42, .025, .075, selected ? materials.port : materials.portMuted, new T.Vector3(0, .12, 0), { castShadow: false });
        tick.rotation.y = Math.PI / 4;
        port.position.copy(at(side, y, 0));
        dynamic.add(port);
      }
    }
    const ownConnected = { copper: connectedBelts(state, "copper"), teal: connectedBelts(state, "teal") };
    for (const id of TEAM_IDS) {
      for (const belt of state.belts[id]) {
        const group = buildBelt(id, ownConnected[id].has(`${belt.x},${belt.y}`));
        group.position.copy(at(belt.x, belt.y, 0));
        dynamic.add(group);
      }
    }
    for (const obstacle of state.obstacles) {
      const group = buildObstacle();
      group.position.copy(at(obstacle.x, obstacle.y, .09));
      group.rotation.y = ((obstacle.x * 17 + obstacle.y * 9 + state.wave * 23) % 4) * Math.PI / 2;
      dynamic.add(group);
    }
    for (const freight of state.freight) {
      if (freight.status !== "ground") continue;
      const cargo = buildCargo();
      cargo.position.copy(at(freight.x, freight.y, .08));
      cargo.rotation.y = freight.id.endsWith("north") ? .15 : -.2;
      dynamic.add(cargo);
    }
    for (const id of TEAM_IDS) {
      const car = carGroups[id].clone(true);
      car.position.copy(at(state.teams[id].x, state.teams[id].y, .08));
      car.rotation.y = id === "copper" ? 0 : Math.PI;
      dynamic.add(car);
      if (state.teams[id].cargoId) {
        const cargo = buildCargo();
        cargo.scale.setScalar(.58);
        cargo.position.set(car.position.x, .68, car.position.z);
        dynamic.add(cargo);
      }
      const homeMarker = new T.Mesh(new T.CircleGeometry(.4, 32), id === "copper" ? materials.amber : materials.teal);
      homeMarker.rotation.x = -Math.PI / 2;
      homeMarker.position.copy(at(TEAM_META[id].side, 2, .097));
      homeMarker.material = homeMarker.material.clone();
      homeMarker.material.transparent = true;
      homeMarker.material.opacity = .24;
      homeMarker.castShadow = false;
      dynamic.add(homeMarker);
    }
    // A narrow process pipe and steam stack make the yard read as a working plant.
    for (const x of [-3.6, 3.6]) {
      const stack = new T.Mesh(new T.CylinderGeometry(.13, .18, 1.35, 12), mat(x < 0 ? "#695744" : "#4b6b61", .55, .48));
      stack.position.set(x, .57, 0);
      stack.castShadow = true;
      dynamic.add(stack);
      const band = new T.Mesh(new T.CylinderGeometry(.19, .19, .08, 12), mat("#d18b50", .5, .25));
      band.position.set(x, .95, 0); dynamic.add(band);
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    if (Math.abs(rect.width - lastWidth) < 1 && Math.abs(rect.height - lastHeight) < 1) return;
    lastWidth = rect.width; lastHeight = rect.height;
    renderer.setSize(rect.width, rect.height, false);
    camera.aspect = rect.width / rect.height;
    camera.fov = rect.width < 520 ? 47 : 39;
    camera.updateProjectionMatrix();
  }
  let frame = 0;
  let lastRender = 0;
  const animate = (time) => {
    if (disposed) return;
    frame = requestAnimationFrame(animate);
    if (time - lastRender < 33) return;
    lastRender = time;
    resize();
    renderer.render(scene, camera);
  };
  frame = requestAnimationFrame(animate);

  return {
    update: draw,
    destroy() {
      disposed = true;
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointerdown", handleDown);
      canvas.removeEventListener("pointerup", handlePointer);
      canvas.removeEventListener("pointercancel", handleCancel);
      renderer.dispose();
    },
  };
}

function sameCell(a, b) { return a.x === b.x && a.y === b.y; }
