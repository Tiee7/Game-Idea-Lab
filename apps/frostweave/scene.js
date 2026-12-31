import * as T from "../vendor/three.module.min.js";
import { ANCHORS, attackGeometry } from "./game.js";

const color = {
  midnight: 0x101b24, slate: 0x3d4b56, stone: 0x7d8d93, edge: 0xb5c1c1,
  ice: 0x95dce0, iceGlow: 0x62dbe1, brass: 0xd0aa68, brassGlow: 0xf0cc87,
  cloth: 0x315663, clothLite: 0x4d7180, steel: 0xaab9ba, steelDark: 0x536873,
  ember: 0xffad7e, enemy: 0x63515d, enemyLite: 0x9b7881, enemyGlow: 0xff746b,
  red: 0xff605a, pale: 0xe4ebe8, water: 0x132a32,
};
const mat = (c, roughness = 0.68, metalness = 0.18, extra = {}) =>
  new T.MeshStandardMaterial({ color: c, roughness, metalness, ...extra });
const M = {
  floor: mat(color.stone, 0.9, 0.12, { emissive: 0x17272e, emissiveIntensity: .23 }), dark: mat(color.midnight, 0.84, 0.23),
  edge: mat(color.edge, 0.42, 0.61), brass: mat(color.brass, 0.35, 0.7),
  ice: mat(color.ice, 0.28, 0.36, { emissive: 0x183c48, emissiveIntensity: 0.65 }),
  glow: mat(color.iceGlow, 0.22, 0.12, { emissive: 0x227b85, emissiveIntensity: 1.8 }),
  cloth: mat(color.cloth, 0.82, 0.13), clothLite: mat(color.clothLite, 0.75, 0.17),
  steel: mat(color.steel, 0.34, 0.76), steelDark: mat(color.steelDark, 0.49, 0.72),
  ember: mat(color.ember, 0.24, 0.08, { emissive: 0x8c3b1c, emissiveIntensity: 1.25 }),
  enemy: mat(color.enemy, 0.57, 0.45, { emissive: 0x160d16, emissiveIntensity: .22 }), enemyLite: mat(color.enemyLite, 0.45, 0.62, { emissive: 0x1e101c, emissiveIntensity: .32 }),
  enemyGlow: mat(color.enemyGlow, 0.22, 0.1, { emissive: 0xaa3027, emissiveIntensity: 1.75 }),
  pale: mat(color.pale, 0.44, 0.26),
};

const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g;
};
function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
const box = (p, w, h, d, material, x = 0, y = 0, z = 0) => mesh(p, new T.BoxGeometry(w, h, d), material, x, y, z);
const sphere = (p, r, material, x = 0, y = 0, z = 0, segments = 16) => mesh(p, new T.SphereGeometry(r, segments, Math.max(8, segments >> 1)), material, x, y, z);
const cylinder = (p, r1, r2, h, material, x = 0, y = 0, z = 0, sides = 12) => mesh(p, new T.CylinderGeometry(r1, r2, h, sides), material, x, y, z);

function stoneTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d");
  const g = c.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, "#95a2a7"); g.addColorStop(.48, "#66757d"); g.addColorStop(1, "#43515b");
  c.fillStyle = g; c.fillRect(0, 0, 512, 512);
  let seed = 116731;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 512, y = rand() * 512, r = .25 + rand() * 2.8;
    c.fillStyle = rand() > .48 ? "rgba(230,242,242,.15)" : "rgba(13,24,30,.2)";
    c.beginPath(); c.ellipse(x, y, r * 1.9, r, rand() * 2, 0, Math.PI * 2); c.fill();
  }
  for (let i = 0; i < 22; i++) {
    const x = rand() * 490 + 11, y = rand() * 490 + 11;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rand() - .5) * 18, y + 8 + rand() * 18);
    c.lineTo(x + (rand() - .5) * 20, y + 17 + rand() * 20);
    c.strokeStyle = i % 3 ? "rgba(13,26,33,.28)" : "rgba(224,205,160,.26)";
    c.lineWidth = 1 + rand() * 2; c.stroke();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(1.6, 1.6);
  texture.anisotropy = 4;
  M.floor.map = texture;
  M.floor.roughnessMap = texture;
  M.floor.needsUpdate = true;
  return texture;
}

