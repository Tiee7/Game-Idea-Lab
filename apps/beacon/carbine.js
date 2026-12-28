// A separate, centimetre-scale camera keeps the weapon clear of cover geometry.
// The optic sits at the origin, so moving the rig onto the view axis aligns ADS.
import * as THREE from "../vendor/three.module.min.js";

const PI = Math.PI;
const shadow = 0x0e131b,
  rubber = 0x222931,
  steel = 0x444e57,
  alloy = 0x75838c;
const charcoal = 0x2a343e,
  ivory = 0xbab5a5,
  brass = 0xe18b2e,
  orange = 0xe8571b;
const left = [0, -PI / 2, 0],
  top = [-PI / 2, 0, 0];
const clamp = (x) => Math.max(0, Math.min(1, x));
const ramp = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function surface(width, height, draw) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  draw(c.getContext("2d"), width, height);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function material() {
  // RG stores microscopic roughness, B stores chipped paint and deep scratches.
  let seed = 931;
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const detail = surface(512, 512, (c, w, h) => {
    const p = c.createImageData(w, h);
    for (let i = 0; i < p.data.length; i += 4) {
      p.data[i] = random() * 255;
      p.data[i + 1] = random() * 255;
      p.data[i + 2] = random() * 35;
      p.data[i + 3] = 255;
    }
    c.putImageData(p, 0, 0);
    for (let n = 0; n < 2300; ++n) {
      const x = random() * w,
        y = random() * h;
      c.strokeStyle = "rgba(100,110,255," + (0.12 + random() * 0.75) + ")";
      c.lineWidth = 0.25 + random() ** 4 * 2;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + random() ** 5 * 45, y + (random() - 0.5) * 16);
      c.stroke();
    }
  });
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  detail.colorSpace = THREE.NoColorSpace;
  // One shared finish shader for metal, rubber, textile and painted panels.
  // The three lobes approximate broad sky, port sodium lights, and sea bounce.
  return new THREE.ShaderMaterial({
    uniforms: { uDetail: { value: detail }, uFire: { value: 0 } },
    vertexShader: `
      attribute vec4 finish;
      attribute float wear;
      varying vec3 n, pos;
      varying vec4 coat;
      varying float rim;
      varying vec2 grain;
      void main(){
        coat = finish;
        rim = wear;
        pos = position;
        n = normalMatrix * normal;
        vec3 a = abs(normal);
        grain = a.x>a.y && a.x>a.z ? position.zy : a.y>a.z ? position.xz : position.xy;
        gl_Position=projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D uDetail;
      uniform float uFire;
      varying vec3 n, pos;
      varying vec4 coat;
      varying float rim;
      varying vec2 grain;
      void main(){
        vec3 d=texture2D(uDetail, grain*.066).rgb;
        vec2 grime=texture2D(uDetail,grain*.0101).rg;
        float metal=clamp(coat.a,0.,1.);
        float cloth=step(coat.a,-.5);
        float chipped=max(smoothstep(.21,.77,d.b),rim*(.09+.8*grime.x))*metal;
        vec3 albedo=mix(coat.rgb,vec3(.67,.69,.7),chipped);
        albedo *= .72+grime.y*.29+d.g*.24;
        albedo *= 1.-cloth*.23*abs(sin(29.*grain.x)*cos(29.*grain.y));
        vec3 N=normalize(n+(d.rgg-.5)*(.05+.16*cloth));
        vec3 V=normalize(vec3(-.16,.2,1.));
        vec3 K=normalize(vec3(-.7,.85,-.36));
        float edge=pow(1.-abs(dot(N,V)),3.);
        vec3 light = vec3(.38,.48,.61)*(.85+.42*N.y)
          + vec3(.92,.73,.51)*max(dot(K,N),0.)
          + vec3(.18,.23,.24)*max(0.,N.z);
        vec3 R=reflect(-V,N);
        float gloss=(.18+.82*metal)*(.5+.5*d.g);
        vec3 spec=vec3(.55,.75,.9)*smoothstep(.15,.8,R.y)*.18;
        spec+=vec3(.95,.74,.5)*pow(max(dot(R,K),0.),15.);
        spec+=vec3(.5,.72,.93)*pow(max(dot(R,normalize(vec3(.64,.83,-.5))),0.),12.)*.72;
        spec+=vec3(.63,.78,.89)*edge*(.23+.16*N.y);
        vec3 base=albedo*light+gloss*spec;
        base+=vec3(1.,.53,.16)*uFire*smoothstep(4.,39.,-pos.z)*(.23+.31*N.y);
        gl_FragColor = vec4(pow(max(base,vec3(0.)), vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`,
  });
}

