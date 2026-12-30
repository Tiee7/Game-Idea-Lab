import * as T from "../vendor/three.module.min.js";
import { getPorts } from "./game.js";

const mat = (color, roughness = 0.7, metalness = 0.2, extra = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const M = {
  foundation: mat(0x18201d, .88, .25), deck: mat(0x303a34, .8, .42),
  plate: mat(0x536057, .82, .32), plateAlt: mat(0x657065, .76, .28),
  unseen: mat(0x27322d, .91, .18), unseenTop: mat(0x37433b, .85, .2),
  dark: mat(0x101715, .62, .52), iron: mat(0x6f776c, .42, .72), pale: mat(0xc5bd9e, .48, .42),
  bronze: mat(0xa27043, .38, .62), copper: mat(0x8c5136, .4, .6),
  teal: mat(0x5db59e, .36, .44, { emissive: 0x123c32, emissiveIntensity: .8 }),
  tealGlow: mat(0x9ae5c9, .28, .25, { emissive: 0x2b856d, emissiveIntensity: 1.45 }),
  amber: mat(0xe3a45e, .36, .35, { emissive: 0x572d14, emissiveIntensity: .45 }),
  hazard: mat(0xe46c43, .32, .25, { emissive: 0x9e2712, emissiveIntensity: 1.35 }),
  blue: mat(0x8eccc1, .33, .38, { emissive: 0x17443d, emissiveIntensity: .85 }),
  shadow: mat(0x0d1110, .94, .08),
};
function metalTexture(seed) {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d"); ctx.fillStyle = "#c0c8bc"; ctx.fillRect(0, 0, 256, 256);
  let n = seed >>> 0;
  const random = () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; };
  ctx.strokeStyle = "#303a32"; ctx.lineWidth = 1;
  for (let i = 24; i < 256; i += 32) {
    ctx.globalAlpha = .13; ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  for (let i = 0; i < 320; i++) {
    const x = random() * 256, y = random() * 256, length = 2 + random() * 18;
    ctx.globalAlpha = .045 + random() * .13; ctx.lineWidth = .5 + random() * 1.1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + length, y + (random() - .5) * 2.4); ctx.stroke();
  }
  for (let y = 16; y < 256; y += 32) for (let x = 16; x < 256; x += 32) {
    ctx.globalAlpha = .2; ctx.fillStyle = "#596359"; ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = .35; ctx.fillStyle = "#edf0df"; ctx.beginPath(); ctx.arc(x - .5, y - .5, .85, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping; texture.repeat.set(1.25, 1.25); texture.anisotropy = 4;
  return texture;
}
for (const [material, seed] of [[M.deck, 11], [M.plate, 29], [M.plateAlt, 47], [M.unseenTop, 67], [M.iron, 89], [M.copper, 109], [M.bronze, 131]]) {
  const texture = metalTexture(seed); material.map = texture; material.bumpMap = texture; material.bumpScale = .018; material.needsUpdate = true;
}
const spacing = 1.14;
const point = (s, x, y) => [(x - (s.size - 1) / 2) * spacing, (y - (s.size - 1) / 2) * spacing];
const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
function box(parent, x, y, z, w, h, d, material, bevel = false) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), material); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function cylinder(parent, x, y, z, radiusTop, radiusBottom, height, material, sides = 12) {
  const mesh = new T.Mesh(new T.CylinderGeometry(radiusTop, radiusBottom, height, sides), material); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function sphere(parent, x, y, z, radius, material, segments = 12) {
  const mesh = new T.Mesh(new T.SphereGeometry(radius, segments, 8), material); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function pipeRun(parent, a, b, radius, material) {
  const av = new T.Vector3(...a), bv = new T.Vector3(...b), delta = bv.clone().sub(av);
  const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius, delta.length(), 10), material);
  mesh.position.copy(av.add(bv).multiplyScalar(.5)); mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
  mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function numberBadge(parent, value, x, z) {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d"); ctx.fillStyle = "#141b18d8"; ctx.beginPath(); ctx.arc(48, 48, 42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#b7d8c4"; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = "#dcf1e1"; ctx.font = "700 55px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(value), 48, 50);
  const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace;
  const spriteMaterial = new T.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  spriteMaterial.userData.ownedTexture = texture;
  const sprite = new T.Sprite(spriteMaterial);
  sprite.position.set(x, .58, z); sprite.scale.set(.42, .42, 1); parent.add(sprite);
}

function makeFloor(world, s) {
  const span = s.size * spacing;
  const platform = new T.Group(); world.add(platform);
  box(platform, 0, -.62, 0, span + 1.55, .48, span + 1.55, M.foundation);
  box(platform, 0, -.34, 0, span + 1.28, .1, span + 1.28, M.dark);
  box(platform, 0, -.26, 0, span + .86, .1, span + .86, M.iron);
  box(platform, 0, -.17, 0, span + .62, .11, span + .62, M.deck);
  const outside = span / 2 + .57;
  for (const sign of [-1, 1]) {
    box(platform, sign * outside, -.03, 0, .17, .22, span + .35, M.iron);
    box(platform, 0, -.03, sign * outside, span + .35, .22, .17, M.iron);
    box(platform, sign * outside, .095, 0, .07, .05, span + .3, M.amber);
    box(platform, 0, .095, sign * outside, span + .3, .05, .07, M.amber);
  }
  const tileHits = [];
  const cells = new T.Group(); world.add(cells);
  for (const tile of s.tiles) {
    const [x, z] = point(s, tile.x, tile.y);
    const cell = group(cells, x, 0, z);
    const hot = tile.seen && tile.kind === "hazard";
    const plateMat = !tile.seen ? M.unseen : hot ? M.copper : (tile.x + tile.y) % 3 ? M.plate : M.plateAlt;
    const plate = new T.Mesh(new T.CylinderGeometry(.52, .56, .17, 8), plateMat);
    plate.rotation.y = Math.PI / 8; plate.position.y = .04; plate.castShadow = plate.receiveShadow = true;
    plate.userData.cell = [tile.x, tile.y]; cell.add(plate); tileHits.push(plate);
    const trim = new T.Mesh(new T.CylinderGeometry(.48, .5, .035, 8), tile.seen ? M.iron : M.dark);
    trim.rotation.y = Math.PI / 8; trim.position.y = -.065; cell.add(trim);
    if (!tile.seen) {
      const lid = box(cell, 0, .16, 0, .69, .035, .69, M.unseenTop);
      lid.rotation.y = Math.PI / 4;
      for (const dx of [-.25, .25]) for (const dz of [-.25, .25]) sphere(cell, dx, .2, dz, .025, M.iron, 7);
      if (tile.clue > 0) numberBadge(cell, tile.clue, .26, -.27);
      continue;
    }
    if (tile.kind === "hazard") {
      cylinder(cell, 0, .19, 0, .31, .36, .12, M.dark, 8);
      const ring = new T.Mesh(new T.TorusGeometry(.26, .035, 8, 28), M.hazard); ring.rotation.x = -Math.PI / 2; ring.position.y = .28; cell.add(ring);
      cylinder(cell, 0, .29, 0, .12, .16, .24, M.hazard, 6);
      for (let k = 0; k < 3; k++) { const vent = box(cell, 0, .36 + k * .025, 0, .42 - k * .1, .025, .05, M.amber); vent.rotation.y = Math.PI / 4; }
      continue;
    }
    if (tile.kind === "pipe") {
      const main = tile.required ? M.teal : M.bronze;
      const glow = tile.required ? M.tealGlow : M.amber;
      cylinder(cell, 0, .22, 0, .18, .23, .12, M.dark, 10);
      sphere(cell, 0, .32, 0, .105, glow, 10);
      for (const dir of getPorts(tile)) {
        const [dx, dz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][dir];
        pipeRun(cell, [dx * .1, .31, dz * .1], [dx * .42, .31, dz * .42], .083, main);
        cylinder(cell, dx * .39, .31, dz * .39, .11, .11, .035, glow, 10).quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dx, 0, dz));
      }
      cylinder(cell, 0, .31, 0, .115, .115, .08, glow, 10);
      if (tile.group >= 0) {
        const marker = cylinder(cell, -.34, .21, -.33, .07, .07, .035, tile.required ? M.pale : M.iron, 8);
        marker.rotation.x = Math.PI / 2;
      }
    }
    if (tile.clue > 0) numberBadge(cell, tile.clue, .27, -.27);
  }
  // Heavy corner shoes, riveted rails, and numbered pressure rings establish scale.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const shoe = group(platform, sx * outside, 0, sz * outside);
    box(shoe, 0, .27, 0, .36, .7, .36, M.dark);
    box(shoe, 0, .62, 0, .49, .13, .49, M.iron);
    cylinder(shoe, 0, .72, 0, .13, .13, .08, M.amber, 8);
  }
  return { tileHits };
}