function addCourtyard(scene) {
  const lake = cylinder(scene, 8.2, 8.6, .35, mat(color.water, .28, .4, { transparent: true, opacity: .78 }), 0, -1.17, 0, 8);
  lake.rotation.y = Math.PI / 8;
  const island = cylinder(scene, 6.8, 7.2, .72, M.dark, 0, -.63, 0, 8);
  island.rotation.y = Math.PI / 8;
  const court = cylinder(scene, 6.1, 6.38, .28, M.floor, 0, -.14, 0, 8);
  court.rotation.y = Math.PI / 8;
  const top = mesh(scene, new T.CircleGeometry(6.03, 8), M.floor, 0, .005, 0);
  top.rotation.x = -Math.PI / 2;
  top.rotation.z = Math.PI / 8;

  const ringMat = mat(color.brass, .38, .68, { emissive: 0x34291a, emissiveIntensity: .3 });
  for (const radius of [1.58, 3.12, 5.08]) {
    const ring = mesh(scene, new T.TorusGeometry(radius, radius === 5.08 ? .035 : .025, 6, 96), ringMat, 0, .045, 0);
    ring.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const p = group(scene, Math.cos(a) * 5.75, .02, Math.sin(a) * 5.75);
    box(p, .46, .04, .09, M.edge, 0, 0, 0).rotation.y = -a;
    if (i % 2 === 0) {
      const shard = mesh(p, new T.OctahedronGeometry(.11, 0), i % 4 ? M.ice : M.brass, 0, .24, 0);
      shard.scale.set(.65, 1.8, .65);
    }
  }

  // Broken arches frame the play space without hiding the telegraphed floor attacks.
  for (let i = 0; i < 4; i++) {
    const z = -5.55 + i * 3.7;
    for (const side of [-1, 1]) {
      const p = group(scene, side * 5.85, .08, z);
      cylinder(p, .18, .28, 2.9 + (i % 2) * .35, M.steelDark, 0, 1.34, 0, 7);
      cylinder(p, .29, .31, .18, M.edge, 0, 2.78 + (i % 2) * .35, 0, 7);
      box(p, .68, .23, .46, M.dark, -side * .05, 2.97 + (i % 2) * .35, 0);
    }
  }
  const fogDisc = mesh(scene, new T.CircleGeometry(12, 64), mat(0x14252a, .3, .1, { transparent: true, opacity: .34 }), 0, -1.31, 0);
  fogDisc.rotation.x = -Math.PI / 2;
  return { island };
}

function makeBell(scene) {
  const bell = group(scene, 0, 0, 0);
  cylinder(bell, .68, .8, .21, M.dark, 0, .09, 0, 8);
  cylinder(bell, .54, .61, .18, M.brass, 0, .22, 0, 8);
  const points = [new T.Vector2(.13, .38), new T.Vector2(.2, .46), new T.Vector2(.24, .62), new T.Vector2(.39, .88), new T.Vector2(.58, .94), new T.Vector2(.62, .99)];
  const shell = mesh(bell, new T.LatheGeometry(points, 12), M.brass, 0, .34, 0);
  shell.scale.set(.72, .88, .72);
  const aperture = sphere(bell, .21, M.glow, 0, .94, 0, 18);
  aperture.scale.set(.72, 1.05, .72);
  const halo = mesh(bell, new T.TorusGeometry(.85, .035, 8, 48), M.ice, 0, 1.52, 0);
  halo.rotation.x = Math.PI / 2;
  return { bell, aperture, halo };
}

