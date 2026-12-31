import * as T from "../vendor/three.module.min.js";
import { LANES, SECTORS } from "./game.js";

const C = {
  night: 0x101b20, stone: 0x28363b, stone2: 0x425158, edge: 0x78847e,
  brass: 0xb8874f, gold: 0xf2c77c, ember: 0xff8a54, hot: 0xff4c43,
  cyan: 0x69d7ce, ice: 0xb9e8dc, steel: 0x8eaaa8, ink: 0x142025,
};
const mat = (color, opts = {}) => new T.MeshStandardMaterial({
  color, roughness: opts.roughness ?? .65, metalness: opts.metalness ?? .25,
  emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.emissiveIntensity ?? 0,
});
const M = {
  ground: mat(C.night, { roughness: .88 }), stone: mat(C.stone, { roughness: .82 }),
  stone2: mat(C.stone2, { roughness: .65, metalness: .25 }), edge: mat(C.edge, { metalness: .65 }),
  brass: mat(C.brass, { metalness: .72 }), gold: mat(C.gold, { emissive: 0x573313, emissiveIntensity: .45 }),
  ember: mat(C.ember, { emissive: 0xa73013, emissiveIntensity: 1.55, roughness: .3 }),
  hot: mat(C.hot, { emissive: 0x9a0c12, emissiveIntensity: 1.9, roughness: .25 }),
  warning: mat(0xffc76b, { emissive: 0xb36618, emissiveIntensity: 1.65, roughness: .28 }),
  cyan: mat(C.cyan, { emissive: 0x164f4b, emissiveIntensity: .85, metalness: .35 }),
  ice: mat(C.ice, { metalness: .35, roughness: .3 }),
  player: mat(0x537c7b, { metalness: .48, roughness: .45 }),
  playerLite: mat(0xb4c8b8, { metalness: .58, roughness: .36 }),
  boss: mat(0x473d40, { metalness: .52, roughness: .47 }),
  bossLite: mat(0xb2614d, { metalness: .6, roughness: .36 }),
  black: mat(C.ink, { metalness: .42, roughness: .48 }),
};
const RADII = [2.05, 3.35, 4.65];
const HEIGHTS = [.16, .64, 1.12];
const sectorAngle = (sector) => -Math.PI / 2 + sector * Math.PI * 2 / SECTORS;
const point = (lane, sector, lift = 0) => {
  const a = sectorAngle(sector);
  return new T.Vector3(Math.cos(a) * RADII[lane], HEIGHTS[lane] + lift, Math.sin(a) * RADII[lane]);
};
const group = (parent) => { const g = new T.Group(); parent.add(g); return g; };
const addMesh = (parent, geometry, material, x = 0, y = 0, z = 0) => {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
};

function textureFloor() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 384;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#182328"; ctx.fillRect(0, 0, 384, 384);
  let seed = 818213;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 900; i++) {
    const x = rand() * 384, y = rand() * 384, r = 1 + rand() * 7;
    ctx.fillStyle = i % 4 ? "rgba(175,178,155,.055)" : "rgba(220,145,75,.11)";
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.8, r, rand() * Math.PI, 0, Math.PI * 2); ctx.fill();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(2.2, 2.2);
  return texture;
}

