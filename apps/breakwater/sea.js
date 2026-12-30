import * as T from "../vendor/three.module.min.js";
import { batch, halo } from "../three-shapes.js";
import { isles } from "./isles.js";
import { vessel, drone, freight } from "./models.js";
import { ports, rocks, cargo } from "./game.js";

// Use one periodic noise map for both the short wavelets and longer swells.
// Scale and scroll them separately, with the glints strongest towards the sun.
function waters() {
  const data = new Uint8Array(256 * 256);
  let seed = 407;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const tex = new T.DataTexture(data, 256, 256, T.RedFormat);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = tex.minFilter = T.LinearFilter;
  tex.needsUpdate = true;
  const mat = new T.ShaderMaterial({
    uniforms: {
      noiseTex: { value: tex },
      clock: { value: 0 },
      rocks: { value: rocks.map((r) => new T.Vector3(r.x, r.z, r.r)) },
    },
    vertexShader: `varying vec2 world;
   void main(){
     vec4 p=modelMatrix*vec4(position,1.);
     world=p.xz;
     gl_Position=projectionMatrix*viewMatrix*p;
   }`,
    fragmentShader: `varying vec2 world;
   uniform sampler2D noiseTex;
   uniform float clock;
   uniform vec3 rocks[5];
   float sampleSea(vec2 p){return texture2D(noiseTex,p/256.).r;}
   void main(){
     vec2 p=world;
     float t=clock;
     float n=sampleSea(p*.46)*.57+sampleSea(p*1.07)*.27+sampleSea(p*3.)*.16;
     float coast=20.;
     for(int i=0;i<5;i++){
       coast=min(coast,distance(p,rocks[i].xy)-rocks[i].z);
     }
     coast=min(coast, min(20.8-abs(p.x),16.45-abs(p.y)));
     coast+=.73*(n-.5);
     float shallow=exp(-max(0.,coast)*.63);
     vec2 q=vec2(p.x-p.y*.34,p.y);
     float swell=sampleSea(q*vec2(.76,2.35)+vec2(.4,-.48)*t);
     float u=sampleSea(q*vec2(2.6,8.)+vec2(-.8,-1.9)*t+swell*.92);
     float v=sampleSea(vec2(q.x*.8+q.y*.61,q.y)*vec2(4.,13.)+vec2(.6,1.7)*t);
     float w=u*.49+v*.31+.20*swell;
     float streak=exp(-abs(p.x+8.+p.y*.25)*.13);
     vec3 deep=mix(vec3(.027,.17,.245),vec3(.028,.342,.414),n*.86+.26-p.y*.021);
     vec3 col=mix(deep,vec3(.06,.635,.63),shallow);
     col+=(n-.5)*.046;
     col+=vec3(.23,.38,.39)*(w-.5);
     float glitter=smoothstep(.83-streak*.065,.944-streak*.05,w);
     col+=glitter*mix(vec3(.24,.5,.52),vec3(1.,.91,.65),streak);
     float edge=coast+sin(swell*4.+t)*.11+(u-.5)*.4;
     float foam=(1.-smoothstep(.05,.39,edge))*(.34+.72*v);
     foam+=.5*(1.-smoothstep(.01,.09,abs(edge-.45)))*smoothstep(.3,.6,u);
     col=mix(col,vec3(.85,.989,.946),clamp(foam,0.,.94));
     gl_FragColor=vec4(col,1.);
   }`,
  });
  const plane = new T.Mesh(new T.PlaneGeometry(44, 36), mat);
  plane.rotation.x = -Math.PI / 2;
  return plane;
}
const metals = new T.MeshStandardMaterial({ roughness: 0.72, metalness: 0.22 });
const light = new T.MeshBasicMaterial();
function harbor() {
  const g = new T.Group(),
    { box, rod, finish } = batch(g);
  for (const p of ports) {
    const dir = Math.sign(p.end),
      x = p.x,
      z = p.end,
      orange = 0xf4a329,
      dark = 0x172432,
      gray = 0x69818a;
    // Breakwaters mark the sides of a wet dock. Leave the entrance unobstructed.
    for (const sign of [-1, 1]) {
      const a = x + sign * 2.28;
      box(metals, dark, a, 0.06, z, 0.54, 0.38, 3.7);
      box(metals, gray, a, 0.29, z, 0.45, 0.12, 3.62);
      box(metals, 0xd7d2b4, a + sign * 0.16, 0.37, z, 0.044, 0.05, 3.41);
      for (let k = -1; k <= 1; k++) {
        box(metals, 0x182021, a - sign * 0.27, 0.18, z + k * 1.2, 0.13, 0.52, 0.54);
        box(metals, orange, a, 0.38, z + k * 1.2, 0.33, 0.07, 0.5);
      }
      for (const f of [-1, 1]) {
        rod(metals, dark, [a, 0.16, z + f * 1.66], [a, 0.98, z + f * 1.66], 0.26, true);
        rod(light, 0x4fffee, [a, 0.92, z + f * 1.66], [a, 1.06, z + f * 1.66], 0.2, true);
      }
    }
    box(metals, dark, x, 0.05, z + dir * 1.65, 4.63, 0.36, 0.46);
    for (let j = -5; j <= 5; j++)
      box(
        metals,
        j % 2 ? orange : dark,
        x + j * 0.4,
        0.25,
        z + dir * 1.65,
        0.29,
        0.069,
        0.42,
        [0, 0.26, 0],
      );
    for (const sign of [-1, 1]) {
      box(
        metals,
        0x243b45,
        x + sign * 1.32,
        0.012,
        (p.origin + z) / 2,
        0.066,
        0.055,
        Math.abs(p.origin - z),
      );
      for (let j = 1; j < 6; j++) {
        const pz = z - dir * (j * 1.88 + 1.06);
        box(metals, 0xf1bb45, x + sign * 1.32, 0.092, pz, 0.16, 0.13, 0.38);
      }
    }
  }
  for (const p of ports.slice(0, -1)) {
    for (let i = -3; i <= 3; i++) {
      const z = i * 3.7;
      if (rocks.some((r) => Math.hypot(r.x - p.edge, r.z - z) < r.r + 0.27)) continue;
      rod(metals, 0x292d38, [p.edge, -0.11, z], [p.edge, 0.23, z], 0.36, true);
      rod(metals, 0xff762a, [p.edge, 0.2, z], [p.edge, 0.47, z], 0.23, true);
      rod(light, 0xffcf68, [p.edge, 0.47, z], [p.edge, 0.66, z], 0.106, true);
    }
  }
  finish();
  return g;
}
export function oceanView(canvas, gl) {
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x0a454f);
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-20, 20, 12.5, -12.5, 0.2, 115);
  cam.position.set(0, 48, 35);
  cam.lookAt(0, 0, 0);
  const sun = new T.DirectionalLight(0xffedca, 2.42);
  sun.position.set(-15, 24, -15);
  scene.add(sun, new T.HemisphereLight(0xe0f6ff, 0xa3b6bc, 1.85));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, bottom: -25, top: 25, near: 0.5, far: 83 });
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.026;
  const sea = waters(),
    shadowSea = new T.Mesh(sea.geometry, new T.ShadowMaterial({ color: 0x00141b, opacity: 0.48 }));
  shadowSea.rotation.x = -Math.PI / 2;
  shadowSea.position.y = 0.009;
  shadowSea.receiveShadow = true;
  const landscape = new T.Group();
  landscape.add(sea, shadowSea, isles(rocks), harbor());
  scene.add(landscape);
  const shadowTex = halo();
  function shadow(w, h, alpha) {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        color: 0x001020,
        map: shadowTex,
        transparent: true,
        opacity: alpha,
        depthWrite: false,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    scene.add(m);
    return m;
  }
  const barges = ports.map(() => ({ mesh: freight(), sh: shadow(7, 4.8, 0.98) })),
    squad = [0, 1].map((i) => ({ mesh: vessel(i), sh: shadow(3.8, 6, 0.98) })),
    bots = Array.from({ length: 4 }, () => ({ mesh: drone(), sh: shadow(3.4, 2.4, 0.88) }));
  for (const a of [...barges, ...squad, ...bots]) scene.add(a.mesh);
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const simulated =
    info && /SwiftShader|llvmpipe|Software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  let slow = 0,
    frames = 0,
    prev = 0,
    cache = null;
  // Fixed camera. On slow GPUs, bake only the unchanging island and quay geometry.
  // Dynamic actors keep their own real 3D meshes, lighting and contact shadows.
  function backdrop() {
    const moving = [...barges, ...squad, ...bots];
    for (const a of moving) a.mesh.visible = a.sh.visible = false;
    renderer.setSize(1192, 745, false);
    renderer.render(scene, cam);
    const bg = document.createElement("canvas");
    bg.width = canvas.width;
    bg.height = canvas.height;
    bg.getContext("2d").drawImage(canvas, 0, 0);
    cache = new T.CanvasTexture(bg);
    cache.colorSpace = T.SRGBColorSpace;
    scene.background = cache;
    landscape.visible = false;
    renderer.shadowMap.enabled = false;
    for (const a of moving) a.mesh.visible = a.sh.visible = true;
  }
  function resize() {
    const w = Math.max(
      420,
      Math.min(
        cache ? 1100 : 1680,
        Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)),
      ),
    );
    if (canvas.width !== w) renderer.setSize(w, Math.round(w * 0.625), false);
  }
  function draw(s, t) {
    const now = performance.now();
    if (s.status === "live" && prev && now - prev > 65) slow++;
    if (!cache && (simulated || (s.status === "live" && ++frames === 18 && slow > 10))) backdrop();
    prev = now;

    resize();
    sea.material.uniforms.clock.value = t;
    for (let i = 0; i < 3; i++) {
      const p = ports[i],
        { mesh, sh } = barges[i];
      const z = i < s.zone ? p.end : i > s.zone ? p.origin : cargo(s).z;
      mesh.position.set(p.x, 0.06 + 0.035 * Math.sin(t * 2 + i), z);
      mesh.rotation.z = Math.sin(t * 1.7 + i) * 0.015;
      sh.position.set(p.x, 0.02, z);
    }
    squad.forEach(({ mesh, sh }, i) => {
      const b = s.boats[i];
      sh.visible = mesh.visible = !!b;
      if (!b) return;
      mesh.position.set(b.x, 0.07 + 0.04 * Math.sin(t * 3 + i), b.z);
      mesh.rotation.set(0.024 * Math.sin(2.7 * t), b.a, -0.022 * Math.sin(2 * t), "YXZ");
      mesh.userData.turret.rotation.y = b.yaw - b.a;
      mesh.userData.turret.position.y = 0.46 + 0.43 * Math.max(0, -Math.cos(b.yaw - b.a));
      mesh.userData.turret.position.z = 0.52 - b.burst * 0.52;
      sh.position.set(b.x, 0.019, b.z);
      sh.rotation.set(-Math.PI / 2, b.a, 0, "YXZ");
    });
    bots.forEach(({ mesh, sh }, i) => {
      const d = s.drones[i];
      sh.visible = mesh.visible = !!d?.hp;
      if (!mesh.visible) return;
      const pos = d.lock || cargo(s);
      mesh.position.set(d.x, 1.43 + 0.09 * Math.sin(t * 3.5 + i), d.z);
      mesh.rotation.set(
        0.06 + Math.sin(t * 2.8 + i) * 0.046,
        Math.atan2(pos.x - d.x, pos.z - d.z),
        d.flash * 0.91 + 0.08 * Math.cos(t * 3 + i),
        "YXZ",
      );
      mesh.userData.rotors.forEach((r, k) => (r.rotation.y = (k ? 1 : -1) * t * (d.stun ? 1 : 16)));
      sh.position.set(d.x + 0.32, 0.018, d.z + 0.32);
    });
    renderer.render(scene, cam);
  }
  return draw;
}
