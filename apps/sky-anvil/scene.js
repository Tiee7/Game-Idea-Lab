import * as T from "../vendor/three.module.min.js";
import { ISLANDS } from "./game.js";

const SCALE = 0.95;
const world = ({ x, y }) => new T.Vector3((x - 3) * SCALE, 0, (y - 3) * SCALE);
const M = {
  base: new T.MeshStandardMaterial({ color: "#3f505a", roughness: 0.94, metalness: 0.08 }),
  rock: new T.MeshStandardMaterial({ color: "#475761", roughness: 0.92, metalness: 0.12 }),
  trim: new T.MeshStandardMaterial({ color: "#bba36f", roughness: 0.46, metalness: 0.62 }),
  dark: new T.MeshStandardMaterial({ color: "#1a2730", roughness: 0.72, metalness: 0.36 }),
  iron: new T.MeshStandardMaterial({ color: "#77868b", roughness: 0.39, metalness: 0.72 }),
  enemy: new T.MeshStandardMaterial({ color: "#a76264", roughness: 0.45, metalness: 0.22, emissive: "#54222e", emissiveIntensity: 0.8 }),
  enemyGlow: new T.MeshStandardMaterial({ color: "#f29a7e", roughness: 0.24, metalness: 0.24, emissive: "#9c3a3b", emissiveIntensity: 1.6 }),
  warning: new T.MeshBasicMaterial({ color: "#ed786c", transparent: true, opacity: 0.72, side: T.DoubleSide }),
  node: new T.MeshStandardMaterial({ color: "#86e5d0", roughness: 0.25, metalness: 0.28, emissive: "#287e70", emissiveIntensity: 1.7 }),
  nodeSpent: new T.MeshStandardMaterial({ color: "#74858b", roughness: 0.58, metalness: 0.48 }),
  exit: new T.MeshStandardMaterial({ color: "#e7c780", roughness: 0.25, metalness: 0.36, emissive: "#926e35", emissiveIntensity: 1.45 }),
  safe: new T.MeshBasicMaterial({ color: "#a0e4cd", transparent: true, opacity: 0.31, side: T.DoubleSide }),
  hull: new T.MeshStandardMaterial({ color: "#66828b", roughness: 0.56, metalness: 0.48 }),
  pale: new T.MeshStandardMaterial({ color: "#e4dec9", roughness: 0.44, metalness: 0.22 }),
};
const G = {
  cube: new T.BoxGeometry(1, 1, 1),
  tile: new T.BoxGeometry(0.91, 0.16, 0.91),
  sphere: new T.SphereGeometry(1, 16, 12),
  small: new T.SphereGeometry(0.18, 12, 9),
  octa: new T.OctahedronGeometry(0.42, 0),
  crystal: new T.CylinderGeometry(0.13, 0.27, 0.84, 6),
  cylinder: new T.CylinderGeometry(0.34, 0.4, 0.2, 12),
  cone: new T.ConeGeometry(0.22, 0.44, 8),
  ring: new T.TorusGeometry(0.37, 0.035, 8, 30),
  beam: new T.CylinderGeometry(0.045, 0.045, 1, 6),
};
const colors = ["#63898b", "#718ba4", "#9b795b"];
function mesh(parent, geometry, material, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) {
  const out = new T.Mesh(geometry, material);
  out.position.set(x, y, z); out.scale.set(sx, sy, sz); out.rotation.y = ry;
  out.castShadow = true; out.receiveShadow = true; parent.add(out); return out;
}
function box(parent, x, y, z, sx, sy, sz, material, ry = 0) { return mesh(parent, G.cube, material, x, y, z, sx, sy, sz, ry); }
function flatRing(parent, x, y, z, radius, material) {
  const out = mesh(parent, G.ring, material, x, y, z, radius / 0.37, radius / 0.37, radius / 0.37);
  out.rotation.x = Math.PI / 2; return out;
}

