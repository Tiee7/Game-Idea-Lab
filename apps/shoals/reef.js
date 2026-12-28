import * as T from "../vendor/three.module.min.js";
import { batch, halo, texture } from "../three-shapes.js";
import { generate } from "./game.js";
const { sin, cos, PI } = Math,
  TAU = PI * 2;
export const coords = [
  [-2.94, 3.13],
  [2.94, 3.13],
  [5.52, 0.22],
  [3.04, -2.62],
  [-3.04, -2.62],
  [-5.52, 0.22],
];
const palette = ["#60effb", "#ffad71", "#f698dd"];
const stone = new T.MeshStandardMaterial({ roughness: 0.8 }),
  lume = new T.MeshBasicMaterial();
const plating = new T.MeshStandardMaterial({ roughness: 0.32, metalness: 0.41 });
const glowTex = halo(),
  rock = new T.DodecahedronGeometry(),
  sphere = new T.SphereGeometry(0.5, 10, 8),
  ring = new T.TorusGeometry(1, 0.038, 8, 48),
  spike = new T.ConeGeometry(0.5, 1, 6);
const coin = new T.CylinderGeometry(0.56, 0.59, 0.17, 36),
  squash = new T.IcosahedronGeometry(0.5, 1);
function rng(i) {
  return () => (i = (Math.imul(i, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function water(layer) {
  const rand = rng(layer + 132),
    base = ["#0a697f", "#135584", "#583688", "#0c7473", "#29448a"][layer];
  return texture(1600, 1032, (c, w, h) => {
    const grad = c.createRadialGradient(w * 0.49, h * 0.08, 0, w * 0.5, h * 0.41, w * 0.59);
    grad.addColorStop(0, "#66e4e4");
    grad.addColorStop(0.38, base);
    grad.addColorStop(0.8, "#071735");
    grad.addColorStop(1, "#040b20");
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      let x = rand() * w,
        x2 = (x - w * 0.5) * 0.8 + 180;
      const g = c.createLinearGradient(0, 0, 0, 750);
      g.addColorStop(0, "#a3fff919");
      g.addColorStop(1, "#7fffff00");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + rand() * 49, 0);
      c.lineTo(x + x2 + rand() * 93, 750);
      c.lineTo(x + x2, 750);
      c.fill();
    }
    // Distant pinnacles and soft caustic lines above the grotto.
    for (let j = 0; j < 64; j++) {
      const x = rand() * w,
        y = h - (0.2 + Math.abs(x / w - 0.5)) * (rand() * 0.6 + 0.5) * h;
      c.fillStyle = "#0617322e";
      c.beginPath();
      c.moveTo(x - 80, h);
      c.quadraticCurveTo(x + 40, y - 152, x + 63, y + 35);
      c.lineTo(x + 155, h);
      c.fill();
    }
    for (let j = 0; j < 1400; j++) {
      const x = rand() * w,
        y = rand() ** 3 * 163;
      c.lineWidth = rand() * 2 + 0.3;
      c.strokeStyle = "#baffff29";
      c.beginPath();
      c.moveTo(x - 22, y + 5);
      c.quadraticCurveTo(x + 15, y - 17, x + rand() * 74, y + 6);
      c.stroke();
    }
    for (let j = 0; j < 4500; j++) {
      const x = rand() * w,
        y = rand() * h,
        r = rand() ** 4 * 2 + 0.3;
      c.fillStyle = ["#c7f9ff50", "#e3fffc2e", "#faffff72"][j % 3];
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
      if (j % 51 === 0) {
        c.strokeStyle = "#99fffe89";
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(x, y, 4 + rand() * 8, 0, TAU);
        c.stroke();
      }
    }
    for (let j = 0; j < 56; j++) {
      const x = rand() * w,
        y = rand() * h,
        s = rand() * 1.37 + 0.24;
      c.fillStyle = j % 3 ? "#2cadba53" : "#75dfe464";
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      c.rotate(-0.21);
      c.beginPath();
      c.moveTo(-20, 6);
      c.lineTo(-14, 0);
      c.lineTo(-20, -7);
      c.lineTo(-9, -2);
      c.quadraticCurveTo(6, -13, 20, 0);
      c.quadraticCurveTo(5, 8, -9, 2);
      c.fill();
      c.restore();
    }
  });
}
function glow(root, x, y, z, size, color, opacity = 0.8) {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({ map: glowTex, color, opacity, blending: T.AdditiveBlending, depthWrite: false }),
  );
  sprite.scale.set(size, size, 1);
  sprite.position.set(x, y, z);
  root.add(sprite);
  return sprite;
}
function coral(b, start, size, angle, col, rand, depth) {
  const [x, y, z] = start;
  const p = [x + sin(angle) * size, y + cos(angle) * size, z + size * (rand() - 0.48)];
  b.rod(stone, col, start, p, size * 0.21, true);
  if (depth) {
    coral(b, p, size * 0.79, angle + 0.26 + rand() * 0.43, col, rand, depth - 1);
    coral(b, p, size * 0.71, angle - 0.47 - rand() * 0.42, col, rand, depth - 1);
  } else b.add(sphere, lume, 0xffc7b8, p, [0.042, 0.042, 0.043]);
}
function islands(root, level) {
  const b = batch(root),
    rand = rng(level * 79 + 811);
  function ledge(x, y, z, s) {
    for (let j = 0; j < 21; j++) {
      const r = rand() * 0.64 + 0.27,
        k = rand() * 2 - 1;
      const v = rand() ** 2;
      b.add(
        rock,
        stone,
        [0x174563, 0x264372, 0x1a2860, 0x135563, 0x24244d][j % 5],
        [x + k * s * (1 - v), y - s * v * 0.86, z + rand() * 0.49 - 0.38],
        [s * r * 0.56, s * r * 0.61, s * r * 0.54],
        [rand(), rand(), rand()],
      );
    }
    for (const side of [-1, 1]) {
      const at = [x + side * s * 0.64, y + 0.15, z + 0.1];
      coral(b, at, s * 0.38, side * 1.09, side === -1 ? 0xe85768 : 0xdb557c, rand, 3);
      coral(b, at, s * 0.35, side * 0.44, 0xfe8656, rand, 3);
      for (let j = 0; j < 15; j++) {
        const a = (rand() - 0.4) * 2,
          h = s * (0.21 + rand() * 0.47);
        b.add(
          spike,
          stone,
          j % 2 ? 0x3aa7ad : 0x228589,
          [at[0] + a * 0.19, at[1] + h * 0.35, at[2] + rand() * 0.15],
          [s * 0.12, h, s * 0.13],
          [0.21, 0, -a],
        );
      }
    }
    for (let j = 0; j < 17; j++) {
      const t = rand() * TAU,
        r = 0.043 + rand() * 0.069;
      b.add(
        sphere,
        lume,
        j % 2 ? 0x69ffea : 0xf1b3ff,
        [x + cos(t) * s * 0.83, y + rand() * 0.35 - 0.15, z + 0.59],
        [r, r, r],
      );
    }
  }
  coords.forEach(([x, y]) => ledge(x, y - 0.43, -0.1, 1.06));
  for (const side of [-1, 1]) {
    ledge(side * 7.53, 3.67, 0.06, 1.31);
    ledge(side * 6.87, -4.48, 0.06, 1.57);
    ledge(side * 8.71, -1.46, 0.36, 1.41);
    for (let j = 0; j < 7; j++) {
      const x = side * (7.25 + rand() * 1.5),
        y = -5.5;
      coral(b, [x, y, 0.41], rand() * 0.91 + 0.5, -side * rand(), j % 3 ? 0x853881 : 0xff7660, rand, 4);
    }
  }
  for (let i = 0; i < 6; i++) {
    const [x, y] = coords[i],
      [a, d] = coords[(i + 1) % 6];
    for (let j = 1; j < 25; j++) {
      const p = j / 25;
      const z = 0.029 + (j % 4 === 0 ? 0.029 : 0);
      b.add(
        sphere,
        lume,
        0x59d5df,
        [x + (a - x) * p, y + (d - y) * p + 0.37 * sin(p * PI), -0.71],
        [z, z, z],
      );
    }
  }
  for (let j = 0; j < 65; j++) {
    const a = (TAU * j) / 65,
      r = 2.27 + rand() * 0.12,
      s = 0.014 + rand() * 0.086;
    b.add(sphere, lume, 0x81e8f3, [r * cos(a), r * sin(a), -0.11], [s, s, s]);
  }
  b.finish();
}
function mother(root) {
  const b = batch(root),
    rand = rng(41);
  // Overlapping shell lips, ribs and a translucent nacre shader.
  for (let i = 0; i < 36; i++) {
    const t = (TAU * i) / 36,
      r = 1.31 + 0.14 * cos(6 * t);
    b.add(
      squash,
      plating,
      i % 3 ? 0x31989d : 0xf6c783,
      [cos(t) * r, sin(t) * r, -0.34],
      [0.19, 0.89, 0.25],
      [0.34, 0, t - PI * 0.35],
    );
    b.add(
      sphere,
      lume,
      i % 3 ? 0xafffee : 0xffe5a7,
      [cos(t) * (r + 0.47), sin(t) * (r + 0.47), -0.27],
      [0.074, 0.074, 0.074],
    );
  }
  for (let j = 0; j < 9; j++) {
    const a = (TAU * j) / 9;
    coral(b, [cos(a) * 1.27, sin(a) * 1.27, -0.54], 0.27, PI / 2 - a, j % 2 ? 0xa65db0 : 0x8dcbb6, rand, 2);
  }
  b.add(ring, plating, 0xf6bc72, [0, 0, 0.12], [1.25, 1.25, 1.25]);
  b.add(ring, lume, 0xf7ce8c, [0, 0, 0.24], [1.15, 1.15, 0.34]);
  b.finish();
  const gem = new T.Mesh(
    new T.SphereGeometry(1.1, 72, 54),
    new T.ShaderMaterial({
      vertexShader:
        "varying vec3 n;void main(){n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 n;
    void main(){
      vec3 N=normalize(n);
      float swirl=sin(N.x*7.+N.y*4.+N.z*2.);
      float t=pow(1.-max(N.z,0.),.62);
      vec3 c=mix(vec3(.59,.88,.96),vec3(.19,.25,.63),smoothstep(-.6,.3,-N.y+N.x*.5));
      c=mix(c,vec3(.29,.86,1.),(swirl+.96)*.18);
      c+=vec3(.82,.25,.48)*(.39+.41*sin(11.*t+N.y*2.))*t;
      c+=vec3(.32,.6,.54)*pow(t,3.);
      float hi=max(dot(N,normalize(vec3(-.48,.53,.72))),0.);
      c+=vec3(.58)*pow(hi,21.)+vec3(1.)*pow(hi,187.);
      gl_FragColor=vec4(c,1.);
    }`,
    }),
  );
  root.add(gem);
  glow(root, -0.46, 0.61, 1.15, 0.94, 0xffffff);
  glow(root, 0, 0, 1.1, 4.31, 0xa5dcff, 0.31);
  for (const side of [-1, 1]) {
    const arc = new T.Mesh(
      new T.TorusGeometry(1.49, 0.019, 8, 84),
      new T.MeshBasicMaterial({ color: 0xffe9ad }),
    );
    arc.rotation.set(1.02, 0.31 * side, 0.92);
    arc.position.z = 0.042;
    root.add(arc);
  }
}
function gate(root, mark, x, y) {
  const g = new T.Group();
  g.position.set(x, y, 0.48);
  const b = batch(g),
    hue = palette[mark];
  b.add(coin, stone, 0x132947, [0, 0, 0], [1, 1, 1], [PI / 2, 0, 0]);
  b.add(ring, plating, 0xffbb70, [0, 0, 0.09], [0.59, 0.59, 0.66]);
  b.add(ring, lume, hue, [0, 0, 0.14], [0.5, 0.5, 0.66]);
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12,
      r = 0.627;
    b.add(
      spike,
      plating,
      0xffcf92,
      [cos(a) * r, sin(a) * r, 0.11],
      [0.12, i % 3 ? 0.16 : 0.31, 0.12],
      [0, 0, a - PI * 0.5],
    );
  }
  b.finish();
  const active = glow(g, 0, 0, 0.26, 2.68, hue, 0.96);
  root.add(g);
  return { g, active };
}
function dispose(root) {
  root.traverse((o) => {
    if (o.isInstancedMesh) {
      o.dispose();
    } else if (o.isSprite) o.material.dispose();
  });
  root.clear();
}
export function reef(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) {
    canvas.dataset.renderer = "canvas";
    return chart(canvas);
  }
  canvas.dataset.renderer = "three";
  const camera = new T.OrthographicCamera(-8, 8, 5.16, -5.16, 0.05, 54);
  camera.position.z = 16;
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
  const width = Math.max(680, Math.min(1280, Math.round(canvas.clientWidth * 1.4)));
  renderer.setSize(width, Math.round(width / 1.55), false);
  const scene = new T.Scene(),
    terrain = new T.Group(),
    doors = new T.Group();
  const sun = new T.DirectionalLight(0xffe4c2, 2.64);
  sun.position.set(-4, 8, 5);
  scene.add(sun, new T.HemisphereLight(0xcefaff, 0xb497ff, 1.42), terrain, doors);
  mother(scene);
  canvas.addEventListener("webglcontextrestored", () => renderer.render(scene, camera));
  let layout = "",
    floor = -1,
    gates;
  return (s, pick) => {
    if (s.layer !== floor) {
      floor = s.layer;
      dispose(terrain);
      islands(terrain, floor);
      scene.background?.dispose();
      scene.background = water(floor);
    }
    const key = s.seed + "." + s.layer;
    if (layout !== key) {
      layout = key;
      dispose(doors);
      gates = generate(s.seed, s.layer).map(({ mark }, i) => gate(doors, mark, ...coords[i]));
    }
    gates.forEach(({ g, active }, i) => {
      g.visible = !s.claimed.includes(i);
      active.material.opacity = pick === i ? 1 : 0.61;
      g.scale.setScalar(pick === i ? 1.2 : 1);
    });
    renderer.render(scene, camera);
  };
}
function chart(canvas) {
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  return (s, pick) => {
    const base = c.createRadialGradient(w / 2, h / 2, 19, w / 2, h / 2, w * 0.65);
    base.addColorStop(0, "#236c98");
    base.addColorStop(1, "#01102b");
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#95dce9";
    c.beginPath();
    c.arc(w / 2, h / 2, 77, 0, TAU);
    c.fill();
    const marks = generate(s.seed, s.layer);
    coords.forEach(([a, b], i) => {
      const x = w * (0.5 + a / 16),
        y = h * (0.5 - b / 10.32);
      c.fillStyle = "#183653";
      c.strokeStyle = s.claimed.includes(i) ? "#6e7490" : palette[marks[i].mark];
      c.lineWidth = i === pick ? 8 : 4;
      c.beginPath();
      c.arc(x, y, 32, 0, TAU);
      c.fill();
      c.stroke();
    });
  };
}
