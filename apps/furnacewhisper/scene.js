import * as T from "../vendor/three.module.min.js";

const TAU = Math.PI * 2;
const palette = [0xe7ab68, 0x83d8cf, 0xa9b4d0, 0xd78062];
const materials = {};

function material(color, roughness = 0.56, metalness = 0.48, more = {}) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, ...more });
}

function addMesh(parent, geometry, mat, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function box(parent, x, y, z, sx, sy, sz, mat, bevel = 0) {
  const mesh = addMesh(parent, new T.BoxGeometry(sx, sy, sz), mat, x, y, z);
  if (bevel) mesh.geometry.computeBoundingBox();
  return mesh;
}

function cylinder(parent, x, y, z, radiusTop, radiusBottom, height, mat, sides = 18) {
  return addMesh(parent, new T.CylinderGeometry(radiusTop, radiusBottom, height, sides), mat, x, y, z);
}

function torus(parent, radius, tube, mat, x = 0, y = 0, z = 0, rotate = true) {
  const mesh = addMesh(parent, new T.TorusGeometry(radius, tube, 9, 72), mat, x, y, z);
  if (rotate) mesh.rotation.x = Math.PI / 2;
  return mesh;
}

function makeDeckTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#313b39";
  ctx.fillRect(0, 0, 512, 512);
  const shade = ctx.createLinearGradient(0, 0, 512, 512);
  shade.addColorStop(0, "rgba(131,149,137,.28)");
  shade.addColorStop(.45, "rgba(14,21,20,.34)");
  shade.addColorStop(1, "rgba(155,110,63,.2)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = "rgba(179,190,172,.1)";
  ctx.lineWidth = 1;
  for (let y = 0; y < 512; y += 32) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
  }
  for (let x = 0; x < 512; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
  }
  let seed = 504810;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 520; i++) {
    const x = rand() * 512, y = rand() * 512;
    ctx.strokeStyle = rand() > .72 ? "rgba(222,164,96,.3)" : "rgba(190,204,195,.17)";
    ctx.lineWidth = rand() * 1.1 + .35;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - .4) * 18, y + rand() * 2.5); ctx.stroke();
  }
  ctx.save();
  ctx.translate(255, 255);
  ctx.rotate(-Math.PI / 4);
  for (let x = -650; x < 650; x += 46) {
    ctx.fillStyle = x % 92 ? "rgba(238,159,61,.12)" : "rgba(238,159,61,.31)";
    ctx.fillRect(x, -520, 12, 1040);
  }
  ctx.restore();
  for (const [x, y] of [[26, 26], [486, 26], [26, 486], [486, 486]]) {
    ctx.fillStyle = "#111918"; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.fill();
    ctx.fillStyle = "#a7a28e"; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, TAU); ctx.fill();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(1.5, 1.5);
  texture.anisotropy = 4;
  return texture;
}

function makePanelTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 512, 512);
  gradient.addColorStop(0, "#87948a");
  gradient.addColorStop(.5, "#68766d");
  gradient.addColorStop(1, "#8d8875");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = "rgba(210,226,211,.15)";
  for (let y = 6; y < 512; y += 13) ctx.fillRect(0, y, 512, 1);
  ctx.fillStyle = "rgba(14,24,21,.14)";
  for (let x = 10; x < 512; x += 53) ctx.fillRect(x, 0, 2, 512);
  ctx.save();
  ctx.beginPath(); ctx.rect(444, 0, 68, 512); ctx.clip();
  ctx.translate(476, 256); ctx.rotate(-Math.PI / 4);
  for (let x = -510; x < 510; x += 52) {
    ctx.fillStyle = x % 104 ? "rgba(45,36,23,.38)" : "rgba(230,176,85,.6)";
    ctx.fillRect(x, -450, 17, 900);
  }
  ctx.restore();
  let seed = 108337;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 720; i++) {
    const x = rand() * 512, y = rand() * 512;
    ctx.strokeStyle = rand() > .63 ? "rgba(250,225,177,.29)" : "rgba(12,22,18,.18)";
    ctx.lineWidth = rand() * 1.25 + .35;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - .35) * 27, y + rand() * 2.8); ctx.stroke();
  }
  for (const [x, y] of [[22, 22], [490, 22], [22, 490], [490, 490]]) {
    ctx.fillStyle = "#26332e"; ctx.beginPath(); ctx.arc(x, y, 12, 0, TAU); ctx.fill();
    ctx.fillStyle = "#c4b58f"; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(20,27,24,.75)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y); ctx.stroke();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 6;
  return texture;
}