function figure(parent, isBoss = false) {
  const root = group(parent);
  const scale = isBoss ? 1.28 : .82;
  const shell = isBoss ? M.boss : M.player;
  const plate = isBoss ? M.bossLite : M.playerLite;
  addMesh(root, new T.CylinderGeometry(.3, .39, .14, 9), M.black, 0, .07, 0);
  const cloak = addMesh(root, new T.ConeGeometry(.36, .8, 8), shell, 0, .52, 0);
  cloak.rotation.x = Math.PI;
  addMesh(root, new T.DodecahedronGeometry(.24, 0), shell, 0, .91, 0).scale.set(.96, 1.22, .82);
  addMesh(root, new T.DodecahedronGeometry(.17, 0), plate, 0, .99, .19).scale.set(.82, 1.1, .54);
  addMesh(root, new T.CylinderGeometry(.23, .25, .12, 8), M.brass, 0, .62, 0);
  const arms = [], legs = [];
  for (const side of [-1, 1]) {
    const leg = group(root); leg.position.set(side * .13, .38, 0);
    addMesh(leg, new T.CapsuleGeometry(.09, .34, 3, 6), shell, 0, 0, 0);
    addMesh(leg, new T.DodecahedronGeometry(.12, 0), plate, 0, .1, .07).scale.set(.86, .76, .82);
    addMesh(leg, new T.BoxGeometry(.2, .12, .3), M.black, 0, -.22, .075);
    legs.push(leg);

    addMesh(root, new T.DodecahedronGeometry(.17, 0), plate, side * .29, 1.08, 0).scale.set(1.1, .72, .86);
    const arm = group(root); arm.position.set(side * .3, .98, 0);
    addMesh(arm, new T.CapsuleGeometry(.085, .32, 3, 6), shell, side * .035, -.14, 0);
    addMesh(arm, new T.CylinderGeometry(.09, .11, .19, 7), plate, side * .035, -.29, .035);
    arms.push(arm);
  }
  addMesh(root, new T.SphereGeometry(.18, 12, 9), shell, 0, 1.34, 0);
  addMesh(root, new T.ConeGeometry(.12, .22, 6), plate, 0, 1.48, -.01);
  const visor = addMesh(root, new T.BoxGeometry(.25, .055, .04), isBoss ? M.hot : M.cyan, 0, 1.35, .18);
  if (isBoss) {
    for (const side of [-1, 1]) {
      const horn = addMesh(root, new T.ConeGeometry(.07, .46, 5), M.edge, side * .2, 1.61, 0);
      horn.rotation.z = side * -.45;
    }
    const weapon = group(arms[1]); weapon.position.set(.08, -.27, .1);
    addMesh(weapon, new T.BoxGeometry(.085, .57, .055), M.brass, .09, .28, .015).rotation.z = -.22;
    addMesh(weapon, new T.BoxGeometry(.28, .075, .1), M.hot, .09, .07, .015);
    addMesh(weapon, new T.CylinderGeometry(.035, .035, .2, 6), M.black, .09, -.07, .015);
  } else {
    const weapon = group(arms[1]); weapon.position.set(.08, -.27, .1);
    addMesh(weapon, new T.BoxGeometry(.075, .58, .045), M.gold, .08, .28, .02).rotation.z = -.25;
    addMesh(weapon, new T.BoxGeometry(.25, .07, .085), M.edge, .08, .06, .02);
    addMesh(weapon, new T.CylinderGeometry(.032, .032, .2, 6), M.black, .08, -.07, .02);
    addMesh(root, new T.DodecahedronGeometry(.085, 0), M.cyan, -.14, .9, .2).scale.set(.6, 1, .35);
  }
  root.scale.setScalar(scale);
  root.userData.visor = visor;
  root.userData.parts = { arms, legs };
  return root;
}

function makeSocket(parent, id) {
  const lane = Math.floor(id / SECTORS), sector = id % SECTORS;
  const p = point(lane, sector);
  const root = group(parent); root.position.copy(p);
  addMesh(root, new T.CylinderGeometry(.33, .38, .16, 8), M.stone2, 0, .06, 0);
  const ring = addMesh(root, new T.TorusGeometry(.26, .025, 6, 20), M.brass, 0, .16, 0);
  ring.rotation.x = Math.PI / 2;
  const cap = addMesh(root, new T.OctahedronGeometry(.13, 0), M.gold, 0, .22, 0);
  cap.scale.set(.8, .55, .8);
  root.userData.socket = id;
  return { root, ring, cap };
}

