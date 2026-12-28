import * as THREE from "../vendor/three.module.min.js";

export function seed(n) {
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function map(w, h, paint) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function halo() {
  return map(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#fffeff");
    g.addColorStop(0.13, "#ffffffd2");
    g.addColorStop(0.39, "#ffffff39");
    g.addColorStop(1, "#fff0");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}

export function shine(parent, tex, hex, width, x, y, z) {
  const light = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex,
      color: hex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  light.position.set(x, y, z);
  light.scale.setScalar(width);
  parent.add(light);
  return light;
}

// Static triangulated facets carry the sun and sky colors in their vertices.
// One draw per assembly even for the floating citadels and their groves.
export function facets() {
  const pts = [],
    colors = [];
  const library = new Map();
  function tone(tint) {
    if (!library.has(tint)) library.set(tint, new THREE.Color(tint));
    return library.get(tint);
  }
  function tri(a, b, c, tint, gain = 1) {
    pts.push(...a, ...b, ...c);
    const color = tone(tint);
    for (let j = 0; j < 3; j++) colors.push(color.r * gain, color.g * gain, color.b * gain);
  }
  function quad(a, b, c, d, tint, gain = 1) {
    tri(a, b, c, tint, gain);
    tri(a, c, d, tint, gain);
  }
  function add(g, tint, pos, turn = [0, 0, 0], lit = true) {
    const p = g.attributes.position,
      n = g.attributes.normal;
    const angles = new THREE.Euler(...turn);
    g.applyQuaternion(new THREE.Quaternion().setFromEuler(angles));
    g.translate(...pos);
    const get = (i) => (g.index ? g.index.getX(i) : i);
    const vertex = (i) => [p.getX(i), p.getY(i), p.getZ(i)];
    for (let i = 0; i < (g.index?.count ?? p.count); i += 3) {
      const j = get(i);
      const direct = 0.78 * n.getX(j) + 0.53 * n.getY(j) + 0.11 * n.getZ(j);
      const shade = lit ? 0.58 + 0.19 * n.getY(j) + Math.max(0, direct) * 0.67 : 1;
      tri(vertex(j), vertex(get(i + 1)), vertex(get(i + 2)), tint, shade);
    }
  }
  function box(tint, x, y, z, a, b, c, turn, lit = true) {
    add(new THREE.BoxGeometry(a, b, c), tint, [x, y, z], turn, lit);
  }
  function pillar(tint, x, y, z, rt, rb, h, sides = 9) {
    add(new THREE.CylinderGeometry(rt, rb, h, sides), tint, [x, y, z]);
  }
  function rod(tint, a, b, r, sides = 5) {
    const A = new THREE.Vector3(...a),
      B = new THREE.Vector3(...b);
    const d = B.clone().sub(A),
      q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    const tube = new THREE.CylinderGeometry(r, r, d.length(), sides);
    add(tube.applyQuaternion(q), tint, A.lerp(B, 0.5).toArray());
  }
  function ring(tint, x, y, z, r, section, turn, arc = Math.PI * 2) {
    add(new THREE.TorusGeometry(r, section, 5, 48, arc), tint, [x, y, z], turn);
  }
  function finish(parent) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const m = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true }),
    );
    parent.add(m);
    return m;
  }
  return { tri, quad, add, box, pillar, rod, ring, finish };
}