function makeAnchor(scene, id) {
  const a = ANCHORS[id];
  const node = group(scene, a.x, 0, a.z);
  cylinder(node, .38, .5, .2, M.dark, 0, .1, 0, 8);
  cylinder(node, .26, .33, .82, M.steelDark, 0, .58, 0, 6);
  cylinder(node, .34, .32, .12, M.brass, 0, 1.0, 0, 6);
  const crystal = mesh(node, new T.OctahedronGeometry(.33, 0), M.ice, 0, 1.4, 0);
  crystal.scale.set(.7, 1.45, .7);
  const core = sphere(node, .11, M.glow, 0, 1.4, 0, 12);
  const halo = mesh(node, new T.TorusGeometry(.47, .025, 6, 32), M.brass, 0, .22, 0);
  halo.rotation.x = Math.PI / 2;
  return { node, crystal, core, halo };
}

function makeHero(scene) {
  const root = group(scene);
  cylinder(root, .36, .43, .19, M.dark, 0, .1, 0, 12);
  const robe = mesh(root, new T.ConeGeometry(.42, .94, 9, 1, false), M.cloth, 0, .74, 0);
  robe.rotation.x = Math.PI;
  cylinder(root, .24, .29, .47, M.steelDark, 0, 1.18, 0, 9);
  sphere(root, .22, M.steel, 0, 1.56, 0, 16);
  const helm = mesh(root, new T.SphereGeometry(.25, 16, 10, 0, Math.PI * 2, 0, Math.PI * .68), M.steelDark, 0, 1.63, 0);
  const visor = box(root, .29, .07, .25, M.dark, 0, 1.58, .19);
  const eye = box(root, .16, .035, .035, M.ice, 0, 1.58, .222);
  const sword = group(root, .31, 1.12, .1);
  cylinder(sword, .045, .05, .25, M.brass, 0, 0, 0, 8);
  box(sword, .06, .45, .055, M.steel, 0, .37, 0);
  mesh(sword, new T.ConeGeometry(.045, .2, 5), M.pale, 0, .69, 0);
  const shield = group(root, -.35, 1.11, .06);
  mesh(shield, new T.CapsuleGeometry(.22, .33, 4, 8), M.brass, 0, .02, 0).scale.set(.84, 1, .24);
  mesh(shield, new T.CapsuleGeometry(.16, .23, 4, 8), M.steelDark, 0, .02, .035).scale.set(.83, 1, .24);
  const rim = mesh(root, new T.TorusGeometry(.48, .035, 7, 32), M.ice, 0, .23, 0);
  rim.rotation.x = Math.PI / 2;
  root.userData.parts = { sword, shield, robe, helm, visor, eye, rim };
  return root;
}

function makeGuardian(scene) {
  const root = group(scene);
  cylinder(root, .58, .7, .2, M.dark, 0, .1, 0, 10);
  const cloak = mesh(root, new T.ConeGeometry(.75, 1.6, 9, 1, false), M.enemy, 0, .98, 0);
  cloak.rotation.x = Math.PI;
  const torso = mesh(root, new T.CapsuleGeometry(.43, .65, 5, 10), M.enemyLite, 0, 1.55, 0);
  torso.scale.set(1.08, 1.05, .76);
  sphere(root, .43, M.enemy, 0, 2.12, 0, 18);
  const mask = mesh(root, new T.SphereGeometry(.38, 16, 12), M.steelDark, 0, 2.27, .08);
  mask.scale.set(.82, 1.13, .58);
  const face = box(root, .38, .08, .09, M.enemyGlow, 0, 2.28, .382);
  const hornMat = M.edge;
  for (const side of [-1, 1]) {
    const horn = cylinder(root, .03, .14, .66, hornMat, side * .3, 2.48, 0, 6);
    horn.rotation.z = side * -.45;
    const shoulder = mesh(root, new T.DodecahedronGeometry(.42, 0), M.enemyLite, side * .57, 1.89, 0);
    shoulder.scale.set(1.15, .82, .86);
  }
  const cleaver = group(root, .77, 1.34, .05);
  cylinder(cleaver, .055, .055, 1.34, M.brass, 0, .45, 0, 7);
  const blade = mesh(cleaver, new T.TetrahedronGeometry(.42, 0), M.steel, 0, 1.18, 0);
  blade.scale.set(.5, 1.7, .35);
  const seam = box(cleaver, .055, .9, .07, M.enemyGlow, 0, 1.2, .19);
  const halo = mesh(root, new T.TorusGeometry(.86, .035, 8, 48), M.enemyGlow, 0, .19, 0);
  halo.rotation.x = Math.PI / 2;
  root.userData.parts = { cloak, torso, mask, face, cleaver, halo };
  return root;
}