// Bake fixed pieces together by moving assembly. No per-screw draw calls.
function assembly(parent, mat) {
  const vertices = [],
    normals = [],
    finish = [],
    worn = [];
  function part(g, color, pos, rot = [], shine = 0.7, bevel = false) {
    g.rotateX(rot[0] || 0);
    g.rotateY(rot[1] || 0);
    g.rotateZ(rot[2] || 0);
    g.translate(...pos);
    const p = g.attributes.position,
      n = g.attributes.normal,
      index = g.index;
    const red = (color >> 16) / 255,
      green = ((color >> 8) & 255) / 255,
      blue = (color & 255) / 255;
    for (let i = 0; i < (index?.count ?? p.count); i++) {
      const j = index ? index.getX(i) : i;
      const nx = n.getX(j),
        ny = n.getY(j),
        nz = n.getZ(j);
      vertices.push(p.getX(j), p.getY(j), p.getZ(j));
      normals.push(nx, ny, nz);
      finish.push(red, green, blue, shine);
      worn.push(bevel && Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz)) < 0.88 ? 0.65 : 0.0);
    }
    g.dispose();
  }
  function plate(color, pos, outline, depth, rot, bevel = 0.055, shine = 0.7) {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
    });
    part(g.translate(0, 0, -depth / 2), color, pos, rot, shine, bevel > 0);
  }
  function box(color, pos, size, clip = 0, rot, shine = 0.7) {
    const [w, h, z] = size;
    if (!clip) return part(new THREE.BoxGeometry(w, h, z), color, pos, rot, shine);
    const x = w / 2,
      y = h / 2,
      r = Math.min(x * 0.94, y * 0.94, clip);
    plate(
      color,
      pos,
      [
        [r - x, y],
        [x - r, y],
        [x, y - r],
        [x, r - y],
        [x - r, -y],
        [r - x, -y],
        [-x, r - y],
        [-x, y - r],
      ],
      z,
      rot,
      Math.min(0.07, clip * 0.35),
      shine,
    );
  }
  function cylinder(color, pos, radius, depth, rot = [], sides = 16, shine = 0.8) {
    const g = new THREE.CylinderGeometry(radius, radius, depth, sides).rotateX(PI / 2);
    part(g, color, pos, rot, shine);
  }
  function round(color, pos, size, rot, shine = 0) {
    part(new THREE.SphereGeometry(1, 12, 8).scale(...size), color, pos, rot, shine);
  }
  function bolt(pos, r = 0.23, side = false) {
    const [x, y, z] = pos,
      rot = side ? left : [];
    cylinder(shadow, pos, r * 1.27, 0.07, rot, 12);
    cylinder(alloy, pos, r, 0.11, rot, 10);
    cylinder(shadow, [x - (side ? 0.061 : 0), y, z + (side ? 0 : 0.061)], r * 0.6, 0.025, rot, 6);
  }
  function bake() {
    const g = new THREE.BufferGeometry();
    for (const [name, data, count] of [
      ["position", vertices, 3],
      ["normal", normals, 3],
      ["finish", finish, 4],
      ["wear", worn, 1],
    ]) {
      g.setAttribute(name, new THREE.Float32BufferAttribute(data, count));
    }
    const body = new THREE.Mesh(g, mat);
    parent.add(body);
    return body;
  }
  return { part, plate, box, cylinder, round, bolt, bake };
}