function makeRockTexture() {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d"); ctx.fillStyle = "#a8a99c"; ctx.fillRect(0, 0, 256, 256);
  let seed = 7831;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 280; i++) {
    const c = rand() > 0.5 ? 245 : 15; const alpha = 0.018 + rand() * 0.085;
    ctx.fillStyle = `rgba(${c},${c},${c},${alpha})`;
    const x = rand() * 256; const y = rand() * 256; const w = 2 + rand() * 30; const h = 2 + rand() * 9;
    ctx.beginPath(); ctx.ellipse(x, y, w, h, rand() * 1.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "rgba(30,43,49,.2)"; ctx.lineWidth = 2;
  for (let y = 14; y < 256; y += 43) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y - 9); ctx.stroke(); }
  const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.wrapS = map.wrapT = T.RepeatWrapping; return map;
}

function figure(parent, unit, active, heroMaterial) {
  const pos = world(unit); const root = new T.Group(); root.position.set(pos.x, 0.12, pos.z); parent.add(root);
  flatRing(root, 0, 0.1, 0, active ? 0.46 : 0.35, active ? M.trim : heroMaterial);
  mesh(root, G.cylinder, M.dark, 0, 0.17, 0);
  mesh(root, G.sphere, heroMaterial, 0, 0.53, 0, 0.31, 0.37, 0.24);
  mesh(root, G.octa, heroMaterial, 0, 0.95, 0.01, 0.37, 0.46, 0.34);
  mesh(root, G.small, M.pale, 0, 0.93, 0.29, 0.56, 0.56, 0.56);
  box(root, -0.18, 0.48, -0.12, 0.23, 0.47, 0.1, active ? M.trim : M.dark, -0.18);
  if (unit.id === "orin") {
    mesh(root, G.crystal, M.trim, 0.28, 0.57, -0.03, 0.42, 0.92, 0.42, -0.55);
  } else if (unit.id === "yara") {
    box(root, 0.28, 0.68, 0, 0.42, 0.1, 0.1, M.pale, Math.PI / 6);
  } else if (unit.id === "tor") {
    box(root, -0.27, 0.55, 0.05, 0.12, 0.5, 0.38, M.trim);
  }
  if (unit.hp <= 0) root.rotation.z = Math.PI / 2;
  return root;
}

function enemyModel(parent, enemy) {
  const p = world(enemy); const root = new T.Group(); root.position.set(p.x, 0.12, p.z); parent.add(root);
  const boss = enemy.kind === "breaker"; const turret = enemy.kind === "sentry";
  flatRing(root, 0, 0.08, 0, boss ? 0.54 : 0.39, enemy.flash > 0 ? M.pale : enemy.windup > 0 ? M.enemyGlow : M.trim);
  mesh(root, G.cylinder, M.dark, 0, 0.19, 0, boss ? 0.57 : 0.42, 1, boss ? 0.57 : 0.42);
  if (turret) {
    mesh(root, G.octa, enemy.flash > 0 ? M.pale : M.enemy, 0, 0.65, 0, 0.56, 0.48, 0.56);
    mesh(root, G.cone, M.enemyGlow, 0.37, 0.66, 0, 0.6, 1.4, 0.6, -Math.PI / 2);
    mesh(root, G.small, M.enemyGlow, 0, 0.87, 0.12, 0.7, 0.7, 0.7);
  } else {
    mesh(root, G.sphere, enemy.flash > 0 ? M.pale : M.enemy, 0, boss ? 0.77 : 0.57, 0, boss ? 0.46 : 0.31, boss ? 0.51 : 0.36, boss ? 0.4 : 0.28);
    mesh(root, G.octa, M.enemyGlow, 0, boss ? 1.2 : 0.84, 0.05, boss ? 0.28 : 0.16, boss ? 0.34 : 0.2, boss ? 0.26 : 0.15);
    box(root, -0.23, 0.52, 0.02, 0.17, boss ? 0.67 : 0.4, 0.13, M.enemyGlow, -0.35);
    box(root, 0.21, 0.49, 0.02, 0.16, boss ? 0.56 : 0.33, 0.12, M.enemy, 0.34);
  }
  const width = boss ? 0.75 : 0.5; const y = boss ? 1.64 : 1.2;
  box(root, 0, y, 0, width, 0.055, 0.07, M.dark);
  box(root, -width * (1 - enemy.hp / enemy.maxHp) / 2, y + 0.008, 0.05, width * enemy.hp / enemy.maxHp, 0.06, 0.04, M.enemyGlow);
}

