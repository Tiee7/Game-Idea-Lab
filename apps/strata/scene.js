import * as THREE from "../vendor/three.module.min.js";
import { glider, halo } from "./model.js";
import { skyline } from "./sky.js";
import { sectors, active, aligned, gate, next } from "./game.js";

// Sight circles and aim input share exactly the camera's projected z=0 plane.
export function renderer(view, reticle) {
  const context = view.getContext("webgl2", { alpha: false, antialias: true });
  const gpu = context ? new THREE.WebGLRenderer({ canvas: view, context, antialias: true }) : null;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(54, 1.6, 0.18, 135);
  const glow = halo();
  const world = gpu ? skyline(scene, glow) : null;
  const fly = gpu ? glider(scene, glow) : null;
  const c = reticle.getContext("2d");
  let w, h, k;
  function resize() {
    // The portable edition briefly hides the game while switching views.
    if (w && (!view.clientWidth || !view.clientHeight)) return;
    const width = view.clientWidth || 800;
    const aspect = width / (view.clientHeight || 500);
    w = Math.min(1500, Math.round(width * Math.min(2, devicePixelRatio)));
    h = Math.round(w / aspect);
    reticle.width = w;
    reticle.height = h;
    gpu?.setSize(w, h, false);
    camera.aspect = aspect;
    const half = Math.max(8 / aspect, 4.9);
    camera.fov = (2 * Math.atan(half / 10) * 180) / Math.PI;
    camera.position.z = 10;
    camera.updateProjectionMatrix();
    k = h / (2 * half);
  }
  resize();
  const xy = (x, y) => [w / 2 + x * k, h / 2 - y * k];
  function point(clientX, clientY) {
    const rect = view.getBoundingClientRect();
    return [
      (((clientX - rect.left) / rect.width - 0.5) * w) / k,
      ((0.5 - (clientY - rect.top) / rect.height) * h) / k,
    ];
  }
  function arc(x, y, r, color, stroke = 0.025, start = 0, len = Math.PI * 2) {
    c.beginPath();
    c.arc(x, y, r * k, start, start + len);
    c.strokeStyle = color;
    c.lineWidth = stroke * k;
    c.stroke();
  }
  function gem(x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x, y - k * r);
    c.lineTo(x + k * r * 0.62, y);
    c.lineTo(x, y + k * r);
    c.lineTo(x - k * r * 0.62, y);
    c.fill();
  }
  function halo2d(x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r * k);
    g.addColorStop(0, color);
    g.addColorStop(1, "#ffbe4000");
    c.fillStyle = g;
    c.fillRect(x - r * k, y - r * k, 2 * r * k, 2 * r * k);
  }
  function fallback(s) {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#143257");
    g.addColorStop(0.53, "#5393b7");
    g.addColorStop(1, "#193149");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let j = 1; j < 140; j++)
      gem((j * 295) % w, (j * 117 + s.distance * 2) % h, j % 5 ? 0.014 : 0.03, "#f0deba");
    const [x, y] = xy(s.x, s.y);
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    c.rotate(s.vx * 0.05);
    c.fillStyle = "#eafcfa";
    c.beginPath();
    c.moveTo(-1.54, 0.35);
    c.lineTo(0, -0.77);
    c.lineTo(1.54, 0.35);
    c.lineTo(0, 0.14);
    c.closePath();
    c.fill();
    c.restore();
    gem(x, y, 0.45, "#124057");
  }
  function render(s) {
    c.clearRect(0, 0, w, h);
    if (gpu) {
      world(s);
      fly(s);
      gpu.render(scene, camera);
    } else fallback(s);
    const spec = sectors[s.chapter],
      forecast = next(s);
    const [u, v] = xy(...active(s)),
      [x, y] = xy(s.x, s.y);
    const progress = s.remaining / spec.period;
    const lit = gate(s);
    const gold = lit ? "#ffe66d" : "#ff813b";
    const turn = s.elapsed * 1.52;
    // Next bearing and powered sectors stay visible behind the active gate.
    for (let j = 0; j < spec.points.length; j++) {
      const [a, b] = xy(...spec.points[j]);
      if (j === s.node && s.status !== "won") continue;
      const connected = s.lit & (1 << j);
      if (connected) {
        halo2d(a, b, 0.75, "#36fbe593");
        arc(a, b, 0.326, "#144955a4", 0.089);
        arc(a, b, 0.326, "#5effdf", 0.05);
        gem(a, b, 0.195, "#125c62");
      } else {
        arc(a, b, 0.335, "#0e385c6d", 0.081);
        arc(a, b, 0.334, "#fffbe3e8", 0.031);
        gem(a, b, 0.149, "#fafce8");
      }
      if (j === forecast) {
        for (let d = 0; d < 4; d++) arc(a, b, 0.52, "#fffbe7", 0.057, (d * Math.PI) / 2 + 0.37, 0.82);
      }
    }
    if (s.status !== "won" && s.status !== "lost") {
      if (!aligned(s)) {
        const angle = Math.atan2(v - y, u - x);
        c.save();
        c.setLineDash([k * 0.11, k * 0.106]);
        c.strokeStyle = "#14395792";
        c.lineWidth = 0.045 * k;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(u, v);
        c.stroke();
        c.restore();
        gem(x + Math.cos(angle) * k * 0.94, y + Math.sin(angle) * k * 0.94, 0.142, "#ffe6a7");
      }
      const r = 1 + progress * 1.07;
      if (lit) halo2d(u, v, 1.89, "#fff47776");
      arc(u, v, 1.006, "#12335296", 0.087);
      arc(u, v, 1.006, lit ? "#fff7a8" : "#ffedc7", 0.038);
      arc(u, v, r, "#101c3c66", 0.073);
      arc(u, v, r, gold, 0.041);
      for (let d = 0; d < 4; d++) {
        const phase = turn + (d * Math.PI) / 2;
        arc(u, v, 1.146, "#0b304ec4", 0.118, phase, 0.77);
        arc(u, v, 1.146, gold, 0.072, phase, 0.77);
        gem(u + Math.cos(phase) * r * k, v + Math.sin(phase) * r * k, 0.093, "#fffecc");
      }
      // The same pulse makes a curved approach from the celestial focus.
      const originY = h * 0.5 - k * 1.24;
      const curve = (t) => [
        w / 2 + (u - w / 2) * t + Math.sin(t * Math.PI) * k * 0.93,
        originY + (v - originY) * t,
      ];
      c.beginPath();
      for (let j = 0; j <= 15; j++) {
        const [px, py] = curve(Math.max(0, 1 - progress - j * 0.011));
        if (!j) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.strokeStyle = "#ffb14cce";
      c.lineWidth = 0.065 * k;
      c.stroke();
      const [mx, my] = curve(1 - progress);
      halo2d(mx, my, 0.73, "#ff7736e9");
      gem(mx, my, 0.241, "#ff973d");
      gem(mx, my, 0.154, "#fffecd");
    }
    if (s.flash > 0 && ["hit", "perfect", "late"].includes(s.feedback)) {
      const [a, b] = xy(...spec.points[s.last]),
        t = (0.82 - s.flash) / 0.82;
      c.save();
      c.globalAlpha = 1 - t;
      const tint = s.feedback === "late" ? "#ff6666" : "#78fff3";
      arc(a, b, 1 + t * 1.9, tint, 0.086 * (1 - t));
      for (let n = 0; n < 45; n++) {
        const theta = n * 2.399,
          r = (1 + t * (n % 11) * 0.36) * k;
        gem(a + r * Math.cos(theta), b + r * Math.sin(theta), 0.055, tint);
      }
      c.restore();
    }
  }
  return { render, resize, point, webgl: !!gpu };
}