function makeFurnace(world, s) {
  const [x, z] = point(s, Math.floor(s.size / 2), Math.floor(s.size / 2));
  const g = group(world, x, 0, z);
  cylinder(g, 0, .13, 0, .56, .61, .18, M.dark, 10);
  cylinder(g, 0, .28, 0, .47, .54, .15, M.iron, 10);
  cylinder(g, 0, .42, 0, .36, .46, .2, M.copper, 10);
  cylinder(g, 0, .57, 0, .24, .31, .18, M.dark, 10);
  cylinder(g, 0, .68, 0, .2, .23, .08, M.tealGlow, 12);
  const ring = new T.Mesh(new T.TorusGeometry(.48, .035, 8, 40), M.amber); ring.rotation.x = -Math.PI / 2; ring.position.y = .35; g.add(ring);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    const post = cylinder(g, Math.cos(a) * .42, .4, Math.sin(a) * .42, .045, .06, .42, M.pale, 8);
    post.rotation.z = Math.cos(a) * -.14; post.rotation.x = Math.sin(a) * .14;
    sphere(g, Math.cos(a) * .42, .63, Math.sin(a) * .42, .045, M.tealGlow, 8);
  }
  for (let i = 0; i < s.core.hp; i++) {
    const a = (i / Math.max(1, s.core.maxHp)) * Math.PI * 2;
    const pip = box(g, Math.cos(a) * .73, .28, Math.sin(a) * .73, .12, .09, .12, M.tealGlow);
    pip.rotation.y = -a;
  }
}