function makeBeam(scene) {
  const geometry = new T.CylinderGeometry(.035, .055, 1, 8, 1, true);
  const material = new T.MeshBasicMaterial({ color: color.red, transparent: true, opacity: .78, depthWrite: false });
  const beam = new T.Mesh(geometry, material);
  beam.visible = false; scene.add(beam);
  return beam;
}

function positionBetween(meshObj, a, b, y = .34) {
  const start = new T.Vector3(a.x, y, a.z);
  const end = new T.Vector3(b.x, y, b.z);
  const delta = new T.Vector3().subVectors(end, start);
  meshObj.position.copy(start).add(end).multiplyScalar(.5);
  meshObj.scale.y = delta.length();
  meshObj.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
}

function makeFallback(canvas) {
  const ctx = canvas.getContext("2d");
  function draw(run, dpr = 1) {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = w * dpr; canvas.height = h * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const bg = ctx.createRadialGradient(w * .5, h * .48, 12, w * .5, h * .5, Math.max(w, h) * .7);
    bg.addColorStop(0, "#46565a"); bg.addColorStop(1, "#111a22");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    const scale = Math.min(w, h) / 13.2;
    const point = p => ({ x: w / 2 + p.x * scale, y: h / 2 + p.z * scale });
    const center = point({ x: 0, z: 0 });
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const p = point({ x: Math.cos(i * Math.PI / 4) * 5.8, z: Math.sin(i * Math.PI / 4) * 5.8 }); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
    ctx.closePath(); ctx.fillStyle = "#273139"; ctx.fill(); ctx.strokeStyle = "#a89a7c"; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(center.x, center.y, scale * 1.2, 0, Math.PI * 2); ctx.strokeStyle = "#d3ad72"; ctx.lineWidth = 4; ctx.stroke();
    for (const edge of run.links) {
      const a = point(ANCHORS[edge.a]), b = point(ANCHORS[edge.b]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.strokeStyle = "#8ae7e4"; ctx.lineWidth = 5; ctx.shadowColor = "#67e1df"; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0;
    }
    for (const a of ANCHORS) { const p = point(a); ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2); ctx.fillStyle = run.selectedAnchor === a.id ? "#e7c888" : "#68d0d7"; ctx.fill(); ctx.strokeStyle = "#16222a"; ctx.lineWidth = 3; ctx.stroke(); }
    const p = point(run.player), b = point(run.boss.x);
    if (run.boss.mode === "tell" && run.boss.attack) {
      const target = run.boss.attack.type === "bell" ? center : p;
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(target.x, target.y); ctx.strokeStyle = "#ff7569"; ctx.lineWidth = 4; ctx.setLineDash([9, 6]); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.beginPath(); ctx.arc(b.x, b.y, scale * .35, 0, Math.PI * 2); ctx.fillStyle = "#9d656b"; ctx.fill(); ctx.strokeStyle = "#ff8276"; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y, scale * .23, 0, Math.PI * 2); ctx.fillStyle = "#d2e6dc"; ctx.fill(); ctx.strokeStyle = "#64c9d0"; ctx.lineWidth = 3; ctx.stroke();
  }
  return { draw };
}