function buildScene(scene) {
  const floor = addMesh(scene, new T.CylinderGeometry(6.65, 7.05, .38, 12), M.ground, 0, -.33, 0);
  floor.rotation.y = Math.PI / 12;
  const top = addMesh(scene, new T.CircleGeometry(6.62, 64), mat(C.stone, { roughness: .96 }), 0, -.12, 0);
  top.rotation.x = -Math.PI / 2;
  const map = textureFloor();
  top.material.map = map; top.material.color.setHex(0xffffff); top.material.needsUpdate = true;
  for (let lane = 0; lane < LANES; lane++) {
    const rail = addMesh(scene, new T.TorusGeometry(RADII[lane], .14, 8, 96), lane === 1 ? M.brass : M.stone2, 0, HEIGHTS[lane], 0);
    rail.rotation.x = Math.PI / 2;
    const inner = addMesh(scene, new T.TorusGeometry(RADII[lane] - .23, .028, 6, 80), M.edge, 0, HEIGHTS[lane] + .03, 0);
    inner.rotation.x = Math.PI / 2;
    for (let segment = 0; segment < SECTORS; segment++) {
      const a = sectorAngle(segment);
      const tangent = addMesh(scene, new T.BoxGeometry(.06, .035, .5), M.gold, Math.cos(a) * RADII[lane], HEIGHTS[lane] + .08, Math.sin(a) * RADII[lane]);
      tangent.rotation.y = -a;
      if (segment % 2 === 0) {
        const mark = addMesh(scene, new T.BoxGeometry(.28, .08, .06), M.edge, Math.cos(a) * (RADII[lane] + .25), HEIGHTS[lane] + .11, Math.sin(a) * (RADII[lane] + .25));
        mark.rotation.y = -a;
      }
    }
  }
  // Central forge and four stepped foundations make the arena read as a physical place.
  addMesh(scene, new T.CylinderGeometry(1.4, 1.65, .26, 10), M.black, 0, .1, 0);
  addMesh(scene, new T.CylinderGeometry(1.06, 1.23, .28, 10), M.brass, 0, .34, 0);
  const kiln = group(scene);
  addMesh(kiln, new T.CylinderGeometry(.55, .75, .95, 8), M.stone2, 0, .92, 0);
  addMesh(kiln, new T.TorusGeometry(.8, .055, 8, 36), M.gold, 0, .88, 0).rotation.x = Math.PI / 2;
  const crystal = addMesh(kiln, new T.OctahedronGeometry(.42, 1), M.ember, 0, 1.63, 0);
  crystal.scale.set(.8, 1.4, .8);
  addMesh(kiln, new T.TorusGeometry(.59, .025, 6, 32), M.cyan, 0, 1.61, 0).rotation.x = Math.PI / 2;

  // A broken ring of cut basalt pylons frames depth without obscuring the tracks.
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const p = group(scene); p.position.set(Math.cos(a) * 6.1, -.08, Math.sin(a) * 6.1);
    addMesh(p, new T.CylinderGeometry(.18, .28, 1.25 + (i % 3) * .17, 6), M.stone2, 0, .55, 0);
    addMesh(p, new T.BoxGeometry(.48, .09, .26), i % 3 ? M.brass : M.cyan, 0, 1.19 + (i % 3) * .17, 0).rotation.y = -a;
  }
  const sockets = Array.from({ length: LANES * SECTORS }, (_, id) => makeSocket(scene, id));
  const hero = figure(scene, false);
  const boss = figure(scene, true);
  return { sockets, hero, boss, crystal, kiln };
}