export function glider(scene, glow) {
  const frame = new THREE.Group(),
    craft = facets();
  const { add, tri, quad, box, rod, ring } = craft;
  const white = 0xfaf7e8,
    shadow = 0x8ba4bf,
    dark = 0x172944,
    navy = 0x0f2041;
  const gold = 0xe79d39,
    shining = 0xffee96,
    sky = 0x1d9bad;
  const trail = [];
  const body = [
    [-1.96, 0.02, 0.03],
    [-1.34, 0.22, 0.132],
    [-0.93, 0.28, 0.14],
    [-0.26, 0.33, 0.31],
    [0.19, 0.34, 0.365],
    [0.68, 0.307, 0.247],
    [1.11, 0.21, 0.101],
    [1.48, 0.123, 0],
  ];
  for (const sign of [-1, 1]) {
    const p = (x, y, z) => [x * sign, y, z];
    function spine([z, w, h]) {
      return [
        p(0, h + 0.012, z),
        p(w * 0.59, h * 0.91, z),
        p(w, h * 0.19, z),
        p(w * 0.94, -0.146, z),
        p(0, -0.227, z),
      ];
    }
    for (let i = 1; i < body.length; i++) {
      const a = spine(body[i - 1]),
        b = spine(body[i]);
      for (let j = 1; j < 5; j++) {
        const tint =
          j === 1
            ? i >= 3 && i <= 5
              ? navy
              : white
            : j === 2
              ? i >= 3 && i <= 5
                ? 0x25647c
                : shadow
              : j === 3
                ? sky
                : dark;
        quad(a[j - 1], a[j], b[j], b[j - 1], tint, sign > 0 ? 1.09 : 0.78);
      }
      rod(gold, a[1], b[1], 0.013, 4);
    }
    // Leading foil and the swept tail. Upper facets are warm, undersides blue.
    const root = p(0.193, 0.025, -1.13),
      mid = p(0.788, 0.115, -0.15),
      tip = p(2.77, 0.43, 1.29);
    const back = p(2.54, 0.197, 1.684),
      inner = p(0.65, -0.027, 0.8),
      join = p(0.164, -0.017, 0.89);
    tri(root, mid, tip, white, 0.96);
    tri(root, join, mid, shadow);
    quad(mid, tip, back, inner, white, sign > 0 ? 1.02 : 0.83);
    tri(mid, join, inner, shadow);
    rod(gold, root, tip, 0.036, 6);
    rod(white, tip, back, 0.026, 5);
    rod(navy, back, inner, 0.071);
    rod(gold, back, inner, 0.038);
    tri(p(1.04, 0.13, 0.14), p(2.679, 0.456, 1.259), p(2.292, 0.209, 1.501), 0x138b99);
    tri(p(1.133, 0.15, 0.23), p(2.482, 0.437, 1.134), p(2.26, 0.246, 1.35), 0x15435d);
    tri(p(2.7, 0.42, 1.27), p(2.57, 0.28, 1.62), p(2.89, 0.674, 1.751), gold);
    for (let k = 0; k < 5; k++) {
      const u = k * 0.279;
      const a = p(0.797 + u, 0.048 + u * 0.085, 0.21 + u * 0.598),
        b = p(1.131 + u, 0.033 + u * 0.078, 0.45 + u * 0.647);
      const c = p(1.228 + u, 0.038 + u * 0.11, 1.28 + u * 0.39),
        d = p(0.97 + u, 0.044 + u * 0.19, 1.185 + u * 0.362);
      quad(a, b, c, d, k % 2 ? white : 0xd2dfe4);
      rod(shadow, c, d, 0.041, 4);
      rod(gold, d, a, 0.015, 4);
      rod(k === 0 ? gold : dark, d, c, 0.017, 4);
    }
    // Split vertical fins and recessed turbine rings.
    const x = 0.528 * sign;
    add(
      new THREE.CylinderGeometry(0.202, 0.076, 1.73, 12),
      shadow,
      [x, 0.04, 0.38],
      [Math.PI / 2, 0, 0],
    );
    add(new THREE.CylinderGeometry(0.183, 0.213, 0.26, 12), dark, [x, 0.03, 1.232], [Math.PI / 2, 0, 0]);
    ring(gold, x, 0.03, 1.325, 0.194, 0.032);
    ring(0x48eaff, x, 0.03, 1.371, 0.143, 0.024);
    add(new THREE.CircleGeometry(0.116, 18), 0xd6ffff, [x, 0.03, 1.39], [], false);
    tri(p(0.426, 0.086, 0.25), p(0.637, 0.117, 1.206), p(0.905, 0.753, 1.5), white);
    tri(p(0.544, 0.28, 0.612), p(0.561, 0.11, 1.195), p(0.857, 0.734, 1.483), 0x1a5479);
    rod(gold, p(0.905, 0.753, 1.5), p(0.637, 0.117, 1.206), 0.023);
    rod(navy, p(0.905, 0.753, 1.5), p(0.426, 0.086, 0.25), 0.029);
    shine(frame, glow, 0x4ceeff, 1.29, x, 0.03, 1.477);
    shine(frame, glow, 0xffdb74, 0.51, 2.79 * sign, 0.47, 1.58);
    const plume = new THREE.Mesh(
      new THREE.ConeGeometry(0.132, 1, 10).rotateX(Math.PI / 2).translate(0, 0, 0.5),
      new THREE.MeshBasicMaterial({
        color: 0x6cffff,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    plume.position.set(x, 0.026, 1.422);
    trail.push(plume);
    frame.add(plume);
  }
  box(navy, 0, 0.019, 0.813, 0.301, 0.212, 0.784);
  for (let j = 0; j < 6; j++)
    box(gold, 0, 0.298 - j * 0.037, 0.584 + j * 0.092, 0.31, 0.042, 0.034, [0.39, 0, 0]);
  add(new THREE.OctahedronGeometry(0.091), shining, [0, 0.184, 1.01]);
  craft.finish(frame);
  scene.add(frame);
  return (s) => {
    const tilt = 0.398 + Math.cos(s.elapsed * 2.28) * 0.011;
    frame.position.set(s.x, s.y + Math.sin(s.elapsed * 2.28) * 0.038, 0);
    frame.rotation.set(tilt + s.vy * 0.027, -s.vx * 0.035, -s.vx * 0.047, "YXZ");
    const size = Math.max(0.64, 0.847 - (s.chapter >= 4 ? 0.092 : 0.03));
    frame.scale.setScalar(size);
    for (const plume of trail)
      plume.scale.z =
        0.941 +
        s.speed * 0.009 +
        Math.cos(s.elapsed * 56) * 0.19 +
        (s.feedback === "perfect" ? s.flash * 1.21 : 0);
  };
}
