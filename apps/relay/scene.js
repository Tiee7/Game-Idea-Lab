import * as THREE from "../vendor/three.module.min.js";
import { rows, gateAt, width } from "./game.js";
import { batch, painted } from "./mesh.js";
import { coupe } from "./coupe.js";
import { city } from "./city.js";

function gate(id, halo) {
  const parent = new THREE.Group(),
    body = batch();
  const { box, pipe, quad } = body;
  const cyan = id === "A",
    red = id === "C";
  const light = cyan ? 0x41fbff : red ? 0xff283a : 0xffbe3b;
  const rim = cyan ? 0x1e95b6 : red ? 0xb20f21 : 0xde6116;
  const dark = 0x17182b;
  for (const sign of [-1, 1]) {
    const x = sign * 1.82;
    box(dark, x, 1.73, 0, 0.188, 3.46, 0.347);
    box(rim, x, 1.76, 0.182, 0.128, 3.47, 0.042);
    box(light, x, 1.649, 0.217, 0.084, 3.28, 0.043);
    box(0x22293c, x, 0.277, 0, 0.33, 0.554, 0.444);
    box(light, x, 0.326, 0.225, 0.298, 0.167, 0.024);
    pipe(rim, [x, 3.44, 0], [sign * 1.33, 3.93, 0], 0.118);
    pipe(light, [x, 3.44, 0.17], [sign * 1.33, 3.93, 0.17], 0.048);
  }
  box(rim, 0, 3.92, 0, 2.77, 0.204, 0.21);
  box(light, 0, 3.92, 0.14, 2.72, 0.11, 0.024);
  box(light, 0, 0.013, 0, 3.57, 0.024, 0.226);
  for (let i = 0; i < 3; i++) {
    const y = 2.13 - i * 0.29;
    const x = 1.69;
    box(light, -x, y, 0.16, 0.11, 0.12, 0.12);
    box(light, x, y, 0.16, 0.11, 0.12, 0.12);
  }
  if (red) {
    box(0x251523, 0, 0.629, 0, 3.57, 1.26, 0.794);
    box(0xff283a, 0, 1.29, 0.23, 3.67, 0.173, 0.42);
    for (let i = 0; i < 9; i++)
      box(0xff433e, -1.61 + i * 0.405, 0.695, 0.427, 0.171, 0.982, 0.068, [0, 0, -0.43]);
    box(0x6b1324, 0, 2.5, 0, 1.79, 1.75, 0.07);
    for (const sign of [-1, 1]) box(0xff7065, 0, 2.54, 0.132, 0.26, 1.89, 0.244, [0, 0, sign * 0.78]);
  } else {
    for (const x of [-1.61, 1.61]) box(rim, x, 0.02, 1.96, 0.04, 0.02, 3.75);
    for (let i = 0; i < 3; i++) {
      const z = i * 1.18 + 1.85;
      for (const x of [-1, 1])
        quad(
          [0, 0.03, z],
          [x * 1.08, 0.03, z + 0.58],
          [x * 1.08, 0.03, z + 0.79],
          [0, 0.03, z + 0.22],
          rim,
        );
    }
    box(dark, 0, 3.09, 0, 1.33, 1.54, 0.14);
    if (cyan) {
      for (let i = 0; i < 4; i++) {
        const p = (t) => [Math.sin(t) * 0.612, 3.074 + Math.cos(t) * 0.612, 0.2];
        pipe(light, p((i * Math.PI) / 2), p(((i + 1) * Math.PI) / 2), 0.102, 6);
      }
    } else {
      for (const x of [-0.19, 0.19]) box(light, x, 3.07, 0.15, 0.19, 1.09, 0.068, [0, 0, -0.319]);
    }
  }
  body.bake(parent);
  const flare = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: halo,
      color: light,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  flare.position.set(0, 3.07, 0.34);
  flare.scale.set(3.7, 2.95, 1);
  parent.add(flare);
  // Soft contact reflections taper toward the camera.
  const refl = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 9),
    new THREE.MeshBasicMaterial({
      map: halo,
      color: light,
      transparent: true,
      opacity: 0.53,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  refl.rotation.x = -Math.PI / 2;
  refl.position.set(0, 0.019, 0.71);
  parent.add(refl);
  return parent;
}

export function renderer(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!gl) return null;
  const gpu = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true });
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(53, 16 / 9, 0.14, 240);
  const distance = { value: 0 };
  const highway = city(scene, distance);
  const car = coupe(scene, distance);
  const halo = painted(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 1, 64, 64, 64);
    g.addColorStop(0, "#ffffff96");
    g.addColorStop(0.21, "#ffffff50");
    g.addColorStop(0.53, "#ffffff20");
    g.addColorStop(1, "#ffffff00");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const gates = Array.from("ABC", (id) => gate(id, halo));
  const checkpoints = Array.from({ length: 3 }, () => {
    const group = new THREE.Group();
    for (const model of gates) group.add(model.clone());
    scene.add(group);
    return group;
  });
  const finish = batch();
  for (let i = 0; i < 24; i++)
    for (let j = 0; j < 3; j++)
      finish.box((i + j) % 2 ? 0x101624 : 0xeee9d8, -5.75 + i * 0.5, 0.025, j * 0.5, 0.5, 0.03, 0.5);
  const flag = finish.bake(scene);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function resize() {
    const width = canvas.clientWidth;
    const ideal = Math.min(1536, Math.max(640, Math.round(width * Math.min(1.65, devicePixelRatio))));
    cam.aspect = width / Math.max(1, canvas.clientHeight);
    cam.updateProjectionMatrix();
    gpu.setSize(ideal, Math.round(ideal / cam.aspect), false);
  }
  resize();
  function render(s) {
    distance.value = s.distance;
    highway(s);
    car(s);
    const roll = reduced ? 0 : Math.min(0.043, Math.max(-0.043, s.lateral * 0.0038));
    const x = s.x * 0.82 - 0.33;
    cam.position.set(x, 2.155 + (s.braking ? 0.126 : 0), 6.11);
    cam.rotation.set(-0.104, 0, roll);
    cam.fov = 53 + (s.boosting && !reduced ? 4 : 0);
    cam.updateProjectionMatrix();
    flag.position.z = s.distance - gateAt(rows.length - 1);
    for (let j = 0; j < checkpoints.length; j++) {
      const checkpoint = checkpoints[j],
        i = s.index + j;
      const row = rows[i];
      checkpoint.visible = !!row;
      if (!row) continue;
      checkpoint.position.z = s.distance - gateAt(i);
      for (let k = 0; k < 3; k++)
        checkpoint.children[k].position.x = (row.indexOf("ABC"[k]) - 1) * width;
    }
    gpu.render(scene, cam);
  }
  return { resize, render };
}