export function createScene(canvas, fallback) {
  let renderer = null;
  let scene = null;
  let camera = null;
  let objects = null;
  let width = 1, height = 1;
  let lastState = null;
  let selectedSocket = null;
  let frame = 0;
  let phase = 0;
  const links = [];
  const hazardMaterial = mat(C.hot, { emissive: 0xb20c10, emissiveIntensity: 2.2 });
  const deviceForge = new T.Group();
  const deviceWard = new T.Group();
  let webgl = false;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    scene = new T.Scene();
    scene.background = new T.Color(0x11191d);
    scene.fog = new T.Fog(0x11191d, 13, 28);
    camera = new T.PerspectiveCamera(34, 1, .1, 70);
    camera.position.set(0, 12.4, 15.3);
    camera.lookAt(0, .65, 0);
    scene.add(new T.HemisphereLight(0xc1d2c6, 0x261c19, 2.15));
    const key = new T.DirectionalLight(0xffd2a1, 3.1);
    key.position.set(-6, 11, 7); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = key.shadow.camera.bottom = -10;
    key.shadow.camera.right = key.shadow.camera.top = 10;
    key.shadow.bias = -.0012;
    scene.add(key);
    const rim = new T.DirectionalLight(0x66a9aa, 1.4); rim.position.set(8, 7, -7); scene.add(rim);
    const fire = new T.PointLight(0xff773d, 15, 9, 2); fire.position.set(0, 2.3, 0); scene.add(fire);
    objects = buildScene(scene);
    webgl = true;
  } catch {
    webgl = false;
    canvas.hidden = true;
    fallback.hidden = false;
  }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    if (webgl) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    } else {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.6);
      fallback.width = Math.round(width * ratio); fallback.height = Math.round(height * ratio);
      fallback.style.width = `${width}px`; fallback.style.height = `${height}px`;
    }
    draw();
  }

  function nodePosition(lane, sector, lift = .28) { return point(lane, sector, lift); }
  function lineBetween(a, b, material) {
    const p1 = nodePosition(Math.floor(a / SECTORS), a % SECTORS, .3);
    const p2 = nodePosition(Math.floor(b / SECTORS), b % SECTORS, .3);
    const geom = new T.BufferGeometry().setFromPoints([p1, p2]);
    const line = new T.Line(geom, material); scene.add(line); return line;
  }
  const pointLights = [];

  function sync(state) {
    if (!state) return;
    lastState = state;
    if (webgl) {
      const hp = state.hazard;
      objects.sockets.forEach(({ root, ring, cap }, id) => {
        const lane = Math.floor(id / SECTORS), sector = id % SECTORS;
        const active = hp.mode === "active" && hp.lane === lane && hp.sector === sector;
        const warning = hp.mode === "warning" && hp.lane === lane && hp.sector === sector;
        ring.material = active ? M.hot : warning ? M.warning : id === selectedSocket ? M.cyan : M.brass;
        ring.scale.setScalar(warning ? 1.5 + Math.sin(phase * 8) * .12 : active ? 1.35 : id === selectedSocket ? 1.42 : 1);
        cap.material = active ? M.hot : warning ? M.warning : M.gold;
        const type = state.devices[id];
        let device = root.userData.device;
        if (device?.type !== type) {
          if (device?.group) root.remove(device.group);
          device = null;
          if (type === "forge") {
            const g = group(root);
            addMesh(g, new T.CylinderGeometry(.2, .27, .25, 7), M.brass, 0, .32, 0);
            addMesh(g, new T.CylinderGeometry(.13, .16, .24, 7), M.black, 0, .56, 0);
            const glow = M.ember.clone();
            addMesh(g, new T.OctahedronGeometry(.17, 0), glow, 0, .72, 0);
            device = { type, group: g, glow };
          } else if (type === "ward") {
            const g = group(root);
            addMesh(g, new T.CylinderGeometry(.2, .28, .23, 6), M.stone2, 0, .31, 0);
            const glow = M.cyan.clone();
            const shield = addMesh(g, new T.OctahedronGeometry(.28, 0), glow, 0, .67, 0);
            shield.scale.set(.62, 1.1, .35);
            device = { type, group: g, glow };
          }
          root.userData.device = device;
        }
        if (device?.group) {
          const powered = state.devices[id] && poweredIds.has(id);
          device.group.scale.setScalar(powered ? 1 : .82);
          if (device.glow) device.glow.emissiveIntensity = powered ? 1.5 : .22;
        }
      });
      while (links.length < state.links.length) {
        const edge = state.links[links.length];
        links.push(lineBetween(edge[0], edge[1], M.cyan));
      }
      while (links.length > state.links.length) {
        const line = links.pop(); scene.remove(line); line.geometry.dispose();
      }
      const player = nodePosition(state.player.lane, state.player.sector, .3);
      objects.hero.position.copy(player);
      objects.hero.position.y -= .04;
      objects.hero.rotation.y = -sectorAngle(state.player.sector) + Math.PI / 2;
      objects.hero.scale.setScalar(state.player.parryUntil >= state.time ? .88 : .82);
      objects.hero.userData.parts.arms[0].rotation.z = Math.sin(phase * 1.4) * .045;
      objects.hero.userData.parts.arms[1].rotation.z = state.player.parryUntil >= state.time ? -.42 : Math.sin(phase * 1.8) * .055;
      objects.hero.userData.parts.legs[0].rotation.x = Math.sin(phase * 1.4) * .035;
      objects.hero.userData.parts.legs[1].rotation.x = -Math.sin(phase * 1.4) * .035;
      const foe = nodePosition(state.boss.lane, state.boss.sector, .45);
      objects.boss.position.copy(foe);
      objects.boss.rotation.y = -sectorAngle(state.boss.sector) - Math.PI / 2;
      objects.boss.scale.setScalar(state.boss.mode === "tell" ? 1.38 : 1.28);
      objects.boss.userData.parts.arms[1].rotation.z = state.boss.mode === "tell" ? -.72 : Math.sin(phase * .9) * .06;
      objects.boss.userData.parts.legs[0].rotation.x = Math.sin(phase * .9) * .025;
      objects.boss.userData.parts.legs[1].rotation.x = -Math.sin(phase * .9) * .025;
      objects.boss.visible = state.boss.mode !== "defeated";
      objects.boss.userData.visor.material = state.boss.mode === "tell" ? M.hot : M.ember;
      objects.crystal.rotation.y = phase * .4;
      objects.crystal.scale.y = 1.35 + Math.sin(phase * 1.8) * .07;
      objects.kiln.rotation.y = Math.sin(phase * .2) * .025;
      renderer.render(scene, camera);
    } else drawFallback();
  }

  let poweredIds = new Set();
  function update(state, nextPowered, nextSelected) {
    poweredIds = nextPowered ?? poweredIds;
    selectedSocket = Number.isInteger(nextSelected) ? nextSelected : null;
    sync(state);
  }

  function drawFallback() {
    if (!lastState) return;
    const ctx = fallback.getContext("2d");
    const ratio = fallback.width / Math.max(1, width);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const cx = width / 2, cy = height * .52, unit = Math.min(width, height) * .072;
    const rgb = (hex) => `#${hex.toString(16).padStart(6, "0")}`;
    ctx.fillStyle = "#162126"; ctx.fillRect(0, 0, width, height);
    for (let lane = 0; lane < LANES; lane++) {
      ctx.beginPath(); ctx.arc(cx, cy, unit * (lane + 1.25), 0, Math.PI * 2);
      ctx.strokeStyle = lane === 1 ? "#bd8c50" : "#62706b"; ctx.lineWidth = 12; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, unit * (lane + 1.25), 0, Math.PI * 2);
      ctx.strokeStyle = "#d9cba65c"; ctx.lineWidth = 1; ctx.stroke();
      for (let sector = 0; sector < SECTORS; sector++) {
        const a = sectorAngle(sector), x = cx + Math.cos(a) * unit * (lane + 1.25), y = cy + Math.sin(a) * unit * (lane + 1.25);
        const id = lane * SECTORS + sector, device = lastState.devices[id];
        const hazard = lastState.hazard.lane === lane && lastState.hazard.sector === sector;
        ctx.beginPath(); ctx.arc(x, y, hazard ? 11 : 7, 0, Math.PI * 2);
        ctx.fillStyle = hazard ? (lastState.hazard.mode === "active" ? "#ff4c43" : "#e8bd6e") : device === "forge" ? "#ff9554" : device === "ward" ? "#69d7ce" : "#78847e";
        ctx.fill();
        if (device) { ctx.strokeStyle = poweredIds.has(id) ? "#e5ece0" : "#53605b"; ctx.lineWidth = 2; ctx.stroke(); }
      }
    }
    ctx.beginPath(); ctx.arc(cx, cy, unit * .52, 0, Math.PI * 2); ctx.fillStyle = "#b8874f"; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, unit * .3, 0, Math.PI * 2); ctx.fillStyle = "#ff8a54"; ctx.fill();
    for (const edge of lastState.links) {
      const a = coordinatesOf(edge[0]), b = coordinatesOf(edge[1]);
      const p = (v) => { const ang = sectorAngle(v.sector); return [cx + Math.cos(ang) * unit * (v.lane + 1.25), cy + Math.sin(ang) * unit * (v.lane + 1.25)]; };
      const p1 = p(a), p2 = p(b); ctx.beginPath(); ctx.moveTo(...p1); ctx.lineTo(...p2); ctx.strokeStyle = "#69d7ce"; ctx.lineWidth = 3; ctx.stroke();
    }
    const drawFigure = (lane, sector, color, radius) => {
      const ang = sectorAngle(sector), r = unit * (lane + 1.25), x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r;
      ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
      ctx.strokeStyle = "#f1e8c8"; ctx.lineWidth = 2; ctx.stroke();
    };
    if (lastState.boss.mode !== "defeated") drawFigure(lastState.boss.lane, lastState.boss.sector, lastState.boss.mode === "tell" ? "#ff4c43" : "#9c5949", 13);
    drawFigure(lastState.player.lane, lastState.player.sector, "#69d7ce", 9);
  }

  function pickSocket(event) {
    const rect = (webgl ? canvas : fallback).getBoundingClientRect();
    if (webgl) {
      const pointer = new T.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      const ray = new T.Raycaster(); ray.setFromCamera(pointer, camera);
      const hits = ray.intersectObjects(objects.sockets.map((x) => x.root), true);
      for (const hit of hits) {
        let current = hit.object;
        while (current && current !== scene) {
          if (Number.isInteger(current.userData.socket)) return current.userData.socket;
          current = current.parent;
        }
      }
      return null;
    }
    const scale = Math.min(width, height) * .072;
    const cx = width / 2, cy = height * .52;
    let best = null, bestDist = Infinity;
    for (let lane = 0; lane < LANES; lane++) for (let sector = 0; sector < SECTORS; sector++) {
      const a = sectorAngle(sector), x = cx + Math.cos(a) * scale * (lane + 1.25), y = cy + Math.sin(a) * scale * (lane + 1.25);
      const d = Math.hypot(event.clientX - rect.left - x, event.clientY - rect.top - y);
      if (d < bestDist) { bestDist = d; best = lane * SECTORS + sector; }
    }
    return bestDist <= 24 ? best : null;
  }

  function draw() {
    if (webgl) renderer.render(scene, camera);
    else drawFallback();
  }

  let lastPaint = 0;
  function animate(now) {
    phase = now * .001;
    frame = requestAnimationFrame(animate);
    if (webgl && objects && now - lastPaint >= 33) {
      lastPaint = now;
      objects.sockets.forEach(({ cap }, id) => {
        if (lastState?.devices[id]) cap.rotation.y = phase * .8;
      });
      if (lastState) sync(lastState);
    }
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas.parentElement);
  resize();
  animate();
  return {
    webgl,
    update,
    pickSocket,
    destroy() { cancelAnimationFrame(frame); observer.disconnect(); renderer?.dispose(); },
  };
}

function coordinatesOf(id) { return { lane: Math.floor(id / SECTORS), sector: id % SECTORS }; }
