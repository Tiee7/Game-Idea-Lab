import * as T from "../vendor/three.module.min.js";
import { BUILDS, CORE, HEROES, SIZE, canPlace } from "./game.js";

const SCALE = 0.92;
const world = ({ x, y }) => new T.Vector3((x - 4) * SCALE, 0, (y - 4) * SCALE);
const M = {
  floor: new T.MeshStandardMaterial({ color: "#202a35", roughness: 0.96, metalness: 0.08 }),
  stone: new T.MeshStandardMaterial({ color: "#3b4651", roughness: 0.83, metalness: 0.16 }),
  tileA: new T.MeshStandardMaterial({ color: "#75828b", roughness: 0.76, metalness: 0.2 }),
  tileB: new T.MeshStandardMaterial({ color: "#5f6e78", roughness: 0.79, metalness: 0.18 }),
  grout: new T.MeshStandardMaterial({ color: "#121a24", roughness: 0.85, metalness: 0.25 }),
  gold: new T.MeshStandardMaterial({ color: "#c7a36d", roughness: 0.45, metalness: 0.68 }),
  iron: new T.MeshStandardMaterial({ color: "#75818b", roughness: 0.36, metalness: 0.8 }),
  teal: new T.MeshStandardMaterial({ color: "#79dbc8", roughness: 0.25, metalness: 0.3, emissive: "#145d53", emissiveIntensity: 1.35 }),
  ice: new T.MeshStandardMaterial({ color: "#a9a5e9", roughness: 0.3, metalness: 0.25, emissive: "#37366e", emissiveIntensity: 1.2 }),
  amber: new T.MeshStandardMaterial({ color: "#f0c47b", roughness: 0.25, metalness: 0.3, emissive: "#754014", emissiveIntensity: 1.35 }),
  enemy: new T.MeshStandardMaterial({ color: "#d18293", roughness: 0.62, metalness: 0.1, emissive: "#72283e", emissiveIntensity: 1.65 }),
  enemyGlow: new T.MeshStandardMaterial({ color: "#ffc193", roughness: 0.25, metalness: 0.12, emissive: "#d65346", emissiveIntensity: 2.1 }),
  cape: new T.MeshStandardMaterial({ color: "#bb5d54", roughness: 0.7, metalness: 0.08, emissive: "#361715", emissiveIntensity: 0.42 }),
  pale: new T.MeshStandardMaterial({ color: "#ded8c9", roughness: 0.52, metalness: 0.26 }),
  shadow: new T.MeshBasicMaterial({ color: "#0b1118", transparent: true, opacity: 0.65 }),
  legal: new T.MeshBasicMaterial({ color: "#91ddc1", transparent: true, opacity: 0.32, side: T.DoubleSide }),
  danger: new T.MeshBasicMaterial({ color: "#ff695b", transparent: true, opacity: 0.54, side: T.DoubleSide }),
};
const G = {
  cube: new T.BoxGeometry(1, 1, 1),
  tile: new T.BoxGeometry(0.88, 0.14, 0.88),
  sphere: new T.SphereGeometry(1, 18, 12),
  orb: new T.SphereGeometry(0.16, 16, 12),
  cylinder: new T.CylinderGeometry(0.3, 0.34, 0.2, 12),
  ring: new T.TorusGeometry(0.35, 0.035, 8, 32),
  octa: new T.OctahedronGeometry(0.42, 0),
  cone: new T.ConeGeometry(0.18, 0.38, 8),
  crystal: new T.CylinderGeometry(0.15, 0.22, 0.74, 6),
};
const HERO_MATERIALS = new Map(HEROES.map((hero) => [hero.id, new T.MeshStandardMaterial({ color: hero.color, emissive: hero.color, emissiveIntensity: 0.15, roughness: 0.4, metalness: 0.3 })]));
function mesh(parent, geometry, material, x, y, z, sx = 1, sy = 1, sz = 1, rotY = 0) {
  const out = new T.Mesh(geometry, material);
  out.position.set(x, y, z); out.scale.set(sx, sy, sz); out.rotation.y = rotY;
  out.castShadow = true; out.receiveShadow = true; parent.add(out); return out;
}
function box(parent, x, y, z, sx, sy, sz, material, rotY = 0) {
  return mesh(parent, G.cube, material, x, y, z, sx, sy, sz, rotY);
}
function ring(parent, x, y, z, radius, material) {
  return mesh(parent, G.ring, material, x, y, z, radius / 0.35, radius / 0.35, radius / 0.35).rotation.x = Math.PI / 2;
}