function receiver(base) {
  const { box, cylinder, plate, bolt, round, part } = base;
  // Upper and lower receiver, stock comb, and ejection mechanism.
  box(shadow, [0, -7.7, -5], [6.6, 6.25, 38], 1.3);
  box(charcoal, [0, -9.7, 2], [5.8, 5.6, 23], 0.8);
  box(steel, [0, -7.32, 11.2], [5.7, 4.8, 7.7], 0.7);
  box(rubber, [0, -8.62, 16.8], [5.5, 5, 5], 0.92, [], 0.17);
  box(shadow, [0, -7.8, 12], [6, 5.2, 0.35], 0.9);
  for (const x of [-1, 1]) {
    box(steel, [x * 2.94, -6.8, 7.4], [1.1, 3.8, 5.7], 0.37);
    box(steel, [x * 3.13, -8.9, 5.7], [1.2, 1.4, 10.5], 0.25);
    box(shadow, [x * 2.2, -4.55, 4], [1.32, 0.8, 17], 0.21);
    box(charcoal, [x * 2.4, -7.1, -5], [2.8, 4.4, 20.1], 0.41);
    box(steel, [x * 2.05, -6.7, -22], [2.8, 5.8, 15], 0.54);
  }
  // Scalloped ceramic armor over the left side of the receiver.
  plate(
    ivory,
    [-3.91, -6.7, -5],
    [
      [-10, 1.2],
      [-8, 1.84],
      [8.24, 1.84],
      [9.1, 1.2],
      [9.1, 0.2],
      [7.6, -1.52],
      [-2, -1.52],
      [-3, -2.7],
      [-8.4, -2.7],
      [-10, -1.3],
    ],
    0.32,
    left,
  );
  box(shadow, [-4.12, -6.31, -8], [7, 0.72, 0.03], 0.1, left);
  box(steel, [-4.22, -6.32, -7.6], [4.4, 0.57, 0.2], 0.1, left);
  for (let i = 0; i < 7; i++) box(shadow, [-4.34, -6.31, -9.3 + i * 0.3], [0.1, 0.43, 0.04], 0, left);
  box(charcoal, [-4.64, -6.31, -6.1], [1.25, 0.91, 0.82], 0.17, left);
  for (const z of [-13.8, 2.5]) bolt([-4.13, -5.8, z], 0.23, true);
  for (let i = 0; i < 3; i++)
    box(shadow, [-4.12, -7.69, -13.3 + i * 0.61], [0.26, 1.19, 0.03], 0.06, left);
  box(shadow, [-3.76, -9.56, 0], [7.9, 1.73, 0.25], 0.32, left);
  for (let i = 0; i < 3; i++)
    box(i === 0 ? orange : alloy, [-3.96, -9.56, -3.1 + i * 0.44], [0.22, 1.2, 0.05], 0, left);
  // Ribbed under-barrel guard, top and side accessory rails.
  cylinder(charcoal, [0, -7.25, -30], 1.42, 13);
  cylinder(shadow, [0, -7.25, -36.3], 1.58, 4);
  cylinder(alloy, [0, -7.25, -34.45], 1.68, 0.24);
  for (let i = 0; i < 4; i++) cylinder(steel, [0, -7.25, -37.4 + i * 0.55], 1.63, 0.26);
  box(charcoal, [0, -7.32, -23], [6.9, 6.27, 13.7], 1.15);
  box(steel, [0, -7.34, -29.7], [7.1, 6.34, 0.88], 1.28);
  box(brass, [0, -7.34, -29.05], [7.03, 6.34, 0.31], 1.28);
  for (let i = 0; i < 6; i++) {
    box(shadow, [-3.49, -5.9, -27.6 + i * 2.14], [1.6, 0.75, 0.08], 0.17, left);
    box(shadow, [-3.49, -8.85, -27.6 + i * 2.14], [1.6, 0.75, 0.08], 0.17, left);
  }
  box(shadow, [0, -4.21, -10], [3.95, 0.67, 38], 0.15);
  for (let i = 0; i < 33; i++)
    box(i === 2 ? brass : steel, [0, -3.91, -28.5 + i * 1.15], [4.41, 0.49, 0.62], 0.14);
  box(shadow, [0, -4.6, -27], [5.44, 0.65, 2.43], 0.16);
  box(charcoal, [0, -3.44, -27], [1.43, 1.56, 1.4], 0.3);
  // Insulated forward battery and a lower control grip.
  box(charcoal, [0, -13.3, -7], [5.7, 5.88, 9.22], 0.82);
  box(shadow, [0, -14, 5.3], [4.28, 9.6, 5.9], 0.87, [0.28, 0, 0], 0.09);
  for (let i = 0; i < 6; i++) box(shadow, [0, -14.6 - i * 0.53, -7.2], [5.98, 0.18, 8.67], 0.09);
  // Trigger hand: articulated fingers wrap the base of the control grip.
  round(rubber, [3.8, -12, 6.1], [3.6, 4.93, 5.28], [0.07, 0.08, 0.06], -1);
  round(0x353d3d, [4.4, -11.33, 6.48], [2.88, 3.92, 5.02], [0.14, 0, 0], -0.8);
  round(rubber, [2.05, -10.33, 8.62], [3.46, 2.51, 3.91], [-0.28, 0, 0], -1);
  round(0x393f40, [-2.76, -11.36, 6.52], [1.81, 1.57, 4.01], [0.11, 0.08, -0.04], -1);
  round(rubber, [-3.39, -10.73, 3.37], [1.11, 1.22, 2.36], [0.27, 0.33, -0.37], -0.7);
  for (let i = 0; i < 4; i++) {
    box(charcoal, [5.88, -8.64, 4 + i * 1.85], [1.69, 0.93, 1.52], 0.4, [0.15, 0.07, -0.5], 0.15);
    round(rubber, [6.09, -9.36, 4 + i * 1.85], [1.23, 1.34, 1.01], [], 0.02);
  }
  // A captive orange line runs behind the battery socket.
  const lead = new THREE.CatmullRomCurve3(
    [
      [-3.72, -8.16, 2.15],
      [-4.02, -8.51, 3.77],
      [-4.17, -7.11, 5.12],
      [-3.88, -6.06, 5.53],
      [-3.41, -5.54, 6.41],
    ].map((v) => new THREE.Vector3(...v)),
  );
  part(new THREE.TubeGeometry(lead, 21, 0.155, 7, false), orange, [0, 0, 0], [], 0.12);
  cylinder(charcoal, [-3.86, -8.23, 2.23], 0.31, 0.75, left);
  cylinder(shadow, [-3.48, -5.66, 6.26], 0.29, 0.56, left);
  box(orange, [-3.68, -9.88, 3], [2.17, 0.74, 0.39], 0.21, left);
  cylinder(steel, [-3.69, -9.88, 4.29], 0.54, 0.42, left);
  bolt([-3.91, -9.88, 4.29], 0.27, true);
}

