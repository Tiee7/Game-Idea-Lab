import * as T from "../vendor/three.module.min.js";
import { LEVELS, currentScan, legalMoves, protectedCells } from "./game.js";

const spacing = 1.72;
const key = (x, y) => `${x},${y}`;
const floorY = 0;

const mat = (color, roughness = 0.62, metalness = 0.25, extra = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });

function makeMetalTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 256, 256);
  gradient.addColorStop(0, "#53605d");
  gradient.addColorStop(.48, "#343f40");
  gradient.addColorStop(1, "#222d30");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  let seed = 218;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  ctx.lineWidth = 1;
  for (let i = 0; i < 170; i++) {
    const x = random() * 256;
    const y = random() * 256;
    const length = 4 + random() * 21;
    ctx.strokeStyle = random() > .52 ? "#9eaaa4" : "#10191b";
    ctx.globalAlpha = .07 + random() * .12;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + length, y - length * .18);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "#172123";
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 240, 240);
  ctx.strokeStyle = "#89948c";
  ctx.lineWidth = 1;
  ctx.strokeRect(12.5, 12.5, 231, 231);
  for (const [x, y] of [[20, 20], [236, 20], [20, 236], [236, 236]]) {
    ctx.fillStyle = "#8c9890";
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#20292b";
    ctx.fillRect(x - 2.2, y - .65, 4.4, 1.3);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function toWorld(cell) {
  const [x, y] = cell.split(",").map(Number);
  return new T.Vector3(x * spacing, floorY, y * spacing);
}

function addBox(group, size, position, material, rotationY = 0) {
  const mesh = new T.Mesh(new T.BoxGeometry(...size), material);
  mesh.position.copy(position);
  mesh.rotation.y = rotationY;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function clearGroup(group) {
  while (group.children.length) {
    const child = group.children[group.children.length - 1];
    group.remove(child);
    child.traverse?.((object) => {
      object.geometry?.dispose?.();
      if (Array.isArray(object.material)) object.material.forEach((m) => m.dispose?.());
      else object.material?.dispose?.();
    });
  }
}

function drawFallback(canvas, run, onCell) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const level = LEVELS[run.wave];
  const width = rect.width;
  const height = rect.height;
  ctx.fillStyle = "#0a1114";
  ctx.fillRect(0, 0, width, height);
  const cellSize = Math.min((width - 45) / level.width, (height - 85) / level.height);
  const ox = (width - cellSize * level.width) / 2;
  const oy = (height - cellSize * level.height) / 2;
  const center = (cell) => {
    const [x, y] = cell.split(",").map(Number);
    return [ox + x * cellSize + cellSize / 2, oy + y * cellSize + cellSize / 2];
  };
  const cells = [];
  for (let y = 0; y < level.height; y++) for (let x = 0; x < level.width; x++) cells.push(key(x, y));
  for (const cell of cells) {
    const [x, y] = cell.split(",").map(Number);
    const px = ox + x * cellSize;
    const py = oy + y * cellSize;
    const wall = level.walls.includes(cell);
    ctx.fillStyle = wall ? "#242d2e" : level.cover.includes(cell) ? "#21303a" : "#182225";
    ctx.fillRect(px + 2, py + 2, cellSize - 4, cellSize - 4);
    ctx.strokeStyle = wall ? "#50534c" : "#425052";
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 2.5, py + 2.5, cellSize - 5, cellSize - 5);
    if (wall) {
      ctx.fillStyle = "#7b5d37";
      for (let i = -cellSize; i < cellSize * 2; i += 10) {
        ctx.beginPath(); ctx.moveTo(px + i, py + cellSize); ctx.lineTo(px + i + 12, py); ctx.stroke();
      }
    }
  }
  if (run.route.length > 1) {
    ctx.strokeStyle = "#d8c18b";
    ctx.lineWidth = Math.max(2, cellSize * .07);
    ctx.lineCap = "round";
    ctx.beginPath();
    run.route.forEach((cell, i) => { const [x, y] = center(cell); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();
  }
  for (const relay of level.relays) {
    const [x, y] = center(relay);
    ctx.fillStyle = run.found.includes(relay) ? "#b2d9b7" : "#7ed8c4";
    ctx.shadowColor = "#62dfc4"; ctx.shadowBlur = cellSize * .26;
    ctx.beginPath(); ctx.moveTo(x, y - cellSize * .23); ctx.lineTo(x + cellSize * .16, y); ctx.lineTo(x, y + cellSize * .23); ctx.lineTo(x - cellSize * .16, y); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
  }
  const [ex, ey] = center(level.exit);
  ctx.strokeStyle = "#ddb66f"; ctx.lineWidth = 2;
  ctx.strokeRect(ex - cellSize * .28, ey - cellSize * .28, cellSize * .56, cellSize * .56);
  for (const cell of protectedCells(run)) {
    const [x, y] = center(cell);
    ctx.strokeStyle = "#85b4c3"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, cellSize * .33, 0, Math.PI * 2); ctx.stroke();
  }
  const scan = currentScan(run);
  if (scan) {
    const [x, y] = center(scan);
    ctx.fillStyle = "#e56d57aa";
    ctx.beginPath(); ctx.arc(x, y, cellSize * .18, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffac7d"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, cellSize * .32, 0, Math.PI * 2); ctx.stroke();
  }
  const [px, py] = center(run.position);
  ctx.fillStyle = "#182028"; ctx.strokeStyle = "#d7c185"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py, cellSize * .2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#d7c185";
  ctx.beginPath(); ctx.arc(px, py - cellSize * .25, cellSize * .09, 0, Math.PI * 2); ctx.fill();
  canvas.onclick = (event) => {
    const x = Math.floor((event.clientX - rect.left - ox) / cellSize);
    const y = Math.floor((event.clientY - rect.top - oy) / cellSize);
    if (x >= 0 && y >= 0 && x < level.width && y < level.height) onCell(key(x, y));
  };
}

function buildThree(canvas, fallbackCanvas, onCell) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new T.Scene();
  scene.background = new T.Color("#0a1114");
  scene.fog = new T.Fog("#0a1114", 10, 26);
  const camera = new T.OrthographicCamera(-7, 7, 5, -5, .1, 80);
  camera.position.set(8, 10, 11);
  const target = new T.Vector3(0, 0, 0);
  camera.lookAt(target);
  scene.add(new T.HemisphereLight("#9ab9ba", "#090d10", 1.35));
  const keyLight = new T.DirectionalLight("#f1d4a1", 3.1);
  keyLight.position.set(-4, 9, -5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -12; keyLight.shadow.camera.right = 12;
  keyLight.shadow.camera.top = 12; keyLight.shadow.camera.bottom = -12;
  scene.add(keyLight);
  const teal = new T.PointLight("#3ebaa9", 28, 15, 2);
  teal.position.set(-4, 3, 3); scene.add(teal);
  const amber = new T.PointLight("#c89350", 25, 16, 2);
  amber.position.set(5, 3, -4); scene.add(amber);

  const world = new T.Group();
  const cellMeshes = [];
  const floorMaterial = mat("#ccd3ca", .68, .48, { map: makeMetalTexture() });
  const edgeMaterial = mat("#79807a", .48, .62);
  const darkMaterial = mat("#101719", .6, .5);
  const wallMaterial = mat("#343b39", .78, .55);
  const hazardMaterial = new T.MeshStandardMaterial({ color: "#8c623b", roughness: .5, metalness: .3, emissive: "#29170b" });
  const relayMaterial = new T.MeshStandardMaterial({ color: "#8ce0cb", roughness: .24, metalness: .35, emissive: "#267f72", emissiveIntensity: 1.2 });
  const amberMaterial = new T.MeshStandardMaterial({ color: "#d9b76e", roughness: .28, metalness: .5, emissive: "#70451d", emissiveIntensity: .65 });
  const scanMaterial = new T.MeshBasicMaterial({ color: "#ee735b", transparent: true, opacity: .84, side: T.DoubleSide });
  const shadeMaterial = new T.MeshStandardMaterial({ color: "#233b49", roughness: .42, metalness: .45, emissive: "#142831", emissiveIntensity: .45 });
  let player = null;
  let currentLevelIndex = -1;
  let routeLine = null;
  let scanBeam = null;
  let scanRing = null;
  let protectedRing = null;
  let drone = null;
  let louverGroup = null;
  let resizeObserver = null;

  scene.add(world);

  function addPole(group, x, z, height, radius, material) {
    const pole = new T.Mesh(new T.CylinderGeometry(radius, radius * 1.15, height, 8), material);
    pole.position.set(x, height / 2, z);
    pole.castShadow = true; group.add(pole); return pole;
  }

  function rebuild(level, wave) {
    clearGroup(world);
    cellMeshes.length = 0;
    currentLevelIndex = wave;
    const centerX = (level.width - 1) * spacing / 2;
    const centerZ = (level.height - 1) * spacing / 2;
    world.position.set(-centerX, 0, -centerZ);

    const foundation = new T.Mesh(new T.BoxGeometry(level.width * spacing + 1.2, .35, level.height * spacing + 1.2), darkMaterial);
    foundation.position.set(centerX, -.35, centerZ); foundation.receiveShadow = true; world.add(foundation);
    const rim = mat("#68593c", .48, .65);
    addBox(world, [level.width * spacing + 1.4, .12, .11], new T.Vector3(centerX, -.1, -.55), rim);
    addBox(world, [level.width * spacing + 1.4, .12, .11], new T.Vector3(centerX, -.1, level.height * spacing + .55), rim);
    addBox(world, [.11, .12, level.height * spacing + 1.4], new T.Vector3(-.55, -.1, centerZ), rim);
    addBox(world, [.11, .12, level.height * spacing + 1.4], new T.Vector3(level.width * spacing + .55, -.1, centerZ), rim);

    for (let y = 0; y < level.height; y++) for (let x = 0; x < level.width; x++) {
      const cell = key(x, y);
      const p = new T.Vector3(x * spacing, 0, y * spacing);
      if (level.walls.includes(cell)) {
        const block = addBox(world, [1.25, .9 + ((x + y) % 2) * .25, 1.25], new T.Vector3(p.x, .46, p.z), wallMaterial);
        block.userData.cell = cell;
        addBox(world, [1.28, .045, .18], new T.Vector3(p.x, .34, p.z), hazardMaterial, Math.PI / 4);
        continue;
      }
      const floor = new T.Mesh(new T.BoxGeometry(1.54, .13, 1.54), floorMaterial.clone());
      floor.position.set(p.x, -.06, p.z); floor.receiveShadow = true; floor.castShadow = true;
      floor.userData.cell = cell;
      world.add(floor); cellMeshes.push(floor);
      // A raised rim and narrow rail make the corridor read as a built catwalk.
      for (const [dx, dz] of [[1, 0], [0, 1]]) {
        const next = key(x + dx, y + dz);
        if (x + dx >= level.width || y + dz >= level.height || level.walls.includes(next)) continue;
        const rail = new T.Mesh(new T.BoxGeometry(dx ? spacing - .12 : .075, .09, dz ? spacing - .12 : .075), edgeMaterial);
        rail.position.set(p.x + dx * spacing / 2, .015, p.z + dz * spacing / 2);
        rail.castShadow = true; world.add(rail);
      }
      const inset = addBox(world, [1.34, .025, 1.34], new T.Vector3(p.x, .025, p.z), darkMaterial);
      inset.receiveShadow = true;
      if (level.cover.includes(cell)) {
        const frame = mat("#59656b", .54, .58);
        addPole(world, p.x - .42, p.z - .4, .8, .045, frame);
        addPole(world, p.x + .42, p.z - .4, .8, .045, frame);
        addBox(world, [.98, .09, 1.08], new T.Vector3(p.x, .78, p.z), shadeMaterial);
        addBox(world, [.88, .035, .8], new T.Vector3(p.x, .83, p.z), mat("#293b42", .38, .58));
      }
      if (level.relays.includes(cell)) {
        const stem = new T.Mesh(new T.CylinderGeometry(.045, .08, .46, 8), edgeMaterial);
        stem.position.set(p.x, .27, p.z); world.add(stem);
        const crystal = new T.Mesh(new T.OctahedronGeometry(.28, 0), relayMaterial);
        crystal.position.set(p.x, .62, p.z); crystal.rotation.y = Math.PI / 4; crystal.castShadow = true; world.add(crystal);
      }
      if (cell === level.start || cell === level.exit) {
        const ringMaterial = cell === level.start ? amberMaterial : relayMaterial;
        const arch = new T.Mesh(new T.TorusGeometry(.43, .035, 8, 32), ringMaterial);
        arch.position.set(p.x, .16, p.z); arch.rotation.x = Math.PI / 2; world.add(arch);
        if (cell === level.exit) {
          addPole(world, p.x - .36, p.z, 1.05, .035, relayMaterial);
          addPole(world, p.x + .36, p.z, 1.05, .035, relayMaterial);
          addBox(world, [.84, .06, .1], new T.Vector3(p.x, 1.06, p.z), relayMaterial);
        }
      }
    }

    louverGroup = new T.Group();
    const consolePoint = toWorld(level.console);
    louverGroup.position.set(consolePoint.x, 0, consolePoint.z);
    const stand = new T.Mesh(new T.CylinderGeometry(.3, .37, .22, 10), mat("#5d5442", .5, .66));
    stand.position.set(0, .12, 0); louverGroup.add(stand);
    const panel = new T.Mesh(new T.BoxGeometry(.67, .11, .17), amberMaterial);
    panel.position.set(0, .32, 0); panel.castShadow = true; louverGroup.add(panel);
    const pivot = new T.Mesh(new T.CylinderGeometry(.12, .12, .18, 10), edgeMaterial);
    pivot.position.set(0, .22, 0); louverGroup.add(pivot);
    world.add(louverGroup);

    const droneMat = new T.MeshStandardMaterial({ color: "#555e5a", roughness: .4, metalness: .55, emissive: "#8d321e", emissiveIntensity: .55 });
    drone = new T.Group();
    const body = new T.Mesh(new T.BoxGeometry(.36, .2, .43), droneMat);
    body.castShadow = true; drone.add(body);
    const eye = new T.Mesh(new T.SphereGeometry(.09, 12, 8), new T.MeshBasicMaterial({ color: "#ff8d6b" }));
    eye.position.set(0, -.02, .24); drone.add(eye);
    const rotorMat = mat("#89908a", .4, .65);
    addBox(drone, [.66, .045, .07], new T.Vector3(0, .14, 0), rotorMat);
    world.add(drone);

    scanBeam = new T.Mesh(new T.CylinderGeometry(.12, .27, 2.4, 18, 1, true), scanMaterial);
    scanBeam.position.y = 1.4; world.add(scanBeam);
    scanRing = new T.Mesh(new T.TorusGeometry(.44, .04, 8, 32), new T.MeshBasicMaterial({ color: "#f08363", transparent: true, opacity: .9 }));
    scanRing.rotation.x = Math.PI / 2; scanRing.position.y = .13; world.add(scanRing);
    protectedRing = new T.Mesh(new T.TorusGeometry(.52, .028, 8, 32), new T.MeshBasicMaterial({ color: "#82c5cd", transparent: true, opacity: .9 }));
    protectedRing.rotation.x = Math.PI / 2; protectedRing.position.y = .14; world.add(protectedRing);

    player = new T.Group();
    const coat = new T.MeshStandardMaterial({ color: "#253641", roughness: .56, metalness: .22, emissive: "#0a191c", emissiveIntensity: .42 });
    const bodyMesh = new T.Mesh(new T.ConeGeometry(.33, .63, 5), coat);
    bodyMesh.position.y = .38; bodyMesh.rotation.x = Math.PI; bodyMesh.castShadow = true; player.add(bodyMesh);
    const hood = new T.Mesh(new T.SphereGeometry(.17, 16, 10), mat("#9aa495", .44, .25));
    hood.position.set(0, .7, .02); hood.scale.set(.82, .9, .82); player.add(hood);
    const visor = new T.Mesh(new T.BoxGeometry(.17, .045, .15), new T.MeshBasicMaterial({ color: "#d2bd7c" }));
    visor.position.set(0, .72, .16); player.add(visor);
    world.add(player);

    routeLine = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: "#d4bf87", transparent: true, opacity: .8 }));
    world.add(routeLine);

    const pipe = new T.Mesh(new T.CylinderGeometry(.04, .04, 1, 8), edgeMaterial);
    pipe.position.set(centerX, 2.25, centerZ);
    world.add(pipe);
    const overhead = new T.Mesh(new T.TorusGeometry(Math.max(level.width, level.height) * spacing * .48, .065, 8, 40), mat("#344245", .55, .52));
    overhead.position.set(centerX, 2.55, centerZ); overhead.rotation.x = Math.PI / 2; world.add(overhead);

    const size = Math.max(level.width * spacing, level.height * spacing) + 1;
    const viewHeight = size * 1.3;
    const aspect = Math.max(.8, canvas.clientWidth / Math.max(1, canvas.clientHeight));
    camera.left = -viewHeight * aspect / 2; camera.right = viewHeight * aspect / 2;
    camera.top = viewHeight / 2; camera.bottom = -viewHeight / 2;
    camera.position.set(size * .69, size * .98, size * .82);
    target.set(0, .1, 0); camera.lookAt(target); camera.updateProjectionMatrix();
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    renderer.setSize(rect.width, rect.height, false);
    if (currentLevelIndex >= 0) {
      const level = LEVELS[currentLevelIndex];
      const viewHeight = (Math.max(level.width * spacing, level.height * spacing) + 1) * 1.3;
      const aspect = rect.width / rect.height;
      camera.left = -viewHeight * aspect / 2; camera.right = viewHeight * aspect / 2;
      camera.top = viewHeight / 2; camera.bottom = -viewHeight / 2;
      camera.updateProjectionMatrix();
    }
  }

  function render(run) {
    const level = LEVELS[run.wave];
    if (currentLevelIndex !== run.wave) rebuild(level, run.wave);
    const playerPoint = toWorld(run.position);
    player.position.set(playerPoint.x, .08, playerPoint.z);
    for (const child of [...world.children]) if (child.userData.routePoint) {
      world.remove(child); child.geometry.dispose(); child.material.dispose();
    }
    const positions = [];
    for (const cell of run.route) {
      const p = toWorld(cell); positions.push(p.x, .15, p.z);
      const dot = new T.Mesh(new T.SphereGeometry(.045, 8, 6), amberMaterial);
      dot.position.set(p.x, .11, p.z); dot.userData.routePoint = true; world.add(dot);
    }
    routeLine.geometry.dispose();
    routeLine.geometry = new T.BufferGeometry();
    routeLine.geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    const scan = currentScan(run);
    const scanPoint = toWorld(scan);
    scanBeam.position.set(scanPoint.x, 1.35, scanPoint.z);
    scanRing.position.set(scanPoint.x, .14, scanPoint.z);
    drone.position.set(scanPoint.x, 2.65, scanPoint.z);
    const protectedList = protectedCells(run);
    const candidates = [...protectedList].filter((cell) => level.walls.includes(cell) === false);
    const shield = candidates.find((cell) => cell === run.position) ?? (run.shutters.length ? level.shutters[0].shield[run.shutters[0].orientation] : null);
    if (shield) {
      const shieldPoint = toWorld(shield);
      protectedRing.position.set(shieldPoint.x, .17, shieldPoint.z);
      protectedRing.visible = true;
    } else protectedRing.visible = false;
    if (louverGroup && run.shutters[0]) louverGroup.rotation.y = run.shutters[0].orientation ? Math.PI / 2 : 0;

    const legal = new Set(legalMoves(run));
    for (const mesh of cellMeshes) {
      const cell = mesh.userData.cell;
      const material = mesh.material;
      const isNext = cell === scan;
      const isRelay = level.relays.includes(cell) && !run.found.includes(cell);
      material.color.set(isNext ? "#59362e" : isRelay ? "#1c3736" : legal.has(cell) ? "#273337" : "#253033");
      material.emissive.set(isNext ? "#6c271d" : isRelay ? "#17463f" : "#070c0d");
      material.emissiveIntensity = isNext ? .65 : isRelay ? .35 : .1;
    }
    renderer.render(scene, camera);
  }

  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  canvas.addEventListener("pointerdown", (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(cellMeshes, false)[0];
    if (hit?.object.userData.cell) onCell(hit.object.userData.cell);
  }, { passive: true });

  if (typeof ResizeObserver === "function") {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
  } else window.addEventListener("resize", resize);
  resize();
  canvas.hidden = false;
  fallbackCanvas.hidden = true;
  return { render, resize, dispose() { resizeObserver?.disconnect(); floorMaterial.map?.dispose(); renderer.dispose(); }, fallback: false };
}

function buildFallback(canvas, onCell) {
  canvas.hidden = false;
  return {
    render(run) { drawFallback(canvas, run, onCell); },
    resize() {},
    dispose() {},
    fallback: true,
  };
}

export function createView(canvas, fallbackCanvas, onCell) {
  try {
    const view = buildThree(canvas, fallbackCanvas, onCell);
    canvas.dataset.renderer = "three";
    return view;
  } catch {
    canvas.hidden = true;
    fallbackCanvas.dataset.renderer = "flat";
    return buildFallback(fallbackCanvas, onCell);
  }
}