function texture() {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#c5c3b8"; ctx.fillRect(0, 0, 256, 256);
  let seed = 411;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 420; i++) {
    const shade = rand() > 0.5 ? 230 : 13;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},${0.025 + rand() * 0.085})`;
    const x = rand() * 256; const y = rand() * 256; const r = 1 + rand() * 4;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "rgba(210,195,160,.15)"; ctx.lineWidth = 2;
  for (let x = 12; x < 256; x += 42) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 8, 256); ctx.stroke(); }
  const tex = new T.CanvasTexture(canvas); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(1, 1); return tex;
}

function lowpolyFigure(parent, pos, color, kind = "ally", scale = 1) {
  const root = new T.Group(); root.position.set(pos.x * SCALE, 0.12, pos.y * SCALE); root.scale.setScalar(scale); parent.add(root);
  mesh(root, G.cylinder, M.grout, 0, 0.1, 0);
  mesh(root, G.sphere, kind === "player" ? M.cape : color, 0, 0.5, 0, 0.27, 0.38, 0.2);
  mesh(root, G.octa, color, 0, 0.84, 0.02, 0.38, 0.46, 0.38);
  mesh(root, G.orb, M.pale, 0, 0.92, 0.29, 0.6, 0.6, 0.6);
  if (kind === "player") {
    mesh(root, G.cone, M.gold, 0.26, 0.55, -0.05, 0.48, 1.8, 0.48, -0.34);
    box(root, -0.2, 0.48, -0.12, 0.28, 0.39, 0.12, M.cape);
  } else {
    mesh(root, G.cone, color, -0.25, 0.62, 0, 0.55, 1.2, 0.55, 0.5);
  }
  return root;
}

function enemyFigure(parent, enemy) {
  const p = world(enemy); const root = new T.Group(); root.position.set(p.x, 0.12, p.z); parent.add(root);
  const boss = enemy.kind === "oathbreaker";
  ring(root, 0, 0.08, 0, boss ? 0.55 : 0.4, enemy.windup > 0 ? M.enemyGlow : M.gold);
  mesh(root, G.cylinder, M.grout, 0, 0.2, 0, boss ? 0.54 : 0.39, 1, boss ? 0.54 : 0.39);
  mesh(root, G.sphere, enemy.flash ? M.pale : M.enemy, 0, boss ? 0.78 : 0.58, 0, boss ? 0.47 : 0.3, boss ? 0.53 : 0.35, boss ? 0.43 : 0.3);
  mesh(root, G.octa, enemy.kind === "sapper" ? M.amber : M.enemyGlow, 0, boss ? 1.2 : 0.85, 0, boss ? 0.28 : 0.16, boss ? 0.35 : 0.22, boss ? 0.26 : 0.15);
  box(root, -0.15, boss ? 1.19 : 0.84, -0.13, 0.14, boss ? 0.75 : 0.38, 0.1, M.enemyGlow, -0.35);
  if (enemy.windup > 0) {
    const aura = mesh(root, G.ring, M.danger, 0, 0.12, 0, boss ? 1.8 : 1.4, boss ? 1.8 : 1.4, boss ? 1.8 : 1.4);
    aura.rotation.x = Math.PI / 2;
  }
  const width = boss ? 0.78 : 0.48;
  box(root, 0, boss ? 1.68 : 1.23, 0, width, 0.055, 0.09, M.grout);
  box(root, -width * (1 - enemy.hp / enemy.maxHp) / 2, boss ? 1.682 : 1.232, 0.05, width * enemy.hp / enemy.maxHp, 0.06, 0.04, M.enemyGlow);
}

function buildFigure(parent, build) {
  const p = world(build); const root = new T.Group(); root.position.set(p.x, 0.12, p.z); parent.add(root);
  ring(root, 0, 0.1, 0, 0.43, build.id === "spire" ? M.teal : build.id === "well" ? M.amber : M.ice);
  mesh(root, G.cylinder, M.iron, 0, 0.3, 0, 0.33, 2.1, 0.33);
  const material = build.id === "spire" ? M.teal : build.id === "well" ? M.amber : M.ice;
  if (build.id === "spire") {
    mesh(root, G.crystal, material, 0, 0.91, 0, 1, 1.18, 1, Math.PI / 6);
    mesh(root, G.orb, M.pale, 0, 1.35, 0, 1.05, 1.05, 1.05);
  } else if (build.id === "well") {
    mesh(root, G.octa, material, 0, 0.9, 0, 1.15, 0.86, 1.15);
    mesh(root, G.orb, M.pale, 0, 1.04, 0, 0.9, 0.9, 0.9);
  } else {
    for (const [x, z] of [[-0.24, -0.18], [0.24, -0.18], [-0.24, 0.18], [0.24, 0.18]]) {
      mesh(root, G.cone, material, x, 0.72, z, 0.8, 1.5, 0.8, Math.PI / 4);
    }
  }
}

function drawFallback(canvas, state, onCell) {
  const rect = canvas.getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.max(1, Math.round(rect.width * dpr)); canvas.height = Math.max(1, Math.round(rect.height * dpr));
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const width = rect.width, height = rect.height; const side = Math.min(width - 28, height - 34, 560); const cell = side / SIZE;
  const ox = (width - side) / 2, oy = (height - side) / 2;
  const center = ({ x, y }) => [ox + (x + 0.5) * cell, oy + (y + 0.5) * cell];
  const bg = ctx.createRadialGradient(width / 2, height / 2, 20, width / 2, height / 2, Math.max(width, height) * 0.75);
  bg.addColorStop(0, "#273241"); bg.addColorStop(1, "#0b111a"); ctx.fillStyle = bg; ctx.fillRect(0, 0, width, height);
  ctx.shadowColor = "#000"; ctx.shadowBlur = 22; ctx.fillStyle = "#161f2a"; ctx.fillRect(ox - 5, oy - 5, side + 10, side + 10); ctx.shadowBlur = 0;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const px = ox + x * cell, py = oy + y * cell; ctx.fillStyle = (x + y) % 2 ? "#394653" : "#46535e";
    ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
    ctx.strokeStyle = "#647078"; ctx.globalAlpha = 0.3; ctx.strokeRect(px + 1.5, py + 1.5, cell - 3, cell - 3); ctx.globalAlpha = 1;
    if (state.phase === "place" && canPlace(state, x, y)) { ctx.fillStyle = "#8ee1c2"; ctx.globalAlpha = 0.24; ctx.fillRect(px + 3, py + 3, cell - 6, cell - 6); ctx.globalAlpha = 1; }
  }
  const [cx, cy] = center(CORE);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 1.1); glow.addColorStop(0, "#9beedb"); glow.addColorStop(0.22, "#4bb6a4"); glow.addColorStop(1, "rgba(39,112,107,0)");
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, cell * 1.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#d9d2bc"; ctx.beginPath(); ctx.moveTo(cx, cy - cell * 0.42); ctx.lineTo(cx + cell * 0.32, cy); ctx.lineTo(cx, cy + cell * 0.42); ctx.lineTo(cx - cell * 0.32, cy); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#d5ad6d"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, cell * 0.68, 0, Math.PI * 2); ctx.stroke();
  state.builds.forEach((build) => {
    const [x, y] = center(build); const color = build.id === "spire" ? "#8ce2ce" : build.id === "well" ? "#f0c47b" : "#aaa2e8";
    ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(x, y, cell * 0.23, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, cell * 0.4, 0, Math.PI * 2); ctx.stroke();
  });
  state.party.forEach((hero) => {
    const [x, y] = center(hero); ctx.fillStyle = hero.color; ctx.shadowColor = hero.color; ctx.shadowBlur = 9;
    ctx.beginPath(); ctx.arc(x, y, cell * 0.25, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = "#eef1df"; ctx.lineWidth = 1.5; ctx.stroke();
  });
  const [px, py] = center(state.player); ctx.fillStyle = "#b54e4b"; ctx.shadowColor = "#f18c70"; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.arc(px, py, cell * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = "#f2d49b"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, cell * 0.38, 0, Math.PI * 2); ctx.stroke();
  state.enemies.forEach((enemy) => {
    const [x, y] = center(enemy); const r = enemy.kind === "oathbreaker" ? cell * 0.32 : cell * 0.23;
    if (enemy.windup > 0) { ctx.strokeStyle = "#ff7b67"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, cell * 0.42, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = enemy.kind === "oathbreaker" ? "#b34549" : enemy.kind === "sapper" ? "#d2a059" : "#665566";
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#1a202b"; ctx.fillRect(x - cell * 0.24, y - r - 7, cell * 0.48, 3);
    ctx.fillStyle = "#f17668"; ctx.fillRect(x - cell * 0.24, y - r - 7, cell * 0.48 * enemy.hp / enemy.maxHp, 3);
  });
  canvas.onclick = (event) => {
    if (state.phase !== "place") return;
    const x = Math.floor((event.clientX - rect.left - ox) / cell); const y = Math.floor((event.clientY - rect.top - oy) / cell);
    if (canPlace(state, x, y)) onCell(x, y);
  };
}

function buildWorld(scene) {
  scene.add(new T.HemisphereLight("#bfcbd8", "#34303b", 3.1));
  const key = new T.DirectionalLight("#ffe4b5", 4.0); key.position.set(-5, 10, -7); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = -8; key.shadow.camera.right = 8; key.shadow.camera.top = 9; key.shadow.camera.bottom = -9; scene.add(key);
  const fill = new T.PointLight("#61bfbc", 22, 13, 2); fill.position.set(-2, 4, 2); scene.add(fill);
  const rimLight = new T.PointLight("#bd7893", 16, 16, 2); rimLight.position.set(5, 5, -4); scene.add(rimLight);
  M.tileA.map = texture(); M.tileA.needsUpdate = true;
  const base = new T.Mesh(new T.BoxGeometry(9.1, 0.6, 9.1), M.grout); base.position.y = -0.32; base.receiveShadow = true; scene.add(base);
  const border = new T.Mesh(new T.BoxGeometry(9.28, 0.08, 9.28), M.gold); border.position.y = -0.57; scene.add(border);
  const floor = new T.Mesh(new T.BoxGeometry(10, 0.12, 10), new T.MeshStandardMaterial({ color: "#1a2230", roughness: 0.93, map: M.tileA.map })); floor.position.y = -0.66; scene.add(floor);
  const tiles = new T.Group(); scene.add(tiles);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const p = world({ x, y }); const material = (x + y) % 2 ? M.tileA : M.tileB;
    const tile = mesh(tiles, G.tile, material, p.x, 0, p.z); tile.receiveShadow = true;
    box(tiles, p.x, 0.078, p.z, 0.12, 0.025, 0.12, M.gold);
  }
  // Four ruined gate piers create a readable silhouette around the playable grid.
  for (const [x, z, rot] of [[-4.75, -4.7, 0], [4.75, -4.7, Math.PI / 2], [-4.75, 4.7, -Math.PI / 2], [4.75, 4.7, Math.PI]]) {
    box(scene, x, 0.82, z, 0.42, 1.7, 0.45, M.stone, rot);
    box(scene, x, 1.68, z, 0.62, 0.18, 0.65, M.gold, rot);
    const orb = mesh(scene, G.orb, M.ice, x, 1.92, z, 1.25, 1.25, 1.25); orb.castShadow = false;
  }
  const corePos = world(CORE); const core = new T.Group(); core.position.set(corePos.x, 0.13, corePos.z); scene.add(core);
  mesh(core, G.cylinder, M.grout, 0, 0.14, 0, 0.69, 1, 0.69);
  mesh(core, G.cylinder, M.gold, 0, 0.26, 0, 0.58, 0.4, 0.58);
  mesh(core, G.octa, M.teal, 0, 0.78, 0, 0.85, 1.3, 0.85);
  mesh(core, G.orb, M.pale, 0, 0.8, 0, 1.7, 1.7, 1.7);
  ring(core, 0, 0.24, 0, 0.67, M.teal);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4; box(core, Math.cos(a) * 0.53, 0.44, Math.sin(a) * 0.53, 0.06, 0.55, 0.06, M.gold, -a);
  }
  return { dynamic: new T.Group(), core, tiles };
}

export function createView(canvas, fallback, onCell) {
  let renderer, scene, camera, dynamic, core;
  let usingFallback = false; let lastState = null; let resizeObserver;
  const resize = () => {
    if (usingFallback) { if (lastState) drawFallback(fallback, lastState, onCell); return; }
    if (!renderer) return;
    const rect = canvas.getBoundingClientRect(); const aspect = Math.max(0.68, rect.width / Math.max(1, rect.height));
    const h = 5.8; const w = Math.max(5.5, h * aspect);
    camera.left = -w; camera.right = w; camera.top = h; camera.bottom = -h; camera.updateProjectionMatrix();
    renderer.setSize(Math.max(1, rect.width), Math.max(1, rect.height), false);
    if (lastState) render(lastState);
  };
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.42;
    scene = new T.Scene(); scene.background = new T.Color("#121923"); scene.fog = new T.Fog("#121923", 13, 23);
    camera = new T.OrthographicCamera(-6.2, 6.2, 5.8, -5.8, 0.1, 60);
    camera.position.set(9, 12.8, 10.5); camera.lookAt(0, 0.25, 0);
    ({ dynamic, core } = buildWorld(scene)); scene.add(dynamic);
  } catch {
    usingFallback = true; canvas.hidden = true; fallback.hidden = false;
  }
  const mount = canvas.parentElement;
  if (mount && "ResizeObserver" in window) { resizeObserver = new ResizeObserver(resize); resizeObserver.observe(mount); }
  else window.addEventListener("resize", resize);
  function render(state) {
    lastState = state;
    if (usingFallback) { drawFallback(fallback, state, onCell); return; }
    while (dynamic.children.length) dynamic.remove(dynamic.children[dynamic.children.length - 1]);
    const player = lowpolyFigure(dynamic, state.player, M.amber, "player", 1.0);
    const facing = { up: Math.PI, down: 0, left: -Math.PI / 2, right: Math.PI / 2 }[state.player.facing];
    player.rotation.y = facing;
    const pp = world(state.player);
    if (state.player.attackCd >= 5) {
      const dx = state.player.facing === "left" ? -1 : state.player.facing === "right" ? 1 : 0;
      const dy = state.player.facing === "up" ? -1 : state.player.facing === "down" ? 1 : 0;
      box(dynamic, pp.x + dx * 0.64, 0.56, pp.z + dy * 0.64, 0.55, 0.035, 0.09, M.amber, facing);
    }
    state.party.forEach((hero) => {
      lowpolyFigure(dynamic, hero, HERO_MATERIALS.get(hero.id), "ally", 0.92);
    });
    state.enemies.forEach((enemy) => enemyFigure(dynamic, enemy));
    state.builds.forEach((build) => buildFigure(dynamic, build));
    if (state.phase === "place") {
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (canPlace(state, x, y)) {
        const p = world({ x, y }); const mark = mesh(dynamic, G.ring, M.legal, p.x, 0.13, p.z, 0.8, 0.8, 0.8); mark.rotation.x = Math.PI / 2;
      }
    }
    core.rotation.y += 0.006;
    renderer.render(scene, camera);
  }
  function click(event) {
    if (lastState?.phase !== "place" || usingFallback) return;
    const rect = canvas.getBoundingClientRect(); const mouse = new T.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    const raycaster = new T.Raycaster(); raycaster.setFromCamera(mouse, camera);
    const plane = new T.Plane(new T.Vector3(0, 1, 0), -0.13); const hit = new T.Vector3();
    if (raycaster.ray.intersectPlane(plane, hit)) {
      const x = Math.round(hit.x / SCALE + 4); const y = Math.round(hit.z / SCALE + 4);
      if (canPlace(lastState, x, y)) onCell(x, y);
    }
  }
  canvas.addEventListener("pointerup", click);
  resize();
  return {
    get fallback() { return usingFallback; },
    render,
    dispose() { resizeObserver?.disconnect(); window.removeEventListener("resize", resize); canvas.removeEventListener("pointerup", click); renderer?.dispose(); },
  };
}
