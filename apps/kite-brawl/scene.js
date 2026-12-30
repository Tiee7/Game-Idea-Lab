import * as T from "../vendor/three.module.min.js";
import { arenaFor, previewPath } from "./game.js";

const COLS = 7, LANES = 3;
const STEP = 1.58;
const xAt = (x) => (x - 3) * STEP;
const zAt = (lane) => (lane - 1) * STEP;
const box = (parent, pos, size, material, cast = true) => {
  const mesh = new T.Mesh(new T.BoxGeometry(...size), material);
  mesh.position.set(...pos); mesh.castShadow = cast; mesh.receiveShadow = true; parent.add(mesh); return mesh;
};
const cyl = (parent, pos, r1, r2, height, material, segments = 14) => {
  const mesh = new T.Mesh(new T.CylinderGeometry(r1, r2, height, segments), material);
  mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
};
const ball = (parent, pos, radius, material, w = 18, h = 12) => {
  const mesh = new T.Mesh(new T.SphereGeometry(radius, w, h), material);
  mesh.position.set(...pos); mesh.castShadow = true; parent.add(mesh); return mesh;
};
const mat = (color, roughness = .48, metalness = .36, extra = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });

function wornMetal() {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d");
  const g = c.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, "#4a5362"); g.addColorStop(.48, "#262e40"); g.addColorStop(1, "#70706a");
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  for (let y = 6; y < 256; y += 14) { c.fillStyle = "rgba(224,235,230,.09)"; c.fillRect(0, y, 256, 1); }
  let seed = 6517;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 300; i++) {
    const x = random() * 256, y = random() * 256;
    c.strokeStyle = i % 4 ? "rgba(220,229,233,.12)" : "rgba(224,166,99,.28)";
    c.lineWidth = random() * 1.2 + .35; c.beginPath(); c.moveTo(x, y); c.lineTo(x + random() * 18, y + random() * 3); c.stroke();
  }
  const tex = new T.CanvasTexture(canvas); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.anisotropy = 4; return tex;
}

