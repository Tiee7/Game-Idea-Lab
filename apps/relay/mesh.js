import * as THREE from "../vendor/three.module.min.js";

const colors = new Map();
function linear(hex) {
  if (!colors.has(hex)) colors.set(hex, new THREE.Color(hex).toArray());
  return colors.get(hex);
}

// A single vertex-colored mesh per static assembly. Most of the fine detail
// (cables, traffic studs, guard rail bolts) never needs a separate draw call.
export function batch() {
  const positions = [],
    colors = [];
  function tri(a, b, c, color, factor = 1) {
    positions.push(...a, ...b, ...c);
    const [r, g, bl] = linear(color);
    for (let i = 0; i < 3; i++) colors.push(r * factor, g * factor, bl * factor);
  }
  function quad(a, b, c, d, color, factor = 1) {
    tri(a, b, d, color, factor);
    tri(b, c, d, color, factor);
  }
  function mesh(g, color, pos, rot = [], lit = false) {
    g.rotateX(rot[0] || 0);
    g.rotateY(rot[1] || 0);
    g.rotateZ(rot[2] || 0);
    g.translate(...pos);
    const { position: p, normal: n } = g.attributes;
    const vert = (i) => [p.getX(i), p.getY(i), p.getZ(i)];
    const id = (i) => (g.index ? g.index.getX(i) : i);
    for (let i = 0; i < (g.index?.count ?? p.count); i += 3) {
      const a = id(i);
      const light = lit ? 0.62 + Math.max(0, n.getZ(a) * 0.42 + n.getY(a) * 0.63 - n.getX(a) * 0.26) : 1;
      tri(vert(a), vert(id(i + 1)), vert(id(i + 2)), color, light);
    }
  }
  function box(color, x, y, z, w, h, d, rot = [], lit = true) {
    mesh(new THREE.BoxGeometry(w, h, d), color, [x, y, z], rot, lit);
  }
  function pipe(color, a, b, r, sides = 5) {
    const start = new THREE.Vector3(...a),
      end = new THREE.Vector3(...b);
    const axis = end.clone().sub(start),
      mid = start.add(end).multiplyScalar(0.5);
    const g = new THREE.CylinderGeometry(r, r, axis.length(), sides);
    g.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()),
    );
    mesh(g, color, mid.toArray());
  }
  function bake(parent, material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const mat = material || new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const result = new THREE.Mesh(g, mat);
    parent.add(result);
    return result;
  }
  return { tri, quad, box, mesh, pipe, bake };
}
export function painted(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
export function label(parent, map, w, h, x, y, z, tilt = 0) {
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  plane.position.set(x, y, z);
  plane.rotation.x = tilt;
  parent.add(plane);
  return plane;
}
