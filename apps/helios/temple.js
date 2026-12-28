import * as THREE from "../vendor/three.module.min.js";
import { batch, texture } from "../three-shapes.js";

function randomizer(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
// Fine incised brass lines on obsidian. The atlas is drawn once and mipmapped.
function dial() {
  const random = randomizer(210);
  return texture(1536, 1536, (c, w, h) => {
    const field = c.createRadialGradient(768, 768, 0, 768, 768, 761);
    field.addColorStop(0, "#612738");
    field.addColorStop(0.31, "#2f1a31");
    field.addColorStop(0.69, "#201732");
    field.addColorStop(1, "#100f22");
    c.fillStyle = field;
    c.fillRect(0, 0, w, h);
    for (let j = 0; j < 46000; j++) {
      const x = random() * w,
        y = random() * h;
      c.fillStyle = random() < 0.53 ? "#cb99850d" : "#09081629";
      c.fillRect(x, y, random() ** 3 * 8, 1 + random() * 2.1);
    }
    c.translate(768, 768);
    function arc(r, color, width = 2, start = 0, len = Math.PI * 2) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.arc(0, 0, r, start, start + len);
      c.stroke();
    }
    function ray(a, b, x, y, col, weight = 2) {
      c.strokeStyle = col;
      c.lineWidth = weight;
      c.beginPath();
      c.moveTo(a, b);
      c.lineTo(x, y);
      c.stroke();
    }
    const edge = "#85514e",
      pale = "#d39b67",
      brass = "#b27154";
    for (let i = 0; i < 36; i++) {
      c.rotate(Math.PI / 18);
      const pts = [391, 530, 651, 718];
      for (let j = 0; j < pts.length; j++) ray(pts[j], 0, pts[j] + 32, 0, edge, 1.5);
    }
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      const b = Math.PI / 12;
      arc(517, "#a1693b91", 4, -b + 0.018, 2 * b - 0.036);
      arc(312, pale, 4, -b + 0.08, 2 * b - 0.16);
      arc(303, brass, 3, -b + 0.12, 2 * b - 0.24);
      for (let side of [-1, 1]) {
        ray(65, 0, 270, side * 46, pale, 4);
        ray(270, side * 46, 485, 0, edge, 3);
        ray(348, side * 72, 486, side * 21, brass, 1.5);
        ray(225, side * 34, 411, 0, edge, 2);
        ray(476, side * 24, 546, 0, brass, 2);
        ray(229, side * 60, 658, side * 176, "#080810", 7);
        ray(236, side * 63, 570, side * 152, edge, 1.6);
        ray(583, side * 141, 716, side * 111, brass, 2);
        ray(716, side * 111, 743, side * 10, edge, 2);
      }
      for (let k = 0; k < 15; k++) {
        const n = k * 0.0349 - 0.248;
        ray(Math.cos(n) * 413, Math.sin(n) * 413, Math.cos(n) * 422, Math.sin(n) * 422, pale, 1.7);
      }
      c.save();
      c.translate(260, 0);
      arc(31, pale, 2);
      arc(21, edge, 1.5);
      c.rotate(Math.PI / 4);
      c.strokeStyle = "#ce8e59";
      c.strokeRect(-7, -7, 14, 14);
      c.restore();
    }
    for (const [r, col, d] of [
      [93, brass, 8],
      [113, edge, 4],
      [129, edge, 8],
      [173, pale, 3],
      [181, edge, 3],
      [286, edge, 4],
      [326, edge, 3],
      [331, brass, 2],
      [408, edge, 2],
      [429, edge, 2],
      [495, pale, 2],
      [524, edge, 5],
      [728, brass, 3],
      [735, edge, 2],
      [747, pale, 5],
      [759, edge, 2],
    ])
      arc(r, col, d);
    for (let i = 0; i < 144; i++) {
      c.rotate(Math.PI / 72);
      if (i % 3) ray(732, 0, 748, 0, pale, 1);
      ray(182, 0, 199, 0, edge, 2);
    }
  });
}