function sight(base) {
  const { box, part, plate, cylinder, bolt } = base;
  // Multi-layered recoil hood, clipped glass, windage and elevation dials.
  box(shadow, [0, -3.53, 0.2], [7.45, 1.08, 9.75], 0.34);
  box(steel, [0, -3.11, 0.23], [7.16, 1.11, 8.74], 0.18);
  box(shadow, [0, -2.62, 0], [7.38, 0.5, 7.3], 0.14);
  box(steel, [0, -3.27, 4.5], [6.88, 1.32, 1.11], 0.32);
  for (const x of [-2.74, 2.74]) bolt([x, -3.22, 5.17], 0.33);
  function hood(color, a, b, r, t, depth, z, bevel) {
    function path(x, y, k) {
      return new THREE.Shape(
        [
          [x - k, y],
          [-x + k, y],
          [-x, y - k],
          [-x, -y + k],
          [-x + k, -y],
          [x - k, -y],
          [x, -y + k],
          [x, y - k],
        ].map(([u, v]) => new THREE.Vector2(u, v)),
      );
    }
    const ring = path(a, b, r);
    ring.holes.push(path(a - t, b - t, Math.max(0.04, r - t * 0.54)));
    const g = new THREE.ExtrudeGeometry(ring, {
      steps: 1,
      depth,
      bevelEnabled: true,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
    });
    part(g, color, [0, 0, z - depth / 2], [], 0.88, true);
  }
  hood(charcoal, 3.73, 3.01, 1.04, 0.76, 5.76, -0.16, 0.098);
  hood(steel, 3.86, 3.13, 1.05, 0.64, 1.33, -2.32, 0.066);
  hood(steel, 3.84, 3.12, 1.03, 0.7, 1.47, 2.31, 0.071);
  hood(shadow, 3.71, 3.01, 0.94, 0.68, 0.2, 3.15, 0.036);
  hood(steel, 3.64, 2.93, 0.93, 0.45, 0.07, 3.29, 0.044);
  hood(alloy, 3.67, 2.97, 0.96, 0.077, 0.05, 3.37, 0.01);
  for (const side of [-1, 1]) {
    const x = side * 3.38;
    for (const y of [-1.68, 1.68]) bolt([x, y, 3.39], 0.16);
    box(steel, [side * 3.59, -2.08, 0], [0.92, 2.67, 6.22], 0.33);
    box(rubber, [side * 3.84, -2.93, 0.27], [0.54, 1.03, 6.47], 0.21);
  }
  for (const z of [-1, 1]) {
    cylinder(shadow, [-3.9, 0.14, z * 0.32], 1.23, 0.34, left);
    cylinder(steel, [-4.34, 0.14, z * 0.32], 1.12, 0.62, left);
  }
  cylinder(brass, [-4.59, 0.14, 0], 1.31, 0.21, left);
  cylinder(charcoal, [-4.96, 0.14, 0], 1.38, 0.42, left);
  cylinder(alloy, [-5.24, 0.14, 0], 1.17, 0.12, left);
  cylinder(shadow, [-5.31, 0.14, 0], 0.96, 0.06, left);
  for (let i = 0; i < 16; i++) {
    const t = (i * PI) / 8;
    box(steel, [-4.97, 0.14 + 1.38 * Math.cos(t), 1.38 * Math.sin(t)], [0.47, 0.18, 0.24], 0, [t, 0, 0]);
  }
  for (let i = 0; i < 5; i++)
    box(i === 0 ? orange : steel, [-4.22, -2.45, -2.3 + i * 1.18], [0.49, 1.13, 0.57], 0.17);
  box(charcoal, [0, -4.31, 7.26], [6.67, 2.15, 5.27], 0.52);
  box(steel, [0, -4.07, 7.77], [6.38, 2.17, 4.34], 0.51);
  // Rear battery gauge and digital shot readout.
  plate(
    charcoal,
    [0, -3.82, 10],
    [
      [-2.56, 1.82],
      [2.43, 1.82],
      [3.07, 1.16],
      [3.07, -1.36],
      [2.55, -1.89],
      [-2.51, -1.89],
      [-3.11, -1.29],
      [-3.11, 1.21],
    ],
    0.66,
  );
  box(shadow, [0, -3.75, 10.37], [4.26, 2.88, 0.16], 0.22);
  for (const x of [-2.56, 2.52]) {
    bolt([x, -2.88, 10.4], 0.224);
    bolt([x, -4.58, 10.4], 0.224);
  }
  box(shadow, [0, -6.98, 10.66], [5.21, 0.79, 0.77], 0.22);
  for (let i = 0; i < 7; i++)
    box(i === 0 ? orange : steel, [-2.03 + i * 0.67, -6.98, 11.03], [0.42, 0.53, 0.2], 0.08);
  box(steel, [0, -7.09, 12.1], [5.29, 2.23, 2.54], 0.67);
  box(shadow, [0, -6.87, 12.21], [4.63, 1.7, 2.67], 0.48);
  box(steel, [0, -6.15, 12.13], [3.35, 0.41, 1.96], 0.12);
  for (let i = 0; i < 4; i++)
    box(i === 2 ? brass : shadow, [0, -5.89, 11.32 + i * 0.49], [2.88, 0.04, 0.21]);
  box(steel, [0, -8.46, 15.99], [4.7, 3.11, 5.02], 0.87);
  for (let i = 0; i < 8; i++) box(charcoal, [0, -6.68, 14.23 + i * 0.69], [4, 0.62, 0.43], 0.23);
  box(shadow, [0, -8.58, 19.55], [5.64, 5.35, 0.34], 0.92);
  box(steel, [0, -8.58, 19.71], [5.32, 4.95, 0.23], 0.85);
  box(rubber, [0, -8.64, 19.92], [4.72, 4.25, 0.28], 0.76, [], 0.26);
  for (const x of [-1.59, 1.59]) bolt([x, -7.37, 20.15], 0.29);
  for (let i = 0; i < 4; i++) box(steel, [0, -7.36 - i * 0.45, 20.11], [1.54, 0.18, 0.19], 0.079);
  for (const x of [-2.54, 2.54]) box(brass, [x, -6.67, 15.03], [0.44, 1.11, 1.94], 0.17);
}

