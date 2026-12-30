import * as THREE from "../vendor/three.module.min.js";
import { facets, map, seed, shine } from "./model.js";

// The great ring and the bottom cloud deck are at optical infinity. Nearer
// islands and airborne crystals have their own scale and flight parallax.
function firmament() {
  const rnd = seed(76);
  return map(2048, 1280, (c, w, h) => {
    const gradient = c.createLinearGradient(0, 0, 0, h);
    for (const [p, col] of [
      [0, "#13346c"],
      [0.24, "#2484b6"],
      [0.44, "#86d0db"],
      [0.55, "#ffe5bc"],
      [0.62, "#ffdec5"],
      [1, "#304f86"],
    ])
      gradient.addColorStop(p, col);
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
    function disk(x, y, r, color) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    function glow(x, y, r, color) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, "#ffe35d00");
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 1100; i++) {
      disk(rnd() * w, rnd() * h * 0.48, rnd() ** 5 * 2.3 + 0.24, "#e8ffffae");
    }
    // Crescent occluded by a thin band of planetary dust.
    c.save();
    c.translate(w * 0.251, h * 0.167);
    const planet = c.createRadialGradient(-134, -25, 37, -57, -27, 235);
    planet.addColorStop(0, "#114589");
    planet.addColorStop(0.67, "#4388bd");
    planet.addColorStop(0.92, "#b1e2ef");
    planet.addColorStop(1, "#fff0d6");
    disk(0, 0, 213, planet);
    c.save();
    c.beginPath();
    c.arc(0, 0, 213, 0, Math.PI * 2);
    c.clip();
    c.rotate(-0.4);
    for (let i = 0; i < 300; i++) {
      c.fillStyle = rnd() > 0.6 ? "#3974b910" : "#c1dfee15";
      c.fillRect(-225, rnd() * 426 - 213, 454, 1 + rnd() * 7);
    }
    c.restore();
    c.rotate(-0.23);
    for (let i = 0; i < 17; i++) {
      const r = 390 + rnd() * 91;
      c.strokeStyle = i === 0 ? "#ffecb6ed" : "#dffcff5c";
      c.lineWidth = i === 0 ? 4 : rnd() * 2.1;
      c.beginPath();
      c.ellipse(0, 0, r, r * 0.102, 0, -0.91, Math.PI + 0.95);
      c.stroke();
    }
    c.restore();
    glow(1571, 409, 635, "#ffdfaeeb");
    glow(1571, 409, 231, "#ffeed7ff");
    disk(1571, 409, 74, "#fffbdf");
    for (let i = 0; i < 35; i++) {
      c.fillStyle = "#fff4d21b";
      c.beginPath();
      c.moveTo(1541, 391);
      const u = rnd() * 2200 - 240;
      c.lineTo(u, 1280);
      c.lineTo(u + rnd() * 154, 1280);
      c.fill();
    }
    function cumulus(x, y, size, sun, base, shadow) {
      for (let i = 0; i < 18; i++) {
        const dx = (i - 8.5) * size * 0.36;
        const body = size * (0.31 + rnd() * 0.87) * Math.max(0.29, 1 - (Math.abs(dx) / size) * 0.212);
        const top = y - size * 0.066 - i * size * 0.008;
        const mist = c.createLinearGradient(0, top - body, 0, top + body * 0.8);
        mist.addColorStop(0, sun);
        mist.addColorStop(0.26, base);
        mist.addColorStop(1, shadow);
        disk(x + dx, top, body, mist);
        for (let d = 0; d < 10; d++) {
          const angle = d * 0.41 + 0.45;
          disk(
            x + dx + Math.cos(angle) * body * 0.74,
            top - Math.sin(angle) * body * 0.75,
            (0.13 + rnd() * 0.198) * body,
            mist,
          );
        }
      }
    }
    for (let i = 0; i < 12; i++) {
      c.globalAlpha = 0.38 + rnd() * 0.38;
      const x = rnd() * 2048;
      cumulus(
        x,
        570 - rnd() * 121 - (Math.abs(x - 1024) / 1024) ** 5 * 240,
        12 + rnd() * 42,
        "#fff2db",
        "#ffdfce",
        "#fbbfad",
      );
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 14; i++) {
      const x = rnd() * 2200;
      cumulus(
        x,
        721 - rnd() * 72 - (Math.abs(x - 1024) / 1024) ** 3 * 189,
        47 + rnd() * 105,
        "#fff5d9",
        "#fbd7be",
        "#baaec7",
      );
    }
    for (let i = 0; i < 26; i++) {
      const x = rnd() * 2048;
      cumulus(x, 768 + i * 21 - rnd() * 54, 88 + rnd() * 113, "#fff1df", "#e0d5da", "#869bbc");
    }
    const lower = c.createLinearGradient(0, 693, 0, h);
    lower.addColorStop(0, "#3e70b700");
    lower.addColorStop(1, "#1f598fdd");
    c.fillStyle = lower;
    c.fillRect(0, 693, w, h - 693);
  });
}