function makeGantries(world, s) {
  const span = s.size * spacing, edge = span / 2 + .83;
  const scaffold = group(world);
  box(scaffold, 0, 2.35, -edge, span + 1.8, .16, .18, M.dark);
  box(scaffold, 0, 2.45, -edge, span + 1.8, .06, .12, M.amber);
  box(scaffold, -edge, 1.65, 0, .17, 3.3, span + 1.75, M.iron);
  box(scaffold, edge, 1.65, 0, .17, 3.3, span + 1.75, M.iron);
  for (let i = 0; i < s.size + 2; i++) {
    const x = -edge + i * (span + 1.7) / (s.size + 1);
    box(scaffold, x, 2.19, -edge, .09, .27, .16, i % 2 ? M.copper : M.iron);
    sphere(scaffold, x, 2.34, -edge, .07, i % 2 ? M.amber : M.tealGlow, 8);
  }
  for (let i = 0; i < 3; i++) {
    const x = -span * .26 + i * span * .26;
    const post = box(scaffold, x, 1.1, -edge, .045, 2.1, .07, M.iron); post.rotation.z = (i - 1) * .12;
    box(scaffold, x, .1, edge, .11, .32, .11, i === 1 ? M.teal : M.copper);
  }
}

function makeCrew(world, s) {
  const [x, z] = point(s, s.team.x, s.team.y);
  const g = group(world, x, .08, z);
  const units = [
    { dx: -.25, dz: .2, body: M.teal, cap: M.pale },
    { dx: .25, dz: .2, body: M.amber, cap: M.iron },
    { dx: 0, dz: -.25, body: M.blue, cap: M.pale },
  ];
  for (let i = 0; i < units.length; i++) {
    const u = units[i], p = group(g, u.dx, 0, u.dz);
    const base = new T.Mesh(new T.TorusGeometry(i === s.active ? .19 : .15, i === s.active ? .033 : .018, 6, 20), i === s.active ? M.pale : u.body);
    base.rotation.x = -Math.PI / 2; base.position.y = .15; p.add(base);
    cylinder(p, 0, .11, 0, .1, .13, .1, M.dark, 8);
    box(p, 0, .31, 0, .15, .33, .13, u.body);
    cylinder(p, 0, .54, 0, .09, .1, .12, u.cap, 8);
    sphere(p, 0, .55, .085, .027, i === s.active ? M.tealGlow : M.amber, 7);
    if (i === s.active) {
      const arrow = new T.Mesh(new T.ConeGeometry(.08, .15, 4), M.pale); arrow.position.y = .73; p.add(arrow);
    }
  }
  if (s.core.shield > 0) {
    const bubble = new T.Mesh(new T.SphereGeometry(.88, 20, 12), new T.MeshStandardMaterial({ color: 0x8edbc9, transparent: true, opacity: .12, metalness: .2, roughness: .2, emissive: 0x16564b, emissiveIntensity: .7 }));
    bubble.position.set((Math.floor(s.size / 2) - (s.size - 1) / 2) * spacing, .8, (Math.floor(s.size / 2) - (s.size - 1) / 2) * spacing);
    world.add(bubble);
  }
}