export function createView(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  const gl = renderer.getContext();
  const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
  const gpuName = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : "";
  const software = /swiftshader|llvmpipe|software/i.test(gpuName);
  canvas.dataset.renderer = software ? "three-software" : "three";
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, software ? 1 : 1.5));
  renderer.shadowMap.enabled = !software; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.38;
  const scene = new T.Scene(); scene.background = new T.Color(0x0b1020); scene.fog = new T.Fog(0x0b1020, 18, 44);
  const camera = new T.PerspectiveCamera(42, 1, .1, 90);
  camera.position.set(0, 10.2, 7.2); camera.lookAt(0, .25, 0);
  scene.add(new T.HemisphereLight(0xc9e6f1, 0x34253b, 1.7));
  const key = new T.DirectionalLight(0xffdbad, 3.6); key.position.set(-7, 14, 6); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = -12; key.shadow.camera.right = 12; key.shadow.camera.top = 10; key.shadow.camera.bottom = -10; key.shadow.bias = -.00035; scene.add(key);
  const blue = new T.PointLight(0x5f99ff, 2.6, 24, 2); blue.position.set(-5, 5, -3); scene.add(blue);
  const rose = new T.PointLight(0xd466ff, 2.4, 20, 2); rose.position.set(5, 4, 3); scene.add(rose);
  const texture = wornMetal();
  const materials = {
    plate: mat(0xc3ced1, .52, .24, { map: texture }),
    tileA: mat(0x9caab5, .62, .17, { map: texture }),
    tileB: mat(0xb5c0c6, .58, .15, { map: texture }),
    dark: mat(0x192131, .72, .2),
    steel: mat(0x8997a4, .37, .68),
    gold: mat(0xeab86c, .34, .56, { emissive: 0x713d12, emissiveIntensity: .34 }),
    teal: mat(0x7df3df, .25, .42, { emissive: 0x22c9af, emissiveIntensity: 1.5 }),
    red: mat(0xff6255, .3, .25, { emissive: 0xe42024, emissiveIntensity: 1.7 }),
    blue: mat(0x77aaff, .29, .43, { emissive: 0x244caa, emissiveIntensity: .8 }),
    white: mat(0xf4e6c9, .32, .26),
    warningBand: mat(0xd84d52, .66, .08, { emissive: 0x79202b, emissiveIntensity: .7, transparent: true, opacity: .32, depthWrite: false }),
  };
  const floor = new T.Group(); scene.add(floor);
  box(floor, [0, -.42, 0], [13.1, .72, 6.8], materials.dark);
  for (let lane = 0; lane < LANES; lane++) for (let x = 0; x < COLS; x++) {
    const tile = box(floor, [xAt(x), -.005, zAt(lane)], [1.49, .12, 1.49], (x + lane) % 2 ? materials.tileA : materials.tileB, false);
    tile.userData.x = x; tile.userData.lane = lane;
    box(floor, [xAt(x), .065, zAt(lane) - .69], [1.22, .045, .045], materials.gold, false);
  }
  for (const z of [-2.45, 2.45]) box(floor, [0, .12, z], [11.3, .06, .055], materials.blue, false);
  const wallGroup = new T.Group(); scene.add(wallGroup);
  const hazardGroup = new T.Group(); scene.add(hazardGroup);
  const warningGroup = new T.Group(); scene.add(warningGroup);
  const linkGroup = new T.Group(); scene.add(linkGroup);

  const posts = [];
  for (const side of [-1, 1]) for (let lane = 0; lane < LANES; lane++) {
    const post = new T.Group();
    post.position.set(side * 5.8, 0, zAt(lane));
    cyl(post, [0, .3, 0], .3, .42, .6, materials.dark, 10);
    const crystal = new T.Mesh(new T.OctahedronGeometry(.35, 1), side < 0 ? materials.teal : materials.gold);
    crystal.position.y = .9; crystal.castShadow = true; post.add(crystal);
    const ring = new T.Mesh(new T.TorusGeometry(.48, .04, 8, 28), side < 0 ? materials.teal : materials.gold); ring.rotation.x = Math.PI / 2; ring.position.y = .55; post.add(ring);
    scene.add(post); posts.push({ group: post, crystal });
  }

  const core = new T.Group(); scene.add(core);
  const coreBase = cyl(core, [-6.8, .2, 0], .7, .92, .4, materials.dark, 10);
  const coreHeart = new T.Mesh(new T.DodecahedronGeometry(.58, 1), materials.teal); coreHeart.position.set(-6.8, 1.03, 0); coreHeart.castShadow = true; core.add(coreHeart);
  const coreRing = new T.Mesh(new T.TorusGeometry(.96, .08, 9, 42), materials.blue); coreRing.position.set(-6.8, .55, 0); coreRing.rotation.x = Math.PI / 2; core.add(coreRing);

  const sled = new T.Group(); scene.add(sled);
  sled.scale.setScalar(1.18);
  const chassis = box(sled, [0, .35, 0], [1.25, .28, .72], materials.plate);
  box(sled, [.02, .57, 0], [.66, .22, .57], materials.gold);
  const cockpit = new T.Mesh(new T.SphereGeometry(.27, 18, 12), materials.teal); cockpit.position.set(.12, .76, 0); cockpit.scale.z = .72; sled.add(cockpit);
  for (const z of [-.46, .46]) {
    const wheel = cyl(sled, [0, .18, z], .22, .22, .12, materials.dark, 12); wheel.rotation.x = Math.PI / 2;
    const hub = cyl(sled, [0, .18, z * 1.12], .1, .1, .15, materials.gold, 10); hub.rotation.x = Math.PI / 2;
  }
  for (const x of [-.53, .53]) {
    const fin = box(sled, [x, .24, 0], [.17, .12, 1.02], materials.blue);
    fin.rotation.y = x < 0 ? -.08 : .08;
  }
  const pilotLight = new T.PointLight(0x70f7e6, 1.1, 4, 2); pilotLight.position.set(0, 1, 0); sled.add(pilotLight);

  const rival = new T.Group(); scene.add(rival);
  const torso = new T.Mesh(new T.IcosahedronGeometry(.7, 1), materials.gold); torso.position.y = 1.15; torso.scale.set(.76, 1.32, .76); torso.castShadow = true; rival.add(torso);
  const head = new T.Mesh(new T.OctahedronGeometry(.34, 1), materials.white); head.position.set(.05, 2.08, 0); head.castShadow = true; rival.add(head);
  const chest = new T.Mesh(new T.TorusGeometry(.4, .06, 8, 24), materials.red); chest.position.set(-.04, 1.25, .43); chest.rotation.y = .3; rival.add(chest);
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = box(rival, [side * .77, 1.18, 0], [.82, .18, .22], materials.steel); arm.rotation.z = side * -.28; arms.push(arm);
    ball(rival, [side * 1.22, 1.08, 0], .2, materials.red, 12, 8);
    const wing = box(rival, [side * .55, 1.72, -.35], [.95, .08, .52], materials.blue); wing.rotation.z = side * .34;
  }
  const rivalGlow = new T.PointLight(0xffae53, 2.1, 5, 2); rivalGlow.position.set(0, 1.4, 0); rival.add(rivalGlow);

  function clear(group) {
    while (group.children.length) {
      const child = group.children[0]; group.remove(child);
      child.traverse((object) => { if (object.geometry) object.geometry.dispose(); });
    }
  }
  function laneMark(group, lane, material, width = 1.38) {
    const mesh = box(group, [0, .2, zAt(lane)], [10.5, .035, width], materials.warningBand, false); return mesh;
  }
  let lastDynamicKey = "";
  function drawDynamic(run, path, time) {
    const arena = arenaFor(run);
    const keyString = JSON.stringify([run.status, arena.walls, arena.hazards, run.intent, run.links, path]);
    if (keyString !== lastDynamicKey) {
      lastDynamicKey = keyString;
      clear(wallGroup); clear(hazardGroup); clear(warningGroup); clear(linkGroup);
      for (const [x, lane] of arena.walls) {
        box(wallGroup, [xAt(x), .38, zAt(lane)], [1.18, .82, 1.16], materials.steel);
        box(wallGroup, [xAt(x), .84, zAt(lane)], [.84, .06, .82], materials.blue, false);
        for (const z of [-.46, .46]) cyl(wallGroup, [xAt(x), .18, zAt(lane) + z], .09, .09, .12, materials.gold, 8);
      }
      for (const [x, lane] of arena.hazards) {
        const hot = new T.Mesh(new T.TorusGeometry(.43, .095, 9, 32), materials.red); hot.rotation.x = Math.PI / 2; hot.position.set(xAt(x), .22, zAt(lane)); hazardGroup.add(hot);
        const cross = box(hazardGroup, [xAt(x), .17, zAt(lane)], [.82, .06, .08], materials.red, false);
        cross.rotation.y = .4;
        const glow = new T.PointLight(0xff4d46, .8, 2.4, 2); glow.position.set(xAt(x), .65, zAt(lane)); hazardGroup.add(glow);
      }
      if (["playing", "paused"].includes(run.status) && run.intent) {
        laneMark(warningGroup, run.intent.lane, materials.red, run.intent.type === "storm" ? 1.45 : .92);
        if (run.intent.type === "core") {
          const beam = box(warningGroup, [-5.4, .26, zAt(run.intent.lane)], [2.1, .035, .14], materials.red, false);
          beam.rotation.y = .1;
        }
        if (run.intent.type === "jab") {
          const ring = new T.Mesh(new T.TorusGeometry(.53, .06, 8, 24), materials.red); ring.rotation.x = Math.PI / 2; ring.position.set(xAt(run.intent.x), .25, zAt(run.intent.lane)); warningGroup.add(ring);
        }
      }
      for (const link of run.links.filter((row) => row.integrity > 0)) {
        const start = new T.Vector3(-5.8, .74, zAt(link.from));
        const end = new T.Vector3(5.8, .74, zAt(link.to));
        const delta = new T.Vector3().subVectors(end, start);
        const beam = new T.Mesh(new T.CylinderGeometry(.07, .1, delta.length(), 9), materials.teal);
        beam.position.copy(start).add(end).multiplyScalar(.5);
        beam.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
        beam.castShadow = true; linkGroup.add(beam);
      }
      for (const cell of path ?? []) {
        const marker = new T.Mesh(new T.TorusGeometry(.48, .07, 8, 28), cell.hazard ? materials.red : materials.teal);
        marker.rotation.x = Math.PI / 2; marker.position.set(xAt(cell.x), .28, zAt(cell.lane)); warningGroup.add(marker);
      }
    }
    posts.forEach(({ crystal }, index) => {
      const lane = index % LANES;
      const side = index < LANES ? "west" : "east";
      const linked = run.links.some((line) => line.integrity > 0 && (side === "west" ? line.from : line.to) === lane);
      crystal.material = linked ? materials.teal : side === "west" ? materials.blue : materials.gold;
    });
    const p = run.pilot;
    sled.position.set(xAt(p.x), .16 + Math.sin(time * .003) * .028, zAt(p.lane));
    sled.rotation.y = run.brake ? 0 : Math.sin(time * .0017) * .05;
    chassis.rotation.z = run.pilot.hp < 2 ? Math.sin(time * .014) * .04 : Math.sin(time * .004) * .01;
    rival.visible = run.enemy.hp > 0;
    rival.position.set(xAt(run.enemy.x), .1 + Math.sin(time * .002) * .035, zAt(run.enemy.lane));
    rival.rotation.y = Math.sin(time * .0008) * .16;
    arms.forEach((arm, i) => { arm.rotation.z = Math.sin(time * .0015 + i) * .12 + (run.enemy.staggered ? .28 : 0); });
    rivalGlow.intensity = run.enemy.staggered ? .4 : 1.8 + Math.sin(time * .006) * .25;
    coreHeart.material = run.core <= 1 ? materials.red : materials.teal;
  }

  function paint(run, preview, time = 0) {
    const path = preview?.dx !== undefined ? previewPath(run, preview.dx, preview.dy) : null;
    drawDynamic(run, path, time);
    renderer.render(scene, camera);
  }
  function resize() {
    const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
    renderer.setSize(width, height, false); camera.aspect = width / height;
    camera.position.set(0, width / height < 1.1 ? 14 : 10.2, width / height < 1.1 ? 10.8 : 7.2);
    camera.updateProjectionMatrix(); camera.lookAt(0, .28, 0);
  }
  const observer = new ResizeObserver(resize); observer.observe(canvas); resize();
  return { render: paint, dispose: () => { observer.disconnect(); renderer.dispose(); texture.dispose(); } };
}