function background() {
  const random = randomizer(419);
  return texture(1600, 1024, (c, w, h) => {
    const g = c.createRadialGradient(800, 315, 43, 800, 420, 780);
    g.addColorStop(0, "#e66728");
    g.addColorStop(0.16, "#913039");
    g.addColorStop(0.46, "#391835");
    g.addColorStop(0.76, "#120f22");
    g.addColorStop(1, "#0c081b");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 54; i++) {
      c.fillStyle = "#ff702608";
      c.beginPath();
      c.moveTo(800, 360);
      const x = random() * 2640 - 540;
      c.lineTo(x, -10);
      c.lineTo(x + random() * 181, -10);
      c.fill();
    }
    for (let j = 0; j < 7; j++) {
      c.fillStyle = ["#942c3574", "#6923389d", "#581d329f", "#4f2038", "#351630", "#21132a", "#181024"][
        j
      ];
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += 10) {
        const y =
          284 + j * 42 + random() * 19 + Math.cos(x * 0.031 + j) * 24 + Math.sin(x * 0.009 + j) * 33;
        c.lineTo(x, y);
      }
      c.lineTo(w, h);
      c.fill();
    }
    for (let i = 0; i < 1300; i++) {
      c.fillStyle = random() < 0.36 ? "#ffe7bdaa" : "#ff85459c";
      const x = random() * w,
        y = random() * h,
        size = random() ** 5 * 3 + 0.25;
      c.fillRect(x, y, size, size * (1 + random() * 1.3));
    }
  });
}