function clearGroup(g) {
  if (!g) return;
  g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material?.userData?.ownedTexture) o.material.userData.ownedTexture.dispose(); });
  g.parent?.remove(g);
}

export function createView(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.45));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  const scene = new T.Scene(); scene.background = new T.Color(0x111a17); scene.fog = new T.FogExp2(0x111a17, .014);
  scene.add(new T.HemisphereLight(0xc5dfd2, 0x17201d, 1.6));
  const keyLight = new T.DirectionalLight(0xffdcac, 3.6); keyLight.position.set(-7, 12, 8); keyLight.castShadow = true; keyLight.shadow.mapSize.set(1024, 1024); keyLight.shadow.camera.left = -12; keyLight.shadow.camera.right = 12; keyLight.shadow.camera.top = 12; keyLight.shadow.camera.bottom = -12; keyLight.shadow.bias = -.00045; scene.add(keyLight);
  const tealLight = new T.PointLight(0x55c1a8, 27, 11, 2); tealLight.position.set(0, 3.4, -.5); scene.add(tealLight);
  const furnaceLight = new T.PointLight(0xe47847, 18, 8, 2); furnaceLight.position.set(-2.4, 1.6, 2.8); scene.add(furnaceLight);
  const camera = new T.OrthographicCamera(-8, 8, 6, -6, .1, 100);
  let board = null, stamp = "", current = null;
  const raycaster = new T.Raycaster(), pointer = new T.Vector2();
  function resize() {
    const rect = canvas.getBoundingClientRect(); if (!rect.width || !rect.height) return;
    const aspect = rect.width / rect.height, size = current?.size || 5;
    const h = size * (aspect < 1 ? 1.9 : 1.55);
    camera.left = -h * aspect / 2; camera.right = h * aspect / 2; camera.top = h / 2; camera.bottom = -h / 2;
    const depth = size * 1.6; camera.position.set(depth * .72, depth * 1.2, depth * 1.12); camera.lookAt(0, .3, 0); camera.updateProjectionMatrix();
    renderer.setSize(Math.round(rect.width), Math.round(rect.height), false);
  }
  const observer = new ResizeObserver(resize); observer.observe(canvas);
  function draw(s, now = 0) {
    current = s;
    const nextStamp = JSON.stringify([s.size, s.sector, s.phase, s.active, s.team, s.core, s.selected, s.groupSelection, s.tiles.map((t) => [t.seen, t.kind, t.rotation, t.clue])]);
    if (stamp !== nextStamp) {
      clearGroup(board?.world);
      const world = new T.Group(); scene.add(world);
      const hits = makeFloor(world, s); makeFurnace(world, s); makeGantries(world, s); makeCrew(world, s);
      if (s.selected) {
        const [x, z] = point(s, s.selected[0], s.selected[1]);
        const ring = new T.Mesh(new T.TorusGeometry(.55, .035, 8, 32), M.pale); ring.rotation.x = -Math.PI / 2; ring.position.set(x, .29, z); world.add(ring);
      }
      for (const [x, y] of s.groupSelection || []) {
        const [wx, wz] = point(s, x, y); const ring = new T.Mesh(new T.TorusGeometry(.47, .028, 7, 28), M.amber); ring.rotation.x = -Math.PI / 2; ring.position.set(wx, .31, wz); world.add(ring);
      }
      world.userData.tileHits = hits.tileHits; board = { world, tileHits: hits.tileHits };
      stamp = nextStamp; resize();
    }
    tealLight.intensity = 25 + Math.sin(now / 530) * 2.4;
    furnaceLight.intensity = 16 + Math.sin(now / 370) * 2.2;
    renderer.render(scene, camera);
  }
  function pick(clientX, clientY) {
    if (!board) return null;
    const rect = canvas.getBoundingClientRect(); pointer.set((clientX - rect.left) / rect.width * 2 - 1, -((clientY - rect.top) / rect.height * 2 - 1));
    raycaster.setFromCamera(pointer, camera); const hits = raycaster.intersectObjects(board.tileHits, false);
    return hits.length ? hits[0].object.userData.cell : null;
  }
  function project(x, y) {
    const rect = canvas.getBoundingClientRect(), [wx, wz] = point(current, x, y);
    const p = new T.Vector3(wx, .2, wz).project(camera); return { x: (p.x + 1) * rect.width / 2, y: (1 - p.y) * rect.height / 2 };
  }
  return { render: draw, pick, project, resize };
}