// Staggered padded knuckles, hand wrap and articulated thumb over the guard.
// The entire support arm can release the fore-end to cycle a fresh cell.
function support(hand) {
  const { box, round, part, cylinder } = hand;
  const glove = 0x373c3d,
    fabric = 0x4b5558,
    sleeve = 0x455154;
  const a = new THREE.Vector3(-3, -12, -20.5);
  const b = new THREE.Vector3(-22, -25, 9);
  const axis = a.clone().sub(b).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  function band(t, length, r1, r2, c, shine = -1) {
    const g = new THREE.CylinderGeometry(r1, r2, length, 16);
    part(g.applyQuaternion(q), c, a.clone().lerp(b, t).toArray(), [], shine);
  }
  // A slightly twisted shell with displaced folds keeps the sleeve soft.
  const shell = new THREE.CylinderGeometry(5.22, 7.03, 28, 26, 24);
  const pos = shell.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = pos.getY(i),
      a = Math.atan2(x, z);
    const crease = Math.sin(y * 1.27 + 2.37 * Math.sin(a * 2 + 0.091 * y));
    const gathered =
      1 + 0.035 * Math.sin(y * 0.85 + a * 3) + 0.054 * crease + 0.027 * Math.sin(y * 2.2 - a);
    pos.setXYZ(i, x * gathered, y, z * gathered);
  }
  shell.computeVertexNormals();
  part(shell.applyQuaternion(q), sleeve, a.clone().lerp(b, 0.693).toArray(), [], -1);
  band(0.441, 0.72, 5.89, 6.23, fabric);
  band(0.426, 0.28, 5.86, 6.13, glove);
  band(0.304, 5.27, 5.53, 6, glove);
  band(0.316, 3.1, 5.91, 6.05, rubber);
  band(0.32, 1.33, 6.1, 6.06, steel);
  band(0.25, 0.47, 5.86, 5.79, charcoal);
  band(0.216, 1.32, 5.38, 5.6, fabric);
  band(0.199, 0.33, 5.49, 5.42, brass);
  band(0.157, 4.81, 4.53, 5.37, rubber);
  for (let j = 0; j < 4; j++) band(0.108 + 0.02 * j, 0.5, 4.6 + 0.24 * j, 4.69 + 0.24 * j, glove);
  round(rubber, [-3.5, -11.02, -19.8], [3.25, 3.84, 6.1], [0.11, -0.34, 0.3], -1);
  round(glove, [-4.12, -10.4, -19.94], [2.96, 3.14, 5.77], [0.21, -0.23, 0.34], -1);
  round(fabric, [-5.14, -9.34, -19.59], [2.33, 2, 3.73], [0.15, -0.16, 0.33], -1);
  for (let i = 0; i < 4; i++) {
    const z = -23.8 + i * 2.1;
    round(shadow, [0.24, -11.93, z], [4.53, 1.59, 1.18], [0, 0.03, 0.08], -0.8);
    round(glove, [3.58, -10.12, z], [1.58, 2.72, 1.1], [0, 0.07, -0.13], -1);
    round(rubber, [3.59, -7.76, z], [1.43, 1.38, 1.17], [0.11, 0, 0.12]);
    round(rubber, [-6.38, -10.35, z], [1.09, 1.58, 1.21], [0.17, 0.12, -0.1], -0.6);
    box(fabric, [-7.17, -10.24, z], [0.58, 1.87, 1.65], 0.23, [0.04, 0, -0.14], 0.16);
  }
  round(glove, [-4.54, -7.95, -18.51], [1.97, 2.42, 3.36], [0.55, 0, 0.08], -1);
  round(rubber, [-4.46, -6.31, -20.37], [1.35, 1.54, 3], [0.37, 0, 0], -0.9);
  round(fabric, [-4.55, -6.07, -20.66], [1.27, 1.53, 2.61], [0.37, 0, 0], -1);
  round(rubber, [-4.16, -5.21, -23.46], [1.27, 1.32, 2.14], [0.23, 0.18, 0], -0.65);
  for (let i = 0; i < 3; i++) {
    cylinder(shadow, [-4.43, -5.67 + 0.17 * i, -21.4 - 0.43 * i], 1.37, 0.17, [0.29, 0, 0], 14, 0);
    box(rubber, [-6.79, -8.29, -18.89 + 0.76 * i], [0.84, 0.51, 0.27], 0.1, [0.12, -0.46, 0.65], 0.15);
  }
}