export function temple(scene, halo) {
  scene.background = background();
  const terrain = new THREE.Group();
  scene.add(terrain);
  const stone = new THREE.MeshStandardMaterial({ metalness: 0.18, roughness: 0.64 });
  const lit = new THREE.MeshBasicMaterial();
  const blocks = batch(terrain, lit);
  const ring = new THREE.TorusGeometry(1, 0.012, 5, 96);
  const column = new THREE.CylinderGeometry(1, 1, 1, 12);
  const spike = new THREE.CylinderGeometry(0.001, 1, 1, 5);
  const crystal = new THREE.OctahedronGeometry(1);
  const dark = 0x231b33,
    gold = 0xf7b361,
    obsidian = 0x16132b,
    red = 0xcd3f1d,
    pale = 0xffe099;
  const slab = new THREE.Mesh(
    new THREE.CircleGeometry(5.73, 108),
    new THREE.MeshBasicMaterial({ map: dial() }),
  );
  slab.rotation.x = -Math.PI / 2;
  terrain.add(slab);
  blocks.add(column, stone, dark, [0, -0.328, 0], [5.78, 0.61, 5.78]);
  blocks.add(column, stone, gold, [0, -0.187, 0], [5.86, 0.062, 5.86]);
  blocks.add(column, stone, obsidian, [0, -0.661, 0], [5.67, 0.72, 5.67]);
  blocks.add(ring, stone, gold, [0, 0.052, 0], [5.721, 5.721, 5.721], [Math.PI / 2, 0, 0]);
  blocks.add(column, stone, dark, [0, 0.087, 0], [1.65, 0.147, 1.65]);
  for (const r of [1.44, 1.64, 1.16, 1.22])
    blocks.add(ring, lit, r < 1.4 ? gold : red, [0, 0.194, 0], [r, r, r], [Math.PI / 2, 0, 0]);
  // A solar disc behind the creature, raised above a tiered temple basin.
  const sun = new THREE.Group();
  const clock = batch(sun, lit);
  const eclipse = new THREE.Mesh(
    new THREE.CircleGeometry(2.55, 64),
    new THREE.MeshBasicMaterial({ color: 0x31112b }),
  );
  sun.add(eclipse);
  for (const r of [1.94, 2.27, 2.51, 2.588, 2.931])
    clock.add(ring, lit, r === 2.51 ? pale : red, [0, 0, 0.01], [r, r, r]);
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24;
    const x = Math.cos(a),
      y = Math.sin(a);
    clock.add(
      spike,
      i % 3 ? stone : lit,
      i % 3 ? gold : pale,
      [x * 2.849, y * 2.849, 0.021],
      [0.087, i % 3 ? 0.45 : 0.916, 0.062],
      [0, 0, a - Math.PI / 2],
    );
    clock.box(lit, i % 4 ? red : pale, x * 2.293, y * 2.293, 0.066, 0.036, 0.214, 0.035, [
      0,
      0,
      a - Math.PI / 2,
    ]);
  }
  clock.finish();
  sun.position.set(0, 2.131, -2.174);
  sun.rotation.x = -0.31;
  scene.add(sun);
  const radiance = [];
  for (let i = 0; i < 20; i++) {
    const a = i * Math.PI * 0.1;
    if (Math.cos(a) > 0.36) continue;
    const x = 6.7 * Math.sin(a),
      z = 6.7 * Math.cos(a);
    const tall = i % 3 === 0;
    const h = tall ? 4.72 : 2.05;
    blocks.add(column, stone, dark, [x, -0.58, z], [0.593, 2.9, 0.593]);
    blocks.add(column, stone, obsidian, [x, h / 2, z], [0.369, h, 0.369]);
    for (let j = 0; j < 5; j++) {
      const width = j === 1 ? 0.537 : 0.47;
      const v = [0.4, 0.726, 0.935, h - 0.34, h - 0.1][j];
      blocks.add(column, stone, j % 2 ? gold : 0x5b3e44, [x, v, z], [width, 0.115, width]);
    }
    for (let j = 0; j < 4; j++) {
      const u = Math.sin(j * Math.PI * 0.5) * 0.368,
        v = Math.cos(j * Math.PI * 0.5) * 0.368;
      blocks.add(spike, stone, gold, [x + u, h + 0.343, z + v], [0.103, 0.81, 0.103]);
    }
    if (tall) {
      blocks.add(spike, stone, dark, [x, h + 0.62, z], [0.361, 1.19, 0.361]);
      blocks.add(spike, stone, gold, [x, h + 1.32, z], [0.086, 0.752, 0.086]);
      blocks.box(stone, 0xa42121, x, h - 1.35, z + 0.39, 0.493, 2.03, 0.051);
      blocks.box(lit, gold, x, h - 1.37, z + 0.421, 0.041, 1.952, 0.018);
    } else {
      blocks.add(crystal, lit, pale, [x, h + 0.4, z], [0.207, 0.59, 0.207]);
      const orb = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: halo,
          color: 0xff5717,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
        }),
      );
      orb.position.set(x, h + 0.41, z + 0.129);
      orb.scale.setScalar(2.45);
      radiance.push(orb);
      terrain.add(orb);
    }
  }
  blocks.finish();
  const rng = randomizer(352);
  const embers = new THREE.InstancedMesh(crystal, new THREE.MeshBasicMaterial({ color: 0xffad5c }), 183);
  const seeds = Array.from({ length: 183 }, () => [
    rng() * 15 - 7.5,
    rng() * 7.48,
    rng() * 10 - 6.24,
    rng() * 0.034 + 0.007,
  ]);
  const temp = new THREE.Object3D();
  embers.frustumCulled = false;
  scene.add(embers);
  return (s) => {
    sun.rotation.z = s.elapsed * 0.087;
    radiance.forEach(
      (item, i) => (item.material.opacity = 0.684 + 0.23 * Math.sin(s.elapsed * 7.16 + i * 3.3)),
    );
    seeds.forEach(([x, y, z, r], i) => {
      temp.position.set(x + 0.24 * Math.cos(s.elapsed + i), ((y + s.elapsed * 0.461) % 7.48) - 0.49, z);
      temp.scale.set(r, r * (2 + Math.sin(i + s.elapsed)), r);
      temp.rotation.z = -0.27;
      temp.updateMatrix();
      embers.setMatrixAt(i, temp.matrix);
    });
    embers.instanceMatrix.needsUpdate = true;
  };
}