function structure(parent, islandIndex) {
  const p = ISLANDS[islandIndex]; const root = new T.Group(); root.position.set(0, -0.5, 0); parent.add(root);
  const tint = new T.MeshStandardMaterial({ color: colors[islandIndex], roughness: 0.88, metalness: 0.1, map: M.base.map });
  const base = new T.Mesh(new T.CylinderGeometry(4.75, 3.7, 0.7, 7, 2), tint); base.scale.z = 0.94; base.receiveShadow = true; root.add(base);
  const lower = new T.Mesh(new T.ConeGeometry(3.75, 1.35, 7, 2), M.rock); lower.rotation.y = Math.PI / 7; lower.position.y = -0.84; lower.scale.z = 0.9; lower.castShadow = true; root.add(lower);
  for (const [x, y, z, s] of [[-3,-.7,0,.9],[3,-.85,1,.7],[0,-.95,-3,.8],[-1,-1,3,.6],[2,-1.08,-2,.5]]) {
    const shard = mesh(root, G.octa, M.rock, x, y, z, s * 0.75, s * 1.7, s * 0.72, Math.PI / 7);
    shard.rotation.x = 0.24;
  }
  // Short brass seams make the sky plate read as a worked, built platform.
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7;
    const x = Math.cos(a) * 4.25; const z = Math.sin(a) * 4.05;
    box(root, x, -0.03, z, 0.36, 0.11, 0.12, M.trim, -a);
  }
}

function buildWorld(scene) {
  scene.add(new T.HemisphereLight("#d5e0dc", "#303942", 2.8));
  const key = new T.DirectionalLight("#ffe2b2", 4.0); key.position.set(-5, 10, -6); key.castShadow = true;
  key.shadow.mapSize.set(1024,1024); key.shadow.camera.left=-9; key.shadow.camera.right=9; key.shadow.camera.top=9; key.shadow.camera.bottom=-9; scene.add(key);
  const fill = new T.PointLight("#6bd4d0", 24, 14, 2); fill.position.set(-2,4,3); scene.add(fill);
  const gold = new T.PointLight("#e6a46d", 18, 16, 2); gold.position.set(4,3,-4); scene.add(gold);
  M.base.map = makeRockTexture(); M.base.needsUpdate = true;
  const backdrop = new T.Mesh(new T.PlaneGeometry(200,200), new T.MeshStandardMaterial({ color:"#1b3444", roughness:1 })); backdrop.rotation.x=-Math.PI/2; backdrop.position.y=-5.5; scene.add(backdrop);
  const staticGroup = new T.Group(); scene.add(staticGroup);
  // Clouds frame the island instead of covering its grid.
  for (const [x,y,z,r] of [[-6,-1,-3,1.1],[6,-1,1,1.3],[-4,1,6,0.8],[4,-2,-6,1.4],[0,-3,7,1.0]]) {
    const cloud = mesh(staticGroup, G.sphere, new T.MeshStandardMaterial({ color:"#91b1b7", transparent:true, opacity:0.2, roughness:1 }), x,y,z,r,0.3*r,r*1.5);
    cloud.castShadow=false; cloud.receiveShadow=false;
  }
  return { staticGroup, dynamic: new T.Group() };
}

