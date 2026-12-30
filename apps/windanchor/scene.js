import * as T from "../vendor/three.module.min.js";

const palettes = [
  { stone: 0x756b57, top: 0x40544c, trim: 0xd0aa69, glow: 0x68bfb4, sky: 0x172631 },
  { stone: 0x5c6870, top: 0x43575b, trim: 0xd8b46e, glow: 0x71ccd1, sky: 0x1d2936 },
  { stone: 0x716157, top: 0x514b42, trim: 0xe0a66e, glow: 0xe18a66, sky: 0x2a2228 },
];
const mat = (color, roughness = 0.75, metalness = 0.08, extra = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
const box = (parent, x, y, z, w, h, d, material, bevel = 0) => {
  const geometry = bevel ? new T.BoxGeometry(w, h, d, 1, 1, 1) : new T.BoxGeometry(w, h, d);
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};
const cylinder = (parent, x, y, z, r1, r2, h, material, sides = 12) => {
  const mesh = new T.Mesh(new T.CylinderGeometry(r1, r2, h, sides), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};
const sphere = (parent, x, y, z, r, material, segments = 12) => {
  const mesh = new T.Mesh(new T.SphereGeometry(r, segments, Math.max(6, segments >> 1)), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};

function terrainTexture(base, light) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = `#${base.toString(16).padStart(6, "0")}`;
  ctx.fillRect(0, 0, 256, 256);
  let seed = base + 8801;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 880; i++) {
    const value = rnd();
    const x = rnd() * 256, y = rnd() * 256, r = 1 + rnd() * 8;
    ctx.globalAlpha = 0.035 + value * 0.1;
    ctx.fillStyle = value > 0.45 ? `#${light.toString(16).padStart(6, "0")}` : "#0b1217";
    ctx.beginPath();
    ctx.ellipse(x, y, r * (0.5 + rnd()), r * (0.35 + rnd() * 0.6), rnd() * 3.14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = "#d6bf9168";
  ctx.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    const x = 16 + i * 38;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 22, 256);
    ctx.stroke();
  }
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(2.6, 2.6);
  texture.anisotropy = 4;
  return texture;
}

function island(parent, radius, theme, seed, elevation = 0) {
  const root = group(parent, 0, elevation, 0);
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const shape = new T.Shape();
  const count = 22;
  const points = [];
  for (let i = 0; i < count; i++) {
    const a = i / count * Math.PI * 2;
    const r = radius * (0.87 + rng() * 0.19);
    points.push([Math.cos(a) * r, Math.sin(a) * r * 0.84]);
  }
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  const ground = new T.Mesh(new T.ShapeGeometry(shape, 1), mat(0xffffff, 0.94, 0.02, { map: terrainTexture(theme.top, theme.trim) }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);
  const cliff = new T.Mesh(new T.CylinderGeometry(radius * 0.77, radius * 0.92, 1.35, 22, 1), mat(theme.stone, 0.88, 0.09));
  cliff.position.y = -0.8;
  cliff.receiveShadow = cliff.castShadow = true;
  root.add(cliff);
  const rim = new T.Mesh(new T.TorusGeometry(radius * 0.82, 0.075, 6, 60), mat(theme.trim, 0.46, 0.42, { emissive: theme.trim, emissiveIntensity: 0.12 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.03;
  root.add(rim);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const r = radius * (0.66 + rng() * 0.11);
    const boulder = new T.Mesh(new T.DodecahedronGeometry(0.55 + rng() * 0.55, 0), mat(i % 3 ? theme.stone : theme.trim, 0.9, 0.06));
    boulder.position.set(Math.cos(a) * r, -0.22 + rng() * 0.18, Math.sin(a) * r * 0.84);
    boulder.rotation.set(rng() * 1.2, rng() * 2.8, rng() * 1.4);
    boulder.castShadow = boulder.receiveShadow = true;
    root.add(boulder);
  }
  return root;
}

function signalTower(parent, theme) {
  const tower = group(parent, 0, 0, 0);
  const dark = mat(0x252e32, 0.56, 0.56);
  const bronze = mat(theme.trim, 0.4, 0.6);
  const glowMat = mat(theme.glow, 0.3, 0.28, { emissive: theme.glow, emissiveIntensity: 1.6 });
  cylinder(tower, 0, 0.17, 0, 1.55, 1.6, 0.34, dark, 12);
  cylinder(tower, 0, 0.38, 0, 0.96, 1.3, 0.27, bronze, 10);
  cylinder(tower, 0, 1.15, 0, 0.34, 0.52, 1.25, dark, 9);
  cylinder(tower, 0, 1.78, 0, 0.5, 0.5, 0.12, bronze, 10);
  sphere(tower, 0, 2.25, 0, 0.34, glowMat, 14);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const x = Math.cos(a), z = Math.sin(a);
    const beam = box(tower, x * 1.75, 0.18, z * 1.75, 2.05, 0.12, 0.21, dark);
    beam.rotation.y = -a;
    cylinder(tower, x * 2.72, 0.27, z * 2.72, 0.13, 0.16, 0.38, bronze, 8);
    sphere(tower, x * 2.72, 0.54, z * 2.72, 0.11, glowMat, 8);
  }
  const ring = new T.Mesh(new T.TorusGeometry(2.55, 0.04, 7, 96), mat(theme.glow, 0.32, 0.28, { emissive: theme.glow, emissiveIntensity: 0.65 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.32;
  tower.add(ring);
  tower.userData.beaconGlow = glowMat;
  return tower;
}

function windSail(parent, x, z, theme, angle) {
  const root = group(parent, x, 0, z);
  root.rotation.y = angle;
  const steel = mat(0x485259, 0.5, 0.55);
  const glowMat = mat(theme.glow, 0.35, 0.35, { emissive: theme.glow, emissiveIntensity: 0.7 });
  cylinder(root, 0, 1.12, 0, 0.14, 0.2, 2.2, steel, 8);
  const rotor = group(root, 0, 2.25, 0);
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    const blade = box(rotor, Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0, 1.9, 0.22, 0.11, glowMat);
    blade.rotation.z = a;
  }
  sphere(rotor, 0, 0, 0.1, 0.24, steel, 8);
  root.userData.rotor = rotor;
  return root;
}

function character(theme) {
  const root = new T.Group();
  const armor = mat(0x53686e, 0.4, 0.34);
  const gold = mat(0xb98e54, 0.4, 0.43);
  const cloth = mat(0x26343a, 0.86, 0.05);
  const face = mat(0x20252a, 0.4, 0.35, { emissive: theme.glow, emissiveIntensity: 0.18 });
  const torso = new T.Mesh(new T.CylinderGeometry(0.34, 0.45, 1.0, 8), armor);
  torso.position.y = 1.05;
  torso.castShadow = true;
  root.add(torso);
  const chest = box(root, 0, 1.12, 0.15, 0.58, 0.52, 0.3, gold);
  chest.rotation.x = -0.06;
  const helmet = new T.Mesh(new T.SphereGeometry(0.34, 12, 9), armor);
  helmet.position.set(0, 1.82, 0.03);
  helmet.scale.set(0.94, 1.08, 1.08);
  helmet.castShadow = true;
  root.add(helmet);
  const visor = box(root, 0, 1.86, 0.31, 0.44, 0.12, 0.08, face);
  const capeGeo = new T.BufferGeometry();
  capeGeo.setAttribute("position", new T.Float32BufferAttribute([-.23,1.4,-.16,.23,1.4,-.16,-.38,.15,-.36,.38,.15,-.36,-.38,.15,-.36,.1,.06,-.4,.23,1.4,-.16,.1,.06,-.4,.38,.15,-.36],3));
  capeGeo.setIndex([0,1,2,1,3,2,4,5,6,6,5,7]);
  capeGeo.computeVertexNormals();
  const cape = new T.Mesh(capeGeo, cloth);
  cape.material.side = T.DoubleSide;
  cape.castShadow = true;
  root.add(cape);
  const backplate=box(root,0,1.2,-.22,.49,.6,.12,armor);
  const backMark=box(root,0,1.21,-.31,.085,.48,.025,mat(theme.glow,.32,.32,{emissive:theme.glow,emissiveIntensity:.85}));
  const shoulderLeft=box(root,-.41,1.42,-.01,.35,.22,.4,gold);
  shoulderLeft.rotation.z=-.14;
  const shoulderRight=box(root,.41,1.42,-.01,.35,.22,.4,gold);
  shoulderRight.rotation.z=.14;
  const limbs = [];
  for (const side of [-1,1]) {
    const arm = cylinder(root, side * 0.43, 1.05, 0.04, 0.12, 0.17, 0.65, armor, 7);
    arm.rotation.z = side * -0.2;
    const leg = cylinder(root, side * 0.2, 0.29, 0, 0.16, 0.21, 0.58, cloth, 7);
    limbs.push(leg);
    const knee = sphere(root, side * 0.2, 0.12, 0.08, 0.16, gold, 8);
    knee.scale.set(1, 0.7, 1.25);
  }
  const bow = group(root, 0.38, 1.18, 0.4);
  const stock = box(bow, 0, 0, 0, 0.16, 0.18, 1.05, mat(0x9a7951,0.37,0.55));
  const grip = box(bow, 0, -0.18, -0.19, 0.13, 0.3, 0.16, armor);
  const edge = cylinder(bow, 0, 0.03, 0.58, 0.045, 0.045, 0.28, gold, 7);
  edge.rotation.x = Math.PI / 2;
  const string = new T.Mesh(new T.TorusGeometry(0.25,0.018,5,28,Math.PI),mat(theme.glow,0.3,0.2,{emissive:theme.glow,emissiveIntensity:1.1}));
  string.rotation.y = Math.PI / 2;
  string.position.z = 0.1;
  bow.add(string);
  root.userData.limbs = limbs;
  root.userData.bow = bow;
  root.userData.visor = visor;
  root.userData.theme = theme;
  return root;
}

function enemyModel(kind, theme) {
  const root = new T.Group();
  const bodyMat = mat(kind === "bulwark" ? 0x5d444b : kind === "glider" ? 0x695368 : 0x4b5360, 0.47, 0.48);
  const edge = mat(kind === "bulwark" ? 0xc0796e : 0x9686ac, 0.38, 0.58);
  const core = mat(0xe28b75, 0.32, 0.28, { emissive: 0xa5323d, emissiveIntensity: 1.05 });
  if (kind === "bulwark") {
    const hull = new T.Mesh(new T.DodecahedronGeometry(0.88, 0), bodyMat);
    hull.scale.set(1.15, 1, 0.93);
    hull.castShadow = true;
    root.add(hull);
    for (const side of [-1,1]) {
      const plate = box(root, side * 0.78, 0.03, 0.03, 0.45, 0.68, 0.24, edge);
      plate.rotation.z = side * 0.16;
      const horn = new T.Mesh(new T.ConeGeometry(0.18,0.66,6),edge);
      horn.position.set(side * 0.47,0.58,-0.12);
      horn.rotation.z = side * -0.67;
      root.add(horn);
    }
  } else {
    const hull = new T.Mesh(new T.OctahedronGeometry(kind === "glider" ? 0.72 : 0.58, 0), bodyMat);
    hull.scale.set(0.78, 0.68, 1.28);
    hull.castShadow = true;
    root.add(hull);
    for (const side of [-1,1]) {
      const wing = new T.Mesh(new T.ConeGeometry(kind === "glider" ? 0.14 : 0.11, kind === "glider" ? 1.6 : 0.95, 4), edge);
      wing.position.set(side * 0.55,0.02,-0.07);
      wing.rotation.z = side * Math.PI / 2;
      wing.rotation.x = Math.PI / 2;
      root.add(wing);
    }
  }
  root.userData.core = sphere(root,0,0.04,0.47,kind === "bulwark" ? 0.24 : 0.18,core,10);
  const warning=new T.Mesh(new T.TorusGeometry(kind==="bulwark"?1.18:.92,.035,6,32),new T.MeshStandardMaterial({color:0xe48a68,emissive:0xa63b34,emissiveIntensity:.62,transparent:true,opacity:.76,roughness:.42,metalness:.1,depthWrite:false}));
  warning.rotation.x=Math.PI/2;
  warning.position.y=-.18;
  warning.visible=false;
  root.add(warning);
  root.userData.warning=warning;
  return root;
}

function wingModel(theme) {
  const root = new T.Group();
  const shell = mat(0x3f6269, 0.42, 0.6);
  const gold = mat(theme.trim, 0.39, 0.58);
  const glow = mat(theme.glow, 0.28, 0.32, { emissive: theme.glow, emissiveIntensity: 1.15 });
  const body = new T.Mesh(new T.ConeGeometry(0.32,1.25,6),shell);
  body.rotation.x = Math.PI / 2;
  body.castShadow = true;
  root.add(body);
  for (const side of [-1,1]) {
    const sail = new T.Mesh(new T.ConeGeometry(0.15,0.92,4),gold);
    sail.rotation.set(Math.PI/2,0,side*Math.PI/2);
    sail.position.set(side*0.48,0,-0.06);
    root.add(sail);
  }
  sphere(root,0,0,0.47,0.12,glow,8);
  root.userData.glow = glow;
  return root;
}

export function createView(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.55));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  const scene = new T.Scene();
  scene.background = new T.Color(palettes[0].sky);
  scene.fog = new T.FogExp2(palettes[0].sky, 0.012);
  scene.add(new T.HemisphereLight(0xc6dfeb,0x2d3032,1.28));
  const sun = new T.DirectionalLight(0xffdab1,2.35);
  sun.position.set(-12,21,10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536,1536);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -24;
  sun.shadow.camera.right = sun.shadow.camera.top = 24;
  sun.shadow.bias = -0.00045;
  scene.add(sun);
  const fill = new T.DirectionalLight(0x80b6cd,0.7);
  fill.position.set(11,8,-9);
  scene.add(fill);
  const water = new T.Mesh(new T.PlaneGeometry(300,300),mat(0x172530,0.28,0.34,{emissive:0x10202a,emissiveIntensity:.3}));
  water.rotation.x = -Math.PI/2;
  water.position.y = -5.2;
  scene.add(water);
  const starsGeometry = new T.BufferGeometry();
  const stars = [];
  let seed = 7781;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 220; i++) stars.push((rnd()-.5)*190, 24+rnd()*48, (rnd()-.5)*150);
  starsGeometry.setAttribute("position",new T.Float32BufferAttribute(stars,3));
  scene.add(new T.Points(starsGeometry,new T.PointsMaterial({color:0xc8d7d1,size:.12,transparent:true,opacity:.75,sizeAttenuation:true})));
  const camera = new T.PerspectiveCamera(49,1,0.1,160);
  const raycaster = new T.Raycaster();
  const plane = new T.Plane(new T.Vector3(0,1,0),0);
  const arenaRoot = new T.Group();
  scene.add(arenaRoot);
  let islandIndex = -1;
  let currentTheme = palettes[0];
  let towers = [];
  let sails = [];
  let hero = character(currentTheme);
  scene.add(hero);
  const shadow = new T.Mesh(new T.CircleGeometry(0.94,20),new T.MeshBasicMaterial({color:0x081016,transparent:true,opacity:.38,depthWrite:false}));
  shadow.rotation.x = -Math.PI/2;
  scene.add(shadow);
  const wingRoots = [];
  const wingBeams = [];
  for(let i=0;i<4;i++) {
    const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),new T.LineBasicMaterial({color:0xd5e4c9,transparent:true,opacity:.88}));
    line.visible=false;
    scene.add(line);
    wingBeams.push(line);
  }
  const enemyRoots = new Map();
  const lootRoots = new Map();
  const beam = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),new T.LineBasicMaterial({color:0xeed59e,transparent:true,opacity:.96}));
  beam.visible = false;
  scene.add(beam);
  const hazard = new T.Mesh(new T.PlaneGeometry(2.8,28),new T.MeshBasicMaterial({color:0xe4b56e,transparent:true,opacity:.18,side:T.DoubleSide,depthWrite:false}));
  hazard.rotation.x = -Math.PI/2;
  hazard.position.y = 0.065;
  hazard.visible = false;
  scene.add(hazard);

  function buildArena(index) {
    while (arenaRoot.children.length) {
      const child = arenaRoot.children.pop();
      child.parent = null;
      child.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
        }
      });
    }
    currentTheme = palettes[index % palettes.length];
    scene.background.setHex(currentTheme.sky);
    scene.fog.color.setHex(currentTheme.sky);
    island(arenaRoot,13.2,currentTheme,550+index*91,0);
    // Two linked satellite isles frame the playable platform and keep the archipelago readable.
    const satelliteTheme = palettes[(index+1)%palettes.length];
    const left = group(arenaRoot,-25,-1.6,-13);
    island(left,7.3,satelliteTheme,900+index*37,0);
    const right = group(arenaRoot,24,-2.5,17);
    island(right,6.1,palettes[(index+2)%palettes.length],1300+index*53,0);
    const bridge = mat(0x525a5b,.56,.4);
    const brass = mat(currentTheme.trim,.42,.54,{emissive:currentTheme.trim,emissiveIntensity:.16});
    const span1 = box(arenaRoot,-14.1,-.25,-6.4,9.5,.4,2.3,bridge);
    span1.rotation.y = -.45;
    const span2 = box(arenaRoot,14.8,-.55,8.5,9.1,.38,2.2,bridge);
    span2.rotation.y = .5;
    for (const [x,z,rot] of [[-10.2,-4.7,-.45],[10.8,6.4,.5]]) {
      const rail = box(arenaRoot,x,.01,z,7.5,.07,.11,brass);
      rail.rotation.y = rot;
    }
    const beacon = signalTower(arenaRoot,currentTheme);
    towers = [beacon];
    sails = [
      windSail(arenaRoot,-8.1,4.8,currentTheme,.4+index*.21),
      windSail(arenaRoot,8.3,-4.9,currentTheme,1.1+index*.18),
      windSail(arenaRoot,-2.3,-8.3,currentTheme,-.5+index*.15),
    ];
    const landmarkMetal=mat(index===2?0x694c40:0x303d42,.5,.58);
    const landmarkStone=mat(index===1?0x5a7374:currentTheme.stone,.72,.18);
    if(index===0) {
      // Fog island: paired beacon arches give the first approach a distinct frame.
      for(const side of [-1,1]) {
        const x=side*5.4;
        cylinder(arenaRoot,x,.92,-5.6,.22,.34,1.84,landmarkMetal,8);
        const cap=box(arenaRoot,x,1.94,-5.6,.76,.22,.76,mat(currentTheme.trim,.4,.54));
        cap.rotation.y=.2*side;
        sphere(arenaRoot,x,2.25,-5.6,.16,mat(currentTheme.glow,.3,.3,{emissive:currentTheme.glow,emissiveIntensity:.8}),8);
      }
      const arch=new T.Mesh(new T.TorusGeometry(4.9,.11,7,48,Math.PI),mat(currentTheme.trim,.42,.6));
      arch.position.set(0,.22,-5.6); arch.rotation.set(Math.PI/2,0,Math.PI); arenaRoot.add(arch);
    } else if(index===1) {
      // Wind ridge: uneven slate needles and floating brass collars.
      for(let i=0;i<5;i++) {
        const x=-7.3+i*3.65, z=-6.2-(i%2)*1.35;
        const spire=new T.Mesh(new T.ConeGeometry(.48+(i%2)*.16,2.7+(i%3)*.7,5),landmarkStone);
        spire.position.set(x,1.2,z); spire.rotation.z=(i%2?1:-1)*.12; spire.castShadow=true; arenaRoot.add(spire);
        const collar=new T.Mesh(new T.TorusGeometry(.74,.045,6,28),mat(currentTheme.trim,.34,.62,{emissive:currentTheme.trim,emissiveIntensity:.12}));
        collar.position.set(x,1.12,z); collar.rotation.x=Math.PI/2; arenaRoot.add(collar);
      }
    } else {
      // Foundry isle: broken furnace housings and exposed feed pipes.
      for(const side of [-1,1]) {
        const x=side*5.8;
        cylinder(arenaRoot,x,.72,-5.1,1.05,1.26,1.44,landmarkStone,7);
        cylinder(arenaRoot,x,1.5,-5.1,.68,.82,.24,landmarkMetal,8);
        const vent=new T.Mesh(new T.TorusGeometry(.48,.09,7,28),mat(currentTheme.glow,.34,.34,{emissive:currentTheme.glow,emissiveIntensity:.72}));
        vent.position.set(x,1.64,-5.1); vent.rotation.x=Math.PI/2; arenaRoot.add(vent);
        const pipe=cylinder(arenaRoot,x-side*1.55,.48,-4.5,.11,.11,1.9,landmarkMetal,7);
        pipe.rotation.z=side*.78;
      }
    }
    const rockMat = mat(currentTheme.stone,.91,.06);
    const edgeMat = mat(currentTheme.trim,.48,.43);
    for (let i=0;i<11;i++) {
      const a=i*2.399963+index*.47;
      const r=7.2+(i%3)*1.4;
      const rock=new T.Mesh(new T.DodecahedronGeometry(.48+(i%4)*.12,0),i%4?rockMat:edgeMat);
      rock.position.set(Math.cos(a)*r,.24,Math.sin(a)*r*.83);
      rock.scale.set(1.2,.7,.9);
      rock.rotation.set(i*.31,i*.74,i*.23);
      rock.castShadow=rock.receiveShadow=true;
      arenaRoot.add(rock);
    }
    const glyphMat = new T.MeshStandardMaterial({color:currentTheme.glow,emissive:currentTheme.glow,emissiveIntensity:.55,roughness:.4,metalness:.25});
    for (let i=0;i<7;i++) {
      const a=i/7*Math.PI*2;
      const marker=new T.Mesh(new T.TorusGeometry(.32,.045,5,20),glyphMat);
      marker.position.set(Math.cos(a)*5.4,.22,Math.sin(a)*4.6);
      marker.rotation.x=Math.PI/2;
      marker.rotation.z=a;
      arenaRoot.add(marker);
      const post=cylinder(arenaRoot,Math.cos(a)*5.4,.38,Math.sin(a)*4.6,.1,.16,.74,brass,6);
      post.rotation.z=Math.cos(a)*.16;
    }
    for (const wing of wingRoots) scene.remove(wing);
    wingRoots.length=0;
    for (let i=0;i<4;i++) {
      const model=wingModel(currentTheme);
      scene.add(model);
      wingRoots.push(model);
    }
  }

  function ensureModels(s) {
    for (const d of s.enemies) {
      if (!enemyRoots.has(d.id)) {
        const model=enemyModel(d.kind,currentTheme);
        scene.add(model);
        enemyRoots.set(d.id,model);
      }
    }
    for (const [id,model] of enemyRoots) {
      const state=s.enemies.find((d)=>d.id===id);
      model.visible=!!state&&state.hp>0;
    }
    for (const d of s.drops) {
      if (!lootRoots.has(d.id)) {
        const model=new T.Group();
        const color=d.kind==="alloy"?currentTheme.trim:currentTheme.glow;
        const body=new T.Mesh(new T.OctahedronGeometry(.32,0),mat(color,.35,.42,{emissive:color,emissiveIntensity:.55}));
        body.castShadow=true;
        model.add(body);
        const halo=new T.Mesh(new T.TorusGeometry(.47,.025,5,32),mat(color,.35,.28,{emissive:color,emissiveIntensity:.7}));
        halo.rotation.x=Math.PI/2;
        halo.position.y=-.1;
        model.add(halo);
        scene.add(model);
        lootRoots.set(d.id,model);
      }
    }
    for (const [id,model] of lootRoots) {
      const state=s.drops.find((d)=>d.id===id);
      model.visible=!!state;
    }
  }

  function resize() {
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  function aimPoint(clientX,clientY) {
    const rect=canvas.getBoundingClientRect();
    const p=new T.Vector2((clientX-rect.left)/rect.width*2-1,-((clientY-rect.top)/rect.height)*2+1);
    raycaster.setFromCamera(p,camera);
    const out=new T.Vector3();
    return raycaster.ray.intersectPlane(plane,out)?{x:out.x,z:out.z}:null;
  }

  function draw(s, aim, now) {
    if (s.island!==islandIndex) { islandIndex=s.island; buildArena(islandIndex); }
    const actor=s.actor;
    const dirX=Math.sin(actor.yaw),dirZ=Math.cos(actor.yaw);
    const want=new T.Vector3(actor.x-dirX*6.5-1.05,4.45,actor.z-dirZ*6.5+2.3);
    camera.position.lerp(want,.22);
    camera.lookAt(actor.x+dirX*2.8,1.05,actor.z+dirZ*2.8);
    hero.position.set(actor.x,0,actor.z);
    hero.rotation.y=actor.yaw;
    const speed=Math.hypot(actor.vx,actor.vz);
    const swing=Math.sin(now*.012)*Math.min(.42,speed*.07);
    hero.userData.limbs[0].rotation.x=swing;
    hero.userData.limbs[1].rotation.x=-swing;
    hero.userData.bow.rotation.x=actor.heat*.1;
    hero.userData.visor.material.emissiveIntensity=actor.invuln>0?1.2:.22;
    shadow.position.set(actor.x,.04,actor.z);
    shadow.material.opacity=.4-Math.min(.16,speed*.018);
    for (const sail of sails) sail.userData.rotor.rotation.z=now*.0008*(s.island===1?1.55:1);
    const activeColor=s.hp<3?0xf07362:currentTheme.glow;
    towers[0].userData.beaconGlow.emissive.setHex(activeColor);
    ensureModels(s);
    for (const d of s.enemies) {
      const model=enemyRoots.get(d.id);
      model.position.set(d.x,d.kind==="glider"?2.05+Math.sin(now*.005+d.id)*.13:.82,d.z);
      model.rotation.y=Math.atan2(-d.x,-d.z);
      model.rotation.z=d.knock>.05?Math.sin(now*.03)*.12:0;
      if(model.userData.core) model.userData.core.material.emissiveIntensity=d.flash>0?2.8:1.05;
      model.userData.warning.visible=d.windup>0;
      if(d.windup>0) model.userData.warning.material.opacity=.54+Math.sin(now*.025)*.2;
      const scale=d.kind==="bulwark"?1.42:d.kind==="glider"?1.48:1.58;
      model.scale.setScalar(d.flash>0?scale*1.08:scale);
    }
    for (const d of s.drops) {
      const model=lootRoots.get(d.id);
      model.position.set(d.x,.55+Math.sin(now*.004+d.id)*.08,d.z);
      model.rotation.y=now*.0008+d.id;
    }
    for (let i=0;i<wingRoots.length;i++) {
      const model=wingRoots[i];
      const wing=s.wings[i];
      model.visible=!!wing;
      if (!wing) continue;
      model.position.set(wing.x,.72+Math.sin(now*.005+i)*.08,wing.z);
      const target=s.mode==="focus"?s.enemies.find((e)=>e.id===s.targetId):s.enemies.reduce((best,e)=>!best||Math.hypot(e.x,e.z)<Math.hypot(best.x,best.z)?e:best,null);
      if(target) model.rotation.y=Math.atan2(target.x-wing.x,target.z-wing.z);
      model.userData.glow.emissiveIntensity=wing.flash>0?2.4:.85;
      const tracer=wingBeams[i];
      tracer.visible=!!target&&wing.flash>0;
      if(tracer.visible) tracer.geometry.setFromPoints([new T.Vector3(wing.x,.72,wing.z),new T.Vector3(target.x,.45,target.z)]);
    }
    for(let i=s.wings.length;i<wingBeams.length;i++) wingBeams[i].visible=false;
    const h=s.hazard;
    hazard.visible=h.stage!=="idle";
    if(hazard.userData.axis!==h.axis) {
      hazard.geometry.dispose();
      hazard.geometry=new T.PlaneGeometry(h.axis==="x"?2.8:28,h.axis==="x"?28:2.8);
      hazard.userData.axis=h.axis;
    }
    if(h.axis==="x") { hazard.position.x=h.offset; hazard.position.z=0; }
    else { hazard.position.x=0; hazard.position.z=h.offset; }
    hazard.rotation.set(-Math.PI/2,0,0);
    hazard.material.color.setHex(h.stage==="active"?0xe27763:currentTheme.trim);
    hazard.material.opacity=h.stage==="active"?.28:.12;
    const target=aim||{x:actor.x+dirX*18,z:actor.z+dirZ*18};
    const shotHot=actor.shotFlash>0;
    beam.visible=shotHot;
    if(beam.visible){beam.geometry.setFromPoints([new T.Vector3(actor.x,1.45,actor.z),new T.Vector3(target.x,.42,target.z)]);}
    renderer.render(scene,camera);
  }
  function dispose() {
    observer.disconnect();
    renderer.dispose();
  }
  return { draw, aimPoint, resize, dispose };
}