function makeSegmentLabel(index, built, faulty) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const border = faulty ? "#ff956d" : built ? "#7ae8d3" : "#c4d0c6";
  ctx.fillStyle = "rgba(12,20,18,.88)";
  ctx.beginPath(); ctx.roundRect(10, 10, 236, 108, 16); ctx.fill();
  ctx.strokeStyle = border; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(10, 10, 236, 108, 16); ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "700 62px monospace";
  ctx.fillStyle = border;
  ctx.fillText(String(index + 1).padStart(2, "0"), 128, 66);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(.92, .46, 1);
  sprite.userData.labelTexture = texture;
  sprite.userData.edgeIndex = index;
  return sprite;
}

function buildFurnace(scene) {
  const root = new T.Group();
  scene.add(root);
  cylinder(root, 0, -.04, 0, 2.2, 2.35, .58, materials.iron, 48);
  cylinder(root, 0, .31, 0, 1.68, 1.92, .26, materials.darkIron, 32);
  cylinder(root, 0, .56, 0, 1.35, 1.5, .38, materials.steel, 32);
  cylinder(root, 0, .77, 0, 1.49, 1.49, .12, materials.brass, 32);
  cylinder(root, 0, .86, 0, 1.16, 1.23, .18, materials.darkIron, 32);
  torus(root, 1.12, .09, materials.copper, 0, .99, 0);
  const core = addMesh(root, new T.SphereGeometry(.79, 28, 20), materials.core, 0, .85, 0);
  core.scale.y = .63;
  const halo = torus(root, 1.48, .034, materials.cyan, 0, 1.13, 0);
  const halo2 = torus(root, 1.7, .023, materials.amber, 0, .25, 0);
  halo2.rotation.z = .14;
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU;
    const x = Math.cos(a), z = Math.sin(a);
    const fin = box(root, x * 1.52, .56, z * 1.52, .24, .76, .48, i % 3 ? materials.steel : materials.copper);
    fin.rotation.y = -a;
    cylinder(root, x * 1.51, .99, z * 1.51, .08, .08, .14, materials.gold, 10);
  }
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + Math.PI / 8;
    const pipe = new T.Group();
    pipe.position.set(Math.cos(a) * 1.93, .3, Math.sin(a) * 1.93);
    pipe.rotation.y = -a;
    cylinder(pipe, 0, 0, 0, .1, .1, .72, i % 2 ? materials.copper : materials.steel, 12).rotation.x = Math.PI / 2;
    root.add(pipe);
  }
  return { root, core, halo, halo2 };
}

function buildWorker(parent, id, index) {
  const root = new T.Group();
  const jacket = material(palette[index], .52, .28);
  const dark = materials.darkIron;
  const pad = cylinder(root, 0, .06, 0, .34, .4, .12, dark, 12);
  pad.castShadow = false;
  const beaconRing = torus(root, .34, .045, jacket, 0, .14, 0);
  beaconRing.castShadow = false;
  cylinder(root, 0, .22, 0, .21, .25, .43, jacket, 10);
  const helmet = addMesh(root, new T.SphereGeometry(.18, 12, 8), materials.helmet, 0, .53, 0);
  helmet.scale.set(1.08, .72, .94);
  const visor = box(root, 0, .54, .16, .25, .075, .08, materials.cyan);
  box(root, -.19, .24, 0, .11, .27, .13, dark);
  box(root, .19, .24, 0, .11, .27, .13, dark);
  cylinder(root, -.11, -.02, 0, .07, .07, .18, materials.rubber, 8);
  cylinder(root, .11, -.02, 0, .07, .07, .18, materials.rubber, 8);
  const beacon = addMesh(root, new T.SphereGeometry(.045, 8, 6), material(palette[index], .2, .1, { emissive: palette[index], emissiveIntensity: 1.6 }), 0, .72, 0);
  root.userData = { id, index, beacon };
  parent.add(root);
  return root;
}