function drawFallback(canvas, state, mode, onCell) {
  const rect=canvas.getBoundingClientRect(); const dpr=Math.min(window.devicePixelRatio||1,1.5);
  canvas.width=Math.max(1,Math.round(rect.width*dpr)); canvas.height=Math.max(1,Math.round(rect.height*dpr));
  const ctx=canvas.getContext("2d"); if(!ctx)return; ctx.setTransform(dpr,0,0,dpr,0,0);
  const w=rect.width,h=rect.height,side=Math.min(w-26,h-38,560),cell=side/7,ox=(w-side)/2,oy=(h-side)/2;
  const bg=ctx.createLinearGradient(0,0,w,h); bg.addColorStop(0,["#213e44","#273e57","#4b3c32"][state.island]); bg.addColorStop(1,"#101d28");ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  ctx.fillStyle="#18262d";ctx.beginPath();ctx.moveTo(ox+side*.1,oy+side*.03);ctx.lineTo(ox+side*.92,oy+side*.07);ctx.lineTo(ox+side*.98,oy+side*.8);ctx.lineTo(ox+side*.7,oy+side*.98);ctx.lineTo(ox+side*.02,oy+side*.81);ctx.closePath();ctx.fill();
  for(let y=0;y<7;y++)for(let x=0;x<7;x++){
    const px=ox+x*cell,py=oy+y*cell,rock=ISLANDS[state.island].rocks.some(p=>p.x===x&&p.y===y);
    ctx.fillStyle=rock?"#28353a":(x+y)%2?"#526873":"#607983";ctx.fillRect(px+1,py+1,cell-2,cell-2);
    ctx.strokeStyle="#a7b6ae44";ctx.lineWidth=1;ctx.strokeRect(px+1.5,py+1.5,cell-3,cell-3);
    if(x===Math.round(state.active?.x??-10)&&y===Math.round(state.active?.y??-10)){ctx.fillStyle="#8de5c766";ctx.fillRect(px+2,py+2,cell-4,cell-4);}
  }
  for(const node of ISLANDS[state.island].nodes){const [x,y]=[ox+(node.x+.5)*cell,oy+(node.y+.5)*cell],used=state.mined.some(m=>m.id===`${Math.round(node.x*10)/10},${Math.round(node.y*10)/10}`);ctx.fillStyle=used?"#88969a":"#83ead2";ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=used?0:14;ctx.beginPath();ctx.moveTo(x,y-cell*.3);ctx.lineTo(x+cell*.2,y);ctx.lineTo(x,y+cell*.3);ctx.lineTo(x-cell*.2,y);ctx.closePath();ctx.fill();ctx.shadowBlur=0;}
  const exit=ISLANDS[state.island].exit;let x=ox+(exit.x+.5)*cell,y=oy+(exit.y+.5)*cell;ctx.strokeStyle="#e8c57c";ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,cell*.28,Math.PI,0);ctx.stroke();ctx.fillStyle="#e8c57c";ctx.fillRect(x-cell*.28,y,cell*.56,3);
  for(const warning of state.warnings){x=ox+(warning.cell.x+.5)*cell;y=oy+(warning.cell.y+.5)*cell;ctx.strokeStyle="#f27c70";ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,cell*.43,0,Math.PI*2);ctx.stroke();ctx.fillStyle="#e36a623d";ctx.beginPath();ctx.arc(x,y,cell*.4,0,Math.PI*2);ctx.fill();}
  state.enemies.forEach(enemy=>{x=ox+(enemy.x+.5)*cell;y=oy+(enemy.y+.5)*cell;ctx.fillStyle=enemy.kind==="breaker"?"#cc5e56":enemy.kind==="sentry"?"#e79b76":"#af7174";ctx.shadowColor="#e27468";ctx.shadowBlur=8;ctx.beginPath();ctx.moveTo(x,y-cell*.27);ctx.lineTo(x+cell*.25,y);ctx.lineTo(x,y+cell*.27);ctx.lineTo(x-cell*.25,y);ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.fillStyle="#17232a";ctx.fillRect(x-cell*.25,y-cell*.36,cell*.5,3);ctx.fillStyle="#f39a7d";ctx.fillRect(x-cell*.25,y-cell*.36,cell*.5*enemy.hp/enemy.maxHp,3);});
  state.crew.forEach(unit=>{x=ox+(unit.x+.5)*cell;y=oy+(unit.y+.5)*cell;const hero=unit.id===state.activeId;ctx.fillStyle=unit.color;ctx.shadowColor=unit.color;ctx.shadowBlur=10;ctx.beginPath();ctx.arc(x,y,cell*.26,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle=hero?"#f1d38a":"#e6e4d5";ctx.lineWidth=hero?3:1.5;ctx.beginPath();ctx.arc(x,y,cell*.34,0,Math.PI*2);ctx.stroke();ctx.fillStyle="#18232a";ctx.fillRect(x-cell*.22,y+cell*.31,cell*.44,3);ctx.fillStyle="#8fe2cf";ctx.fillRect(x-cell*.22,y+cell*.31,cell*.44*Math.max(0,unit.hp/unit.maxHp),3);});
  canvas.onclick=(event)=>{const x=Math.floor((event.clientX-rect.left-ox)/cell),y=Math.floor((event.clientY-rect.top-oy)/cell);onCell(x,y);};
}