function decal(parent, map, w, h, x, y, z, rotation = [], opacity = 1) {
  const mat = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    opacity,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rotation[0] || 0, rotation[1] || 0, rotation[2] || 0);
  parent.add(mesh);
  return mesh;
}

function graphics(rig) {
  const stamps = surface(1024, 256, (c) => {
    c.fillStyle = "#21292c";
    c.font = "900 90px Arial, sans-serif";
    c.fillText("KM–08    //    TIDELINE", 20, 95);
    c.font = "700 38px monospace";
    c.fillText("01 5582 × 4210     •     PACIFIC SALVAGE", 21, 153);
    c.fillRect(20, 167, 953, 4);
    for (let i = 0; i < 75; i++)
      if (i % 7 < 3 || i % 3 === 1) c.fillRect(20 + i * 6, 182, (i % 4) + 2, 53);
    c.font = "bold 46px monospace";
    c.fillText("∆  KINETIC CELL", 525, 223);
  });
  decal(rig, stamps, 6.89, 2.14, -4.15, -6.54, -1.02, left);
  const warning = surface(512, 128, (c) => {
    c.fillStyle = "#f2af45";
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(i * 30 + 12, 24);
      c.lineTo(i * 30 + 34, 24);
      c.lineTo(i * 30 + 19, 108);
      c.lineTo(i * 30 - 3, 108);
      c.fill();
    }
    c.fillStyle = "#f5ecdd";
    c.font = "bold 64px monospace";
    c.fillText("CAUTION", 146, 89);
  });
  decal(rig, warning, 3.97, 0.83, -3.93, -9.52, 1.02, left);
  const badge = surface(512, 128, (c) => {
    c.fillStyle = "#cdd5d8";
    c.font = "bold 76px monospace";
    c.fillText("T-4 // 15", 32, 96);
  });
  decal(rig, badge, 3.34, 0.39, 0, 2.715, 3.39);

  // Recessed holographic glass and projected amber reticle.
  const lens = surface(256, 256, (c) => {
    const bg = c.createLinearGradient(67, 0, 162, 256);
    bg.addColorStop(0, "rgba(120,203,242,.65)");
    bg.addColorStop(0.35, "rgba(41,106,135,.23)");
    bg.addColorStop(0.72, "rgba(212,107,26,.16)");
    bg.addColorStop(1, "rgba(255,160,33,.5)");
    c.fillStyle = bg;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = "rgba(219,242,250,.18)";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(83, 0);
    c.lineTo(0, 196);
    c.fill();
    const edge = c.createRadialGradient(128, 128, 50, 128, 128, 146);
    edge.addColorStop(0, "#0000");
    edge.addColorStop(1, "rgba(4,16,27,.59)");
    c.fillStyle = edge;
    c.fillRect(0, 0, 256, 256);
  });
  decal(rig, lens, 6.31, 4.99, 0, 0, -1.32);
  const dot = surface(256, 256, (c) => {
    c.translate(128, 128);
    c.shadowColor = "#ff5600";
    c.shadowBlur = 15;
    c.strokeStyle = "#ff821e";
    c.lineWidth = 10;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.arc(0, 0, 57, 0.15, PI / 2 - 0.15);
      c.moveTo(64, 0);
      c.lineTo(88, 0);
      c.stroke();
      c.rotate(PI / 2);
    }
    c.fillStyle = "#ff5515";
    c.beginPath();
    c.arc(0, 0, 10, 0, PI * 2);
    c.fill();
  });
  const reticle = decal(rig, dot, 2.62, 2.62, 0, 0, 0.12);
  reticle.renderOrder = 2;
  // Build the ammo atlas once. Offset only when the chamber count changes.
  const meter = surface(2048, 1024, (c) => {
    for (let i = 0; i <= 8; i++) {
      c.save();
      c.translate((i % 4) * 512, Math.floor(i / 4) * 336);
      c.fillStyle = "#071117";
      c.fillRect(0, 0, 512, 336);
      const accent = i > 2 ? "#b1edf4" : "#ff8235";
      c.fillStyle = accent;
      c.shadowColor = accent;
      c.shadowBlur = 6;
      c.font = "bold 202px monospace";
      c.fillText("0" + i, 37, 202);
      c.font = "bold 60px monospace";
      c.fillText("/08", 345, 187);
      c.font = "bold 43px monospace";
      c.fillText("PWR", 355, 104);
      for (let j = 0; j < 8; j++) {
        c.fillStyle = j < i ? accent : "#213035";
        c.fillRect(38 + j * 55, 226, 42, 25);
      }
      c.restore();
    }
  });
  meter.repeat.set(0.248, 0.322);
  decal(rig, meter, 3.85, 2.55, 0, -3.75, 10.57);
  return { reticle, meter };
}