function addPillar(parent, x, z, height, index) {
  const root = new T.Group();
  root.position.set(x, 0, z);
  const body = cylinder(root, 0, height / 2, 0, .22, .3, height, index % 2 ? materials.darkIron : materials.steel, 10);
  body.castShadow = false;
  body.receiveShadow = false;
  const foot = cylinder(root, 0, .19, 0, .42, .42, .22, materials.brass, 12);
  const cap = cylinder(root, 0, height - .08, 0, .47, .47, .2, materials.copper, 12);
  foot.castShadow = cap.castShadow = false;
  foot.receiveShadow = cap.receiveShadow = false;
  const glow = cylinder(root, 0, height * .55, 0, .25, .25, .12, materials.cyan, 12);
  glow.rotation.z = Math.PI / 2;
  glow.castShadow = false;
  glow.receiveShadow = false;
  parent.add(root);
}

function makeSegmentGroup(state, selectedEdges, selectedCrew) {
  const group = new T.Group();
  const size = state.chapter.size;
  const edges = state.chapter.edges;
  const pickTargets = [];
  const entries = [];
  for (let i = 0; i < size; i++) {
    const edge = edges[i];
    const span = TAU / size;
    const gap = .034;
    const start = i * span + gap;
    const selected = selectedEdges.includes(i);
    const faulty = edge.faulty;
    const built = edge.built;
    const protectedEdge = state.chapter.protectedEdge === i;
    const mat = faulty ? materials.fault : selected ? materials.selectedPanel : protectedEdge ? materials.protectedPanel : built ? materials.activePanel : materials.panel;
    const plate = addMesh(group, new T.RingGeometry(2.38, 5.03, 2, 1, start, span - gap * 2), mat);
    plate.rotation.x = -Math.PI / 2;
    plate.position.y = .026 + (i % 2) * .009;
    plate.userData.edgeIndex = i;
    pickTargets.push(plate);
    const seamAngle = i * span;
    const seam = box(group, Math.cos(seamAngle) * 3.7, .075, Math.sin(seamAngle) * 3.7, 2.58, .055, .065, faulty ? materials.faultPipe : materials.steel);
    seam.rotation.y = -seamAngle;
    seam.userData.edgeIndex = i;
    pickTargets.push(seam);
    const middle = (i + .5) * span;
    const points = [];
    for (let j = 0; j <= 8; j++) {
      const a = i * span + gap + (span - gap * 2) * j / 8;
      points.push(new T.Vector3(Math.cos(a) * 3.72, .19 + Math.sin(j / 8 * Math.PI) * .025, Math.sin(a) * 3.72));
    }
    const tubePath = new T.CatmullRomCurve3(points, false, "centripetal");
    const conduitMaterial = faulty ? materials.faultPipe : built ? materials.livePipe : materials.idlePipe;
    const conduit = addMesh(group, new T.TubeGeometry(tubePath, 12, faulty ? .145 : .11, 8, false), conduitMaterial);
    conduit.userData.edgeIndex = i;
    pickTargets.push(conduit);
    const [cx, cz] = [Math.cos(middle) * 3.72, Math.sin(middle) * 3.72];
    let cap = null;
    if (built) {
      for (const side of [-1, 1]) {
        const a = middle + side * span * .23;
        const ring = torus(group, .19, .035, materials.gold, Math.cos(a) * 3.72, .2, Math.sin(a) * 3.72);
        ring.scale.set(1.2, .58, 1);
        ring.userData.edgeIndex = i;
        pickTargets.push(ring);
      }
      cap = addMesh(group, new T.SphereGeometry(.085, 10, 7), faulty ? materials.faultGlow : materials.cyan, cx, .31, cz);
      cap.userData.edgeIndex = i;
      pickTargets.push(cap);
    } else {
      cap = cylinder(group, cx, .19, cz, .19, .19, .13, selected ? materials.cyan : materials.steel, 10);
      cap.userData.edgeIndex = i;
      pickTargets.push(cap);
    }
    if (faulty) {
      const a = middle;
      const arrow = box(group, cx, .48, cz, .45, .07, .13, materials.faultArrow);
      arrow.rotation.y = -a;
      arrow.userData.edgeIndex = i;
      pickTargets.push(arrow);
    }
    const [rx, rz] = [Math.cos(middle) * 4.68, Math.sin(middle) * 4.68];
    const rivet = cylinder(group, rx, .14, rz, .055, .055, .04, selected ? materials.cyan : materials.gold, 8);
    rivet.userData.edgeIndex = i;
    pickTargets.push(rivet);
    const label = makeSegmentLabel(i, built, faulty);
    label.position.set(Math.cos(middle) * 4.46, .38, Math.sin(middle) * 4.46);
    group.add(label);
    pickTargets.push(label);
    entries.push({ index: i, plate, cap, rivet, label, faulty, built, protectedEdge });
  }
  return { group, entries, pickTargets };
}