function island(index) {
  const m = facets(),
    { tri, quad, box, pillar, rod, ring } = m,
    rnd = seed(index + 32);
  const teal = 0x2d807e,
    leaf = 0x1e7062,
    marble = 0xe3e0d1,
    brass = 0xecab50,
    silver = 0x9aafb7,
    blue = 0x2e687c;
  // Each stone shelf has a ring of irregular turquoise cliffs and a pointed keel.
  const rings = Array.from({ length: 17 }, (_, i) => {
    const a = (i / 17) * Math.PI * 2,
      r = 4.46 + rnd();
    const pt = (d, y) => [d * Math.cos(a), y, d * Math.sin(a)];
    return [
      pt(0.2, 0),
      pt(r * 0.76, 0),
      pt(r, 0.18 - rnd() * 0.55),
      pt(r * 0.86, -1.43 - rnd() * 0.94),
      pt(r * 0.54, -3.58 - rnd() * 2.14),
      pt(r * 0.22, -6.04 - rnd() * 1.2),
      pt(0.05, -7.1),
    ];
  });
  for (let i = 0; i < rings.length; i++) {
    const a = rings[i],
      b = rings[(i + 1) % rings.length];
    for (let k = 1; k < a.length; k++) {
      const col = [leaf, 0x59a879, 0x46877c, 0x487389, 0x295078, 0x193354][k - 1];
      tri(a[k - 1], a[k], b[k], col, 0.6 + 0.8 * rnd());
      tri(a[k - 1], b[k - 1], b[k], col, 0.55 + 0.67 * rnd());
    }
    const [x, y, z] = a[3],
      r = 0.26 + rnd() * 0.58;
    pillar(blue, x, y - 1.8, z, r, 0.014, 2.2 + rnd() * 5.17, 5);
  }
  for (let k = 0; k < 53; k++) {
    const t = rnd() * Math.PI * 2,
      r = 2.33 + rnd() * 1.89,
      h = 0.61 + rnd() * 2.18;
    const x = Math.sin(t) * r,
      z = Math.cos(t) * r;
    pillar(0x244256, x, h * 0.33, z, 0.047, 0.121, h * 0.82, 4);
    pillar(k % 3 ? leaf : 0x5aa565, x, h * 0.62, z, 0.026, 0.397, h * 0.85, 6);
    pillar(k % 4 ? 0x408671 : 0x89b95d, x, h * 0.84, z, 0.006, 0.291, h * 0.76, 6);
  }
  const height = index % 3 === 0 ? 7 : 4;
  pillar(blue, 0, 0.49, 0, 2.33, 2.47, 0.98, 14);
  pillar(marble, 0, 1.177, 0, 2.41, 2.285, 0.43, 14);
  pillar(brass, 0, 1.44, 0, 2.35, 2.35, 0.098, 14);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2,
      x = Math.sin(a) * 1.96,
      z = Math.cos(a) * 1.96;
    pillar(marble, x, height * 0.411 + 1.45, z, 0.175, 0.248, height * 0.821, 6);
    pillar(brass, x, 1.69, z, 0.254, 0.29, 0.37, 6);
    pillar(brass, x, 1.26 + height * 0.82, z, 0.273, 0.231, 0.33, 6);
    pillar(silver, x, 1.94, z, 0.251, 0.248, 0.125, 6);
    pillar(silver, x, 1.124 + height * 0.82, z, 0.247, 0.228, 0.126, 6);
    if (i % 2 === 0) {
      const s = 1.25 + height * 0.82;
      const banner = (v, h) => [x * 1.019 + v * Math.cos(a), h, z * 1.019 - v * Math.sin(a)];
      quad(
        banner(-0.324, s),
        banner(0.324, s),
        banner(0.324, s - 1.3),
        banner(-0.324, s - 1.3),
        0xa63f28,
      );
      tri(banner(-0.324, s - 1.3), banner(0.324, s - 1.3), banner(0, s - 1.8), 0xe28435);
      rod(brass, banner(-0.41, s), banner(0.41, s), 0.041);
    }
    if (i % 2 === 0) {
      const u = x * 1.91,
        v = z * 1.91;
      pillar(marble, u, height * 0.46, v, 0.36, 0.544, height * 0.92, 6);
      pillar(teal, u, height * 1.01, v, 0, 0.43, height * 0.246, 6);
      rod(brass, [u, height * 1.12, v], [u, height * 1.321, v], 0.044);
    }
  }
  pillar(0x123b58, 0, height * 0.406 + 1.41, 0, 1.34, 1.34, height * 0.78, 12);
  for (let j = 0; j < 9; j++) {
    const a = (j * Math.PI * 2) / 9;
    pillar(
      0x72d3cc,
      1.36 * Math.sin(a),
      height * 0.406 + 1.41,
      1.36 * Math.cos(a),
      0.044,
      0.046,
      height * 0.72,
      4,
    );
  }
  ring(brass, 0, 1.13, 0, 2.44, 0.063, [Math.PI / 2, 0, 0]);
  ring(0x329b95, 0, 0.91, 0, 2.48, 0.068, [Math.PI / 2, 0, 0]);
  pillar(marble, 0, height * 0.813 + 1.49, 0, 2.278, 2.378, 0.46, 18);
  pillar(brass, 0, height * 0.813 + 1.778, 0, 2.28, 2.28, 0.142, 18);
  pillar(0x238987, 0, height * 0.813 + 2.521, 0, 0.364, 2.189, 1.42, 18);
  pillar(brass, 0, height * 0.813 + 3.823, 0, 0.023, 0.283, 1.36, 8);
  ring(brass, 0, height * 0.819 + 4.1, 0, 2.678, 0.087, [0.25, index * 0.32, 0.24]);
  ring(0xfcf6c5, 0, height * 0.819 + 4.1, 0, 2.405, 0.046, [0.25, index * 0.32, 0.24]);
  for (let j = 0; j < 4; j++) {
    const h = height * 0.819 + 4.1;
    rod(
      brass,
      [2.26 * Math.cos(j * 1.57), h + 2.26 * Math.sin(j * 1.57), 0],
      [3.04 * Math.cos(j * 1.57), h + 3.04 * Math.sin(j * 1.57), 0],
      0.068,
    );
  }
  // Stepped aqueduct at the rim; a stream breaks into narrower cascades.
  const sign = index % 2 ? 1 : -1;
  const x = sign * 2.45;
  box(silver, x, 0.34, 3.52, 1.56, 0.73, 2.36);
  box(teal, x, 0.731, 3.71, 1.19, 0.156, 2.27);
  for (let j = 0; j < 11; j++) {
    const top = x - 0.553 + 0.106 * j,
      bottom = -6 - rnd() * 9;
    quad(
      [top, 0.77, 4.87],
      [top + 0.113, 0.77, 4.87],
      [top + 0.165, bottom, 5.211],
      [top + 0.046, bottom, 5.162],
      j % 3 ? 0x77dbef : 0xe5ffff,
    );
  }
  const group = new THREE.Group();
  m.finish(group);
  return group;
}