function muzzle(rig) {
  const corona = surface(256, 256, (c) => {
    c.translate(128, 128);
    const g = c.createRadialGradient(0, 0, 1, 0, 0, 128);
    g.addColorStop(0, "#ffffef");
    g.addColorStop(0.085, "#ffebb6");
    g.addColorStop(0.21, "#ffa744cc");
    g.addColorStop(0.42, "#ff731646");
    g.addColorStop(1, "#fe661100");
    c.fillStyle = g;
    c.fillRect(-128, -128, 256, 256);
    for (let i = 0; i < 11; i++) {
      c.rotate(2.38);
      c.beginPath();
      c.moveTo(-2, 0);
      c.lineTo(0, 47 + i * 7);
      c.lineTo(6, 10);
      c.closePath();
      c.fillStyle = i % 2 ? "#ff872684" : "#fff3a799";
      c.fill();
    }
  });
  const flare = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: corona,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  flare.position.set(0, -7.23, -40);
  rig.add(flare);
  return flare;
}

export function createCarbine() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(53, 1.6, 0.22, 150);
  const rig = new THREE.Group();
  scene.add(rig);
  const mat = material();
  const base = assembly(rig, mat);
  receiver(base);
  sight(base);
  base.bake();
  const hand = assembly(rig, mat);
  support(hand);
  const arm = hand.bake();
  const cell = assembly(rig, mat);
  cell.box(steel, [0, -18.1, -6.87], [6.1, 4.8, 8.4], 0.78);
  cell.box(brass, [0, -19.45, -6.87], [6.49, 0.49, 8.64], 0.62);
  cell.box(shadow, [0, -20.1, -6.87], [6.79, 1.05, 8.86], 0.67);
  const magazine = cell.bake();
  const flare = muzzle(rig);
  const { meter, reticle } = graphics(rig);
  let lastSteps = 0,
    walk = 0,
    lastYaw,
    sway = 0;
  return function renderWeapon(renderer, s, dt = 1 / 60, ads = 0) {
    const t = s.time;
    const reload = s.reload ? clamp(1 - s.reload / 1.3) : 0;
    const swap = ramp(0.005, 0.23, reload) * (1 - ramp(0.73, 0.99, reload));
    const remove = ramp(0.23, 0.46, reload) * (1 - ramp(0.53, 0.71, reload));
    const recoil = clamp(s.burst / 0.11);
    const kick = Math.sin(Math.pow(recoil, 0.78) * 2.14);
    const hip = 1 - ads * (1 - swap);
    const response = 1 - Math.exp(-Math.min(dt, 0.1) * 12);
    walk += (Math.min(1, Math.abs(lastSteps - s.steps) * 10) - walk) * response;
    lastSteps = s.steps;
    const yaw = s.player.angle;
    const delta = lastYaw === undefined ? 0 : yaw - lastYaw;
    lastYaw = yaw;
    sway += (Math.max(-1, Math.min(1, delta * 11)) - sway) * response;
    const wave = Math.sin(s.steps) * walk;
    const lift = Math.cos(2 * s.steps) * walk;
    rig.position.set(
      (12.27 + wave * 0.38 + 0.56 * sway + Math.sin(t * 1.5) * 0.12) * hip - swap * 3,
      (-5.89 + Math.cos(t * 1.87) * 0.14 + lift * 0.22 - walk * 0.46) * hip + kick * 0.48 + swap * 2.51,
      -35.3 + hip * 1.2 + kick * 1.64 - swap * 5.56,
    );
    rig.rotation.set(
      (0.092 + lift * 0.006 - walk * 0.024) * hip + kick * 0.066 + swap * 0.23,
      (0.131 + wave * 0.008 + sway * 0.07) * hip + swap * 0.23,
      (-0.105 + wave * 0.018 - sway * 0.019) * hip - swap * 0.82 + kick * 0.032,
      "YXZ",
    );
    const grip = ramp(0.02, 0.24, reload) * (1 - ramp(0.73, 0.96, reload));
    arm.position.set(-grip * 0.8, -grip * 6.4 - remove * 18, grip * 13.25 + remove * 2);
    magazine.position.set(0, -remove * 18, remove * 2);
    const charge = s.ammo;
    meter.offset.set(
      (charge % 4) * 0.25 + 0.001,
      1 - ((Math.floor(charge / 4) + 1) * 336) / 1024 + 0.003,
    );
    reticle.material.opacity = 0.85 - swap * 0.83;
    flare.visible = recoil > 0.16;
    flare.material.rotation = charge * 1.8;
    flare.material.opacity = recoil;
    flare.scale.setScalar(28 * recoil + 6);
    mat.uniforms.uFire.value = recoil * recoil;
    camera.aspect = renderer.domElement.width / renderer.domElement.height;
    camera.updateProjectionMatrix();
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(scene, camera);
    renderer.autoClear = clear;
  };
}