export function createScene(canvas, fallbackCanvas) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x151f29);
  scene.fog = new T.FogExp2(0x131e28, .018);
  const camera = new T.PerspectiveCamera(38, 1, .1, 70);
  camera.position.set(9.1, 12.6, 11.2);
  camera.lookAt(0, .25, 0);
  let renderer = null;
  let webgl = new URLSearchParams(location.search).get("view") !== "flat";
  let renderInterval = 0;
  let lastRender = 0;
  if (webgl) {
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.shadowMap.enabled = false;
      if (/swiftshader|llvmpipe|software/i.test(renderer.getContext().getParameter(renderer.getContext().RENDERER))) {
        renderer.setPixelRatio(.82);
        renderInterval = 50;
      }
    } catch {
      webgl = false;
    }
  }
  const hemisphere = new T.HemisphereLight(0xc3e3ec, 0x26323c, 2.35); scene.add(hemisphere);
  const key = new T.DirectionalLight(0xf4e4cc, 4.1); key.position.set(-6, 12, 5); scene.add(key);
  const rimLight = new T.DirectionalLight(0x9fd9e8, 3.0); rimLight.position.set(4, 7, -8); scene.add(rimLight);
  const warm = new T.PointLight(0xf0b875, 38, 11, 2); warm.position.set(0, 2.5, 0); scene.add(warm);
  const cool = new T.PointLight(0x72d6e3, 29, 10, 2); cool.position.set(-3.7, 2.2, 2.6); scene.add(cool);
  stoneTexture();
  addCourtyard(scene);
  const bell = makeBell(scene);
  const anchors = ANCHORS.map((_, i) => makeAnchor(scene, i));
  const hero = makeHero(scene);
  const guardian = makeGuardian(scene);
  hero.scale.setScalar(1.13);
  guardian.scale.setScalar(1.13);
  const beam = makeBeam(scene);
  const sweep = mesh(scene, new T.TorusGeometry(3.35, .055, 7, 50), mat(color.red, .25, .08, { emissive: 0x8f2427, emissiveIntensity: 1.3, transparent: true, opacity: .84 }), 0, .16, 0);
  sweep.rotation.x = Math.PI / 2; sweep.visible = false;
  const connectionGroup = group(scene);
  const linkObjects = [];
  const particles = [];
  let linkKey = "";
  let previousBossHp = -1;
  let hitPulse = 0;
  const fallback = makeFallback(fallbackCanvas);

  function rebuildLinks(run) {
    const signature = run.links.map(e => `${e.a}-${e.b}`).join("|");
    if (signature === linkKey) return;
    linkKey = signature;
    connectionGroup.clear(); linkObjects.length = 0;
    for (const edge of run.links) {
      const a = ANCHORS[edge.a], b = ANCHORS[edge.b];
      const rod = mesh(connectionGroup, new T.CylinderGeometry(.036, .055, 1, 9), M.glow);
      positionBetween(rod, a, b, .35);
      const rail = mesh(connectionGroup, new T.CylinderGeometry(.12, .12, 1, 8, 1, true), mat(color.iceGlow, .25, .1, { transparent: true, opacity: .12, depthWrite: false }));
      positionBetween(rail, a, b, .35);
      linkObjects.push(rod, rail);
    }
  }

  function particleBurst(at, tint = color.iceGlow, count = 18) {
    for (let i = 0; i < count; i++) {
      const m = mesh(scene, new T.TetrahedronGeometry(.065 + Math.random() * .07, 0), new T.MeshBasicMaterial({ color: tint, transparent: true, opacity: .92 }), at.x, .55 + Math.random() * 1.1, at.z);
      m.userData.v = new T.Vector3((Math.random() - .5) * 3.4, .6 + Math.random() * 2.2, (Math.random() - .5) * 3.4);
      m.userData.life = .55 + Math.random() * .45;
      particles.push(m);
    }
    while (particles.length > 90) { const old = particles.shift(); old.parent?.remove(old); old.geometry.dispose(); old.material.dispose(); }
  }

  function update(run, seconds = 0) {
    const time = performance.now() * .001;
    hero.position.set(run.player.x, .12 + Math.sin(time * 5) * .018, run.player.z);
    const heroAngle = Math.atan2(run.boss.x.x - run.player.x, run.boss.x.z - run.player.z);
    hero.rotation.y = heroAngle;
    const hpulse = run.player.attackFlash > 0 ? 1 : 0;
    hero.userData.parts.sword.rotation.x = hpulse ? -.7 : .04 + Math.sin(time * 4) * .045;
    hero.userData.parts.shield.rotation.z = run.player.guard ? .28 : .05;
    hero.userData.parts.rim.material = run.player.invulnerable > 0 ? M.ice : M.edge;
    guardian.position.set(run.boss.x.x, run.boss.stagger > 0 ? .22 : .1 + Math.sin(time * 2.2) * .025, run.boss.x.z);
    guardian.rotation.y = Math.atan2(run.player.x - run.boss.x.x, run.player.z - run.boss.x.z);
    guardian.userData.parts.cleaver.rotation.z = run.boss.mode === "tell" ? -.65 : run.boss.mode === "recover" ? .42 : 0;
    guardian.userData.parts.face.material = run.boss.mode === "tell" ? M.enemyGlow : M.enemyLite;
    bell.aperture.material = run.core <= 1 ? M.enemyGlow : M.glow;
    bell.aperture.scale.y = 1 + Math.sin(time * 2.5) * .1;
    bell.halo.rotation.z = time * .3;
    for (const a of anchors) { a.crystal.rotation.y += seconds * .28; a.core.material = run.selectedAnchor === anchors.indexOf(a) ? M.brass : M.glow; }
    rebuildLinks(run);
    const geo = attackGeometry(run);
    if (geo && geo.type !== "sweep") {
      beam.visible = true;
      positionBetween(beam, geo.from, geo.to, .11);
      beam.material.opacity = .42 + (Math.sin(time * 13) + 1) * .18;
      sweep.visible = false;
    } else if (geo?.type === "sweep") {
      beam.visible = false; sweep.visible = true;
      sweep.material.opacity = .48 + (Math.sin(time * 10) + 1) * .17;
      sweep.scale.setScalar(.82 + (1 - run.boss.timer / Math.max(.1, 1.55)) * .25);
    } else { beam.visible = false; sweep.visible = false; }
    if (previousBossHp >= 0 && run.boss.hp < previousBossHp) { particleBurst(run.boss.x, color.ember, 24); hitPulse = .2; }
    previousBossHp = run.boss.hp;
    hitPulse = Math.max(0, hitPulse - seconds);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.userData.life -= seconds; p.position.addScaledVector(p.userData.v, seconds); p.userData.v.y -= seconds * 4; p.material.opacity = Math.max(0, p.userData.life); p.rotation.x += seconds * 4; p.rotation.y += seconds * 2;
      if (p.userData.life <= 0) { p.parent?.remove(p); p.geometry.dispose(); p.material.dispose(); particles.splice(i, 1); }
    }
    warm.intensity = 22 + Math.sin(time * 2.1) * 2;
    if (webgl && time * 1000 - lastRender >= renderInterval) {
      renderer.render(scene, camera);
      lastRender = time * 1000;
    }
    else fallback.draw(run, Math.min(devicePixelRatio || 1, 1.5));
  }

  function resize() {
    const surface = webgl ? canvas : fallbackCanvas;
    const box = surface.getBoundingClientRect();
    const w = Math.max(1, box.width), h = Math.max(1, box.height);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (renderer) renderer.setSize(w, h, false);
    else { canvas.hidden = true; fallbackCanvas.hidden = false; }
  }

  function projectedAnchors() {
    const surface = webgl ? canvas : fallbackCanvas;
    const rect = surface.getBoundingClientRect();
    if (!webgl) {
      const scale = Math.min(rect.width, rect.height) / 13.2;
      return ANCHORS.map(a => ({ x: rect.width / 2 + a.x * scale, y: rect.height / 2 + a.z * scale }));
    }
    camera.updateMatrixWorld();
    return ANCHORS.map(a => {
      const p = new T.Vector3(a.x, .4, a.z).project(camera);
      return { x: (p.x + 1) * .5 * rect.width, y: (1 - p.y) * .5 * rect.height };
    });
  }

  resize();
  return { update, resize, projectedAnchors, webgl, dispose() { renderer?.dispose(); for (const p of particles) { p.geometry.dispose(); p.material.dispose(); } } };
}