export function skyline(scene, glow) {
  scene.background = firmament();
  scene.fog = new THREE.FogExp2(0xb1d9ea, 0.0175);
  const templates = [island(0), island(1), island(2)];
  const islands = [
    [-17, -7, -14, 1.064],
    [17.2, -5.17, -16, 0.98],
    [-8.46, -8.2, -23, 0.52],
    [9.3, -6.78, -28, 0.58],
    [-24, -1, -43, 1.28],
    [28, -2, -49, 1.55],
    [-12.996, -2.1, -55, 0.86],
    [14.5, -9.2, -65, 1.06],
  ].map(([x, y, z, r], i) => {
    const item = templates[i % 3].clone();
    item.position.set(x, y, z);
    item.scale.setScalar(r);
    scene.add(item);
    return { item, x, y, z };
  });
  const star = facets();
  const p = 0xffe4a0;
  star.ring(p, 0, 5.2, -32, 6.69, 0.137, [0.21, 0.35, 0.412]);
  star.ring(0xf9f3d1, 0, 5.2, -32, 6.03, 0.052, [0.21, 0.35, 0.412]);
  star.ring(p, 0, 5.2, -32, 5.205, 0.093, [0.21, 0.35, 0.412], 4.721);
  star.ring(p, 0, 5.2, -32, 4.963, 0.093, [0.21, 0.35, -2.81], 1.9);
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI) / 18;
    star.box(
      i % 3 ? p : 0xffffff,
      6.83 * Math.cos(a),
      5.2 + 7.38 * Math.sin(a),
      -32,
      0.132,
      i % 3 ? 0.34 : 0.91,
      0.15,
      [0, 0, a - Math.PI / 2],
    );
  }
  star.finish(scene);
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.36),
    new THREE.MeshStandardMaterial({ color: 0xe97926, emissive: 0xba581c, flatShading: true }),
  );
  core.scale.y = 1.78;
  scene.add(core, new THREE.HemisphereLight(0xffffcb, 0x204078, 2.75));
  core.position.set(0, 5.2, -32);
  shine(scene, glow, 0xffbf5b, 11, 0, 5.2, -31);
  const shards = [],
    rnd = seed(881);
  for (let i = 0; i < 2; i++) {
    const geometry = new THREE.OctahedronGeometry(1);
    const pieces = new THREE.InstancedMesh(
      geometry,
      new THREE.MeshStandardMaterial({
        color: i ? 0xf38639 : 0x42def4,
        emissive: i ? 0x653c14 : 0x07394c,
        flatShading: true,
      }),
      48,
    );
    const list = [];
    for (let j = 0; j < 48; j++) {
      const x = (j % 2 ? 1 : -1) * (5.95 + rnd() * 23),
        y = -14 + rnd() * 27;
      const z = 6 - rnd() * 74;
      list.push([x, y, z, 0.037 + rnd() ** 4 * 0.29]);
    }
    pieces.frustumCulled = false;
    scene.add(pieces);
    shards.push([pieces, list]);
  }
  const pivot = new THREE.Object3D();
  return (s) => {
    core.rotation.y = s.elapsed * 1.236;
    islands.forEach(({ item, x, y, z }, i) => {
      const travel = ((s.distance * 0.24 + z + 85) % 88) - 85;
      item.position.set(x, y + Math.sin(i + s.elapsed * 0.77) * 0.28, travel);
      item.rotation.y = i * 0.61 + Math.sin(s.elapsed * 0.21) * 0.103;
    });
    for (const [pieces, list] of shards) {
      list.forEach(([x, y, z, r], i) => {
        const t = ((s.distance * 0.62 + z + 68) % 74) - 68;
        pivot.position.set(x, y, t);
        pivot.scale.set(r, r * 2.36, r);
        pivot.rotation.set(0.2 * Math.sin(i + s.elapsed), s.elapsed + i, 0.4 * Math.sin(i));
        pivot.updateMatrix();
        pieces.setMatrixAt(i, pivot.matrix);
      });
      pieces.instanceMatrix.needsUpdate = true;
    }
  };
}