export function createView(canvas, onPick = () => {}) {
  const compact = window.innerWidth < 520;
  const renderer = new T.WebGLRenderer({ canvas, antialias: !compact, alpha: false, powerPreference: compact ? "low-power" : "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.1 : 1.55));
  renderer.shadowMap.enabled = !compact;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.55;

  const scene = new T.Scene();
  scene.background = new T.Color(0x101718);
  scene.fog = new T.Fog(0x101718, 18, 42);
  const camera = new T.PerspectiveCamera(38, 1, .1, 100);
  camera.position.set(0, 14.5, 14.2);
  camera.lookAt(0, .1, 0);
  canvas.__furnaceCamera = camera;

  const texture = makeDeckTexture();
  const panelTexture = makePanelTexture();
  Object.assign(materials, {
    iron: material(0x646b65, .48, .72, { map: texture }),
    steel: material(0x84918a, .37, .76),
    darkIron: material(0x34413b, .69, .48),
    brass: material(0x9b7847, .39, .67),
    copper: material(0xb16d4d, .39, .66),
    gold: material(0xe5bc72, .32, .64),
    rubber: material(0x131918, .91, .08),
    helmet: material(0xd1d1b6, .4, .43),
    panel: material(0xffffff, .68, .24, { map: panelTexture }),
    selectedPanel: material(0x4f8d7b, .43, .4, { emissive: 0x246d58, emissiveIntensity: .48 }),
    activePanel: material(0x477769, .48, .43, { emissive: 0x174c36, emissiveIntensity: .48 }),
    protectedPanel: material(0x756141, .49, .5, { emissive: 0x45280b, emissiveIntensity: .44 }),
    fault: material(0x794238, .55, .42, { emissive: 0x3c0d05, emissiveIntensity: .18 }),
    livePipe: material(0x7cebd9, .25, .52, { emissive: 0x39a68d, emissiveIntensity: 1.35 }),
    idlePipe: material(0xb0beb0, .4, .38, { emissive: 0x304a3c, emissiveIntensity: .31 }),
    faultPipe: material(0xe56848, .3, .55, { emissive: 0x8f210e, emissiveIntensity: 1.1 }),
    faultArrow: material(0xffa369, .35, .42, { emissive: 0x9c2e12, emissiveIntensity: 1.3 }),
    faultGlow: material(0xff794b, .2, .35, { emissive: 0xf03a1b, emissiveIntensity: 2.2 }),
    cyan: material(0x73ecdc, .22, .42, { emissive: 0x29baab, emissiveIntensity: 1.55 }),
    core: material(0x5ad4c2, .18, .3, { emissive: 0x36c4ae, emissiveIntensity: 2.55 }),
    amber: material(0xe3aa5f, .23, .4, { emissive: 0xa6581d, emissiveIntensity: .8 }),
  });
  scene.add(new T.HemisphereLight(0xd4e1d6, 0x594534, 3.15));
  const key = new T.DirectionalLight(0xf0d7ae, 2.9);
  key.position.set(-7, 13, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(768, 768);
  key.shadow.camera.left = key.shadow.camera.bottom = -11;
  key.shadow.camera.right = key.shadow.camera.top = 11;
  key.shadow.bias = -.0004;
  scene.add(key);
  const fill = new T.DirectionalLight(0x91ded0, 1.9);
  fill.position.set(5, 8, -5);
  scene.add(fill);
  const tealLight = new T.PointLight(0x51d8c9, 3.4, 18, 1.6);
  tealLight.position.set(-5, 4.2, -3);
  scene.add(tealLight);
  const warmLight = new T.PointLight(0xe67939, 4.4, 18, 1.7);
  warmLight.position.set(5, 3.1, 4);
  scene.add(warmLight);
  const overhead = new T.PointLight(0xe0c39b, 1.8, 19, 1.4);
  overhead.position.set(0, 9, -1);
  scene.add(overhead);

  const room = new T.Group();
  scene.add(room);
  const ground = addMesh(room, new T.PlaneGeometry(200, 200), material(0x252d2b, .88, .25, { map: texture }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -.8;
  ground.receiveShadow = true;
  cylinder(room, 0, -.46, 0, 7.25, 7.55, .62, materials.darkIron, 64);
  torus(room, 7.12, .11, materials.copper, 0, -.11, 0);
  torus(room, 2.3, .08, materials.brass, 0, -.06, 0);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + Math.PI / 8;
    const r = 7.18;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    addPillar(room, x, z, 3.25 + (i % 3) * .35, i);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i + .5) * Math.PI / 2;
    const x = Math.cos(a) * 6.35, z = Math.sin(a) * 6.35;
    const consoleRoot = new T.Group();
    consoleRoot.position.set(x, .02, z);
    consoleRoot.rotation.y = -a + Math.PI / 2;
    box(consoleRoot, 0, .25, 0, .9, .44, .58, materials.darkIron);
    box(consoleRoot, 0, .51, -.03, .72, .08, .44, materials.brass);
    box(consoleRoot, 0, .57, -.08, .46, .045, .21, materials.cyan);
    for (let j = -1; j <= 1; j++) cylinder(consoleRoot, j * .2, .6, .19, .045, .045, .07, j === 0 ? materials.amber : materials.steel, 8);
    room.add(consoleRoot);
  }
  const rearManifold = new T.Group();
  for (const z of [-7.45, -7.02]) {
    const p = cylinder(rearManifold, 0, 3.45, z, .12, .12, 10, materials.copper, 10);
    p.rotation.z = Math.PI / 2;
    p.castShadow = false;
  }
  scene.add(rearManifold);

  const furnace = buildFurnace(scene);
  const workerRoot = new T.Group();
  scene.add(workerRoot);
  const workerMeshes = ["qin", "lan", "zhou", "yan"].map((id, index) => {
    const person = buildWorker(workerRoot, id, index);
    const angle = (index / 4) * TAU + Math.PI / 4;
    person.position.set(Math.cos(angle) * 5.95, .08, Math.sin(angle) * 5.95);
    person.rotation.y = -angle + Math.PI / 2;
    person.scale.setScalar(1.24);
    return person;
  });

  let segmentRoot = null;
  let segmentEntries = [];
  let segmentSignature = "";
  let frame = 0;
  let disposed = false;
  let resizeObserver = null;
  const resize = () => {
    if (disposed) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width), height = Math.max(1, rect.height);
    camera.aspect = width / height;
    camera.position.y = width < 520 ? 16.4 : 14.5;
    camera.position.z = width < 520 ? 17.4 : 14.2;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };
  if ("ResizeObserver" in window) {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas.parentElement);
  } else window.addEventListener("resize", resize);
  resize();

  let stateCache = null;
  let selectedCrewCache = [];
  let lastRendered = 0;
  const frameInterval = compact ? 50 : 33;
  const update = (state, selectedEdges = [], selectedCrew = []) => {
    stateCache = state;
    selectedCrewCache = [...selectedCrew];
    const signature = `${state.chapter.size}:${state.chapter.protectedEdge ?? "-"}:${state.chapter.edges.map((edge) => `${Number(edge.built)}${Number(edge.faulty)}`).join("")}`;
    if (signature !== segmentSignature) {
      if (segmentRoot) {
        segmentRoot.userData.removeListeners?.();
        segmentRoot.traverse((object) => {
          object.geometry?.dispose();
          object.userData.labelTexture?.dispose();
          if (object.material?.isSpriteMaterial) object.material.dispose();
        });
        scene.remove(segmentRoot);
      }
      const segments = makeSegmentGroup(state, selectedEdges, selectedCrew);
      segmentRoot = segments.group;
      segmentEntries = segments.entries;
      scene.add(segmentRoot);
      const picks = segments.pickTargets;
      const raycaster = new T.Raycaster();
      const pointer = new T.Vector2();
      let down = null;
      const onDown = (event) => { down = { x: event.clientX, y: event.clientY }; };
      const onUp = (event) => {
        if (!down || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 12) { down = null; return; }
        down = null;
        const rect = canvas.getBoundingClientRect();
        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hit = raycaster.intersectObjects(picks, false)[0];
        if (hit) onPick(hit.object.userData.edgeIndex);
      };
      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointerup", onUp);
      segmentRoot.userData.removeListeners = () => { canvas.removeEventListener("pointerdown", onDown); canvas.removeEventListener("pointerup", onUp); };
      segmentSignature = signature;
    }
    for (const entry of segmentEntries) {
      const selected = selectedEdges.includes(entry.index);
      const protectedEdge = state.chapter.protectedEdge === entry.index;
      entry.plate.material = entry.faulty ? materials.fault : selected ? materials.selectedPanel : protectedEdge ? materials.protectedPanel : entry.built ? materials.activePanel : materials.panel;
      entry.rivet.material = selected ? materials.cyan : materials.gold;
      if (!entry.built) entry.cap.material = selected ? materials.cyan : materials.steel;
    }
  };

  const animate = (time) => {
    if (disposed) return;
    frame = requestAnimationFrame(animate);
    if (time - lastRendered < frameInterval) return;
    lastRendered = time;
    const seconds = time * .001;
    furnace.core.scale.set(1 + Math.sin(seconds * 1.7) * .025, .63 + Math.sin(seconds * 1.7) * .018, 1 + Math.sin(seconds * 1.7) * .025);
    furnace.halo.rotation.z = seconds * .12;
    furnace.halo2.rotation.x = seconds * .2;
    warmLight.intensity = 4.05 + Math.sin(seconds * 2.3) * .35;
    if (stateCache && workerMeshes.length) {
      for (const actor of workerMeshes) {
        const member = stateCache.crew.find((person) => person.id === actor.userData.id);
        actor.visible = Boolean(member?.active);
        const assigned = selectedCrewCache.includes(actor.userData.id);
        actor.scale.setScalar(assigned ? 1.4 : 1.24);
        actor.position.y = .08 + (assigned ? .09 : Math.sin(seconds * 1.7 + actor.userData.index) * .025);
        actor.userData.beacon.material.emissiveIntensity = assigned ? 2.3 : 1.2;
      }
    }
    renderer.render(scene, camera);
  };
  update({ chapter: { size: 6, edges: Array.from({ length: 6 }, (_, index) => ({ index, built: false, faulty: false })) } });
  frame = requestAnimationFrame(animate);

  return {
    update,
    destroy() {
      disposed = true;
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      window.removeEventListener("resize", resize);
      segmentRoot?.userData.removeListeners?.();
      renderer.dispose();
      texture.dispose();
      panelTexture.dispose();
    },
  };
}