export function createView(canvas, fallback, onCell) {
  let renderer, scene, camera, staticGroup, dynamic; let usingFallback=false; let lastState=null; let lastMode="inspect"; let observer; let renderMaterials=[];
  const resize=()=>{
    if(usingFallback){if(lastState)drawFallback(fallback,lastState,lastMode,onCell);return;}
    if(!renderer)return;const r=canvas.getBoundingClientRect(),aspect=Math.max(.68,r.width/Math.max(1,r.height)),h=5.9,w=Math.max(5.55,h*aspect);
    camera.left=-w;camera.right=w;camera.top=h;camera.bottom=-h;camera.updateProjectionMatrix();renderer.setSize(Math.max(1,r.width),Math.max(1,r.height),false);if(lastState)render(lastState,lastMode);
  };
  try{
    renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"low-power"});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.35));
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.32;
    scene=new T.Scene();scene.background=new T.Color("#18303e");scene.fog=new T.Fog("#18303e",14,27);
    camera=new T.OrthographicCamera(-6,6,5.9,-5.9,.1,70);camera.position.set(8,12,9);camera.lookAt(0,.15,0);
    ({staticGroup,dynamic}=buildWorld(scene));scene.add(dynamic);
  }catch{usingFallback=true;canvas.hidden=true;fallback.hidden=false;}
  const stage=canvas.parentElement;if(stage&&"ResizeObserver"in window){observer=new ResizeObserver(resize);observer.observe(stage);}else window.addEventListener("resize",resize);
  function render(state,mode="inspect"){
    lastState=state;lastMode=mode;if(usingFallback){drawFallback(fallback,state,mode,onCell);return;}
    renderMaterials.forEach((material)=>material.dispose());renderMaterials=[];
    while(dynamic.children.length)dynamic.remove(dynamic.children[dynamic.children.length-1]);
    const map=ISLANDS[state.island];const tint=new T.MeshStandardMaterial({color:colors[state.island],roughness:.86,metalness:.1,map:M.base.map});renderMaterials.push(tint);
    for(let y=0;y<7;y++)for(let x=0;x<7;x++){
      const p=world({x,y});const rock=map.rocks.some(c=>c.x===x&&c.y===y);const tile=mesh(dynamic,G.tile,rock?M.rock:tint,p.x,0,p.z,rock?1.05:1,1,1,((x*7+y)%3)*.03);
      if(rock){box(dynamic,p.x,.22,p.z,.54,.5,.56,M.rock,((x+y)%4)*Math.PI/8);continue;}
      box(dynamic,p.x,.09,p.z,.12,.025,.12,M.trim);
    }
    const exit=world(map.exit);flatRing(dynamic,exit.x,.13,exit.z,.45,M.exit);box(dynamic,exit.x-.32,.56,exit.z,.08,.95,.08,M.trim);box(dynamic,exit.x+.32,.56,exit.z,.08,.95,.08,M.trim);box(dynamic,exit.x,.98,exit.z,.72,.1,.1,M.trim);
    for(const node of map.nodes){const p=world(node),nodeKey=`${Math.round(node.x*10)/10},${Math.round(node.y*10)/10}`,spent=state.mined.some(m=>m.id===nodeKey);flatRing(dynamic,p.x,.12,p.z,.42,spent?M.nodeSpent:M.node);mesh(dynamic,G.crystal,spent?M.nodeSpent:M.node,p.x,.55,p.z,1,1.1,1,Math.PI/6);mesh(dynamic,G.small,spent?M.nodeSpent:M.pale,p.x,.99,p.z,1.1,1.1,1.1);if(!spent&&state.mineNode===nodeKey){flatRing(dynamic,p.x,.2,p.z,.61,M.exit);}}
    const hull=new T.Group();hull.position.set(0,-.17,0);staticGroup.visible=true;dynamic.add(hull);
    box(hull,0,-.42,0,1.22,.18,2.9,M.hull,Math.PI/2);box(hull,0,-.29,-.3,.44,.4,.73,M.trim);box(hull,0,.21,-.28,.09,1.02,.1,M.trim);box(hull,0,.67,-.28,.78,.08,.1,M.pale);
    const heroMats=new Map();for(const hero of state.crew){if(!heroMats.has(hero.id)){const material=new T.MeshStandardMaterial({color:hero.color,emissive:hero.color,emissiveIntensity:.32,roughness:.4,metalness:.23});heroMats.set(hero.id,material);renderMaterials.push(material);}figure(dynamic,hero,hero.id===state.activeId,heroMats.get(hero.id));}
    state.enemies.forEach(enemy=>enemyModel(dynamic,enemy));
    for(const warning of state.warnings){const p=world(warning.cell);flatRing(dynamic,p.x,.15,p.z,.57,M.warning);const source=state.enemies.find(e=>e.id===warning.enemyId);if(source){const a=world(source),b=world(warning.cell),dx=b.x-a.x,dz=b.z-a.z;const line=mesh(dynamic,G.beam,M.warning,(a.x+b.x)/2,.18,(a.z+b.z)/2,1,Math.max(.1,Math.hypot(dx,dz)),1);line.rotation.z=Math.atan2(dx,dz);}}
    if(state.phase==="live"){const active=state.crew.find(u=>u.id===state.activeId);if(active){const p=world(active);flatRing(dynamic,p.x,.13,p.z,.47,M.safe);}}
    renderer.render(scene,camera);
  }
  function click(event){if(usingFallback)return;const state=lastState;if(!state)return;const rect=canvas.getBoundingClientRect();const mouse=new T.Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);const ray=new T.Raycaster();ray.setFromCamera(mouse,camera);const plane=new T.Plane(new T.Vector3(0,1,0),-.16);const hit=new T.Vector3();if(ray.ray.intersectPlane(plane,hit)){onCell(Math.max(0,Math.min(6,hit.x/SCALE+3)),Math.max(0,Math.min(6,hit.z/SCALE+3)));}}
  canvas.addEventListener("pointerup",click);resize();
  return {get fallback(){return usingFallback;},render,dispose(){observer?.disconnect();window.removeEventListener("resize",resize);canvas.removeEventListener("pointerup",click);renderMaterials.forEach((material)=>material.dispose());renderer?.dispose();}};
}
