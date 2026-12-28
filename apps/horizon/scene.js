import { islands, ports, tau, enemy, beam } from "./game.js";

const sea = 0x061926,
  aqua = 0x66fff4,
  amber = 0xffb05c,
  white = 0xe2ffff,
  dim = 0x327481;
const circle = (g, x, y, r, w, c, a = 1) => g.lineStyle(w, c, a).strokeCircle(x, y, r);
const line = (g, x, y, u, v, w, c, a = 1) => g.lineStyle(w, c, a).lineBetween(x, y, u, v);
function stroke(g, pts, w, c, a = 1, close = false) {
  g.lineStyle(w, c, a)
    .beginPath()
    .moveTo(...pts[0]);
  for (const p of pts.slice(1)) g.lineTo(...p);
  if (close) g.closePath();
  g.strokePath();
}
function area(g, pts, c, a) {
  g.fillStyle(c, a)
    .beginPath()
    .moveTo(...pts[0]);
  for (const p of pts.slice(1)) g.lineTo(...p);
  g.closePath().fillPath();
}
function island(g, k) {
  const { x, y, r, id } = k,
    c = id === 0 ? amber : id < 7 ? aqua : dim;
  const points = (f) =>
    Array.from({ length: 60 }, (_, i) => {
      const t = (tau * i) / 60,
        h =
          1 +
          0.045 * Math.sin(8 * t + id) +
          0.066 * Math.cos(5 * t - id) +
          0.048 * Math.sin(3 * t + 5 * id);
      return [x + r * h * f * Math.cos(t), y + r * h * f * Math.sin(t)];
    });
  for (let i = 0; i < 4; i++) stroke(g, points(1.12 + i * 0.095), 1.3, c, 0.32 - i * 0.06, true);
  area(g, points(1.04), id < 7 ? 0x103c46 : 0x0c222d, 1);
  stroke(g, points(1.04), 2.3, c, 0.94, true);
  for (let i = 1; i < 9; i++) stroke(g, points(1 - i * 0.098), 1.25, c, 0.44 - i * 0.03, true);
  if (id >= 7) {
    for (let i = -3; i <= 3; i++)
      line(g, x - 23 + i * 7, y + 23 + i * 7, x + 23 + i * 7, y - 23 + i * 7, 2, dim, 0.75);
    return;
  }
  // Orthographic industrial block facades with small cranes and aerials.
  for (let j = 0; j < 3; j++) {
    const a = x + (j - 1) * 24,
      b = y + 8 - ((j + id) % 3) * 7,
      h = 14 + ((id * 7 + j * 11) % 32);
    area(
      g,
      [
        [a - 9, b],
        [a + 9, b],
        [a + 9, b - h],
        [a + 16, b - h - 7],
        [a - 2, b - h - 7],
        [a - 9, b - h],
      ],
      sea,
      1,
    );
    g.fillStyle(sea).fillRect(a - 9, b - h, 18, h);
    g.lineStyle(1.8, c).strokeRect(a - 9, b - h, 18, h);
    stroke(
      g,
      [
        [a - 9, b - h],
        [a - 2, b - h - 7],
        [a + 16, b - h - 7],
        [a + 16, b - 7],
        [a + 9, b],
      ],
      1.5,
      c,
    );
    line(g, a + 9, b - h, a + 16, b - h - 7, 1.5, c);
    for (let n = 6; n < h - 2; n += 6) line(g, a - 5, b - n, a + 2, b - n, 1.8, c);
  }
  const [u, v] = k.dock;
  const d = Math.atan2(v - y, u - x);
  for (const z of [-1, 1]) {
    const dx = 8 * z * Math.sin(d),
      dy = -8 * z * Math.cos(d);
    line(g, u + dx, v + dy, u + dx - 44 * Math.cos(d), v + dy - 44 * Math.sin(d), 3, c);
  }
  g.fillStyle(sea).fillCircle(u, v, 11);
  circle(g, u, v, 10, 2.5, c);
}
function ship(g, c) {
  const hull = [
    [-24, -13],
    [10, -13],
    [31, 0],
    [10, 13],
    [-24, 13],
    [-16, 0],
  ];
  area(g, hull, sea, 0.95);
  stroke(g, hull, 3.5, c, 1, true);
  area(
    g,
    [
      [-10, -7],
      [18, 0],
      [-10, 7],
    ],
    c,
    1,
  );
}
class Sounding extends Phaser.Scene {
  constructor(hooks) {
    super("sounding");
    this.hooks = hooks;
  }
  create() {
    const g = this.add.graphics();
    g.fillStyle(sea).fillRect(0, 0, 1200, 800);
    for (let x = 0; x <= 1200; x += 40) line(g, x, 0, x, 800, 1, dim, x % 200 === 0 ? 0.55 : 0.19);
    for (let y = 0; y <= 800; y += 40) line(g, 0, y, 1200, y, 1, dim, y % 200 === 0 ? 0.55 : 0.19);
    for (let i = 0; i < 700; i++) {
      const x = (i * 937 + 47) % 1200,
        y = (i * i * 13 + 79 * i + 63) % 800;
      line(g, x, y, x + 3 + (i % 7), y, 1.3, dim, 0.59);
    }
    for (const i of [60, 120, 180, 240, 300, 360]) circle(g, 600, 400, i, 1, dim, 0.35);
    for (let i = 0; i < 180; i++) {
      const a = (i * tau) / 180,
        r = i % 5 === 0 ? 341 : 352;
      line(
        g,
        600 + Math.cos(a) * r,
        400 + Math.sin(a) * r,
        600 + Math.cos(a) * 360,
        400 + Math.sin(a) * 360,
        1,
        dim,
        0.8,
      );
    }
    for (const k of islands) island(g, k);
    this.labels = ports.map((k) =>
      this.add
        .text(k.x, k.y + 30, (k.id ? k.id + " " : "") + k.name, {
          font: "600 25px system-ui",
          color: k.id ? "#bdfaf8" : "#ffbf71",
          backgroundColor: "#041a21",
          padding: { x: 6, y: 3 },
        })
        .setOrigin(0.5),
    );
    this.g = this.add.graphics();
    this.ship = this.add.graphics();
    this.rival = this.add.graphics();
    ship(this.ship, aqua);
    ship(this.rival, amber);
    this.input.on("pointerdown", (p) => {
      const island = ports.find((k) => Math.hypot(p.x - k.x, p.y - k.y) < k.r + 16);
      if (island) this.hooks.go(island.id);
      else this.hooks.go(-1, [p.x, p.y]);
    });
    this.hooks.ready(this);
  }
  paint(s) {
    const g = this.g.clear(),
      r = enemy(s),
      [x, y] = s.pos;
    const cone = Array.from({ length: 64 }, (_, i) => beam(r, r.angle - 0.42 + (i * 0.84) / 63));
    const pts = [[r.x, r.y], ...cone];
    for (let j = 1; j < cone.length; j++) area(g, [[r.x, r.y], cone[j - 1], cone[j]], amber, 0.22);
    stroke(g, pts, 2, amber, 0.92, true);
    line(g, r.x, r.y, ...beam(r, r.angle), 2, amber, 0.59);
    this.ship.setPosition(x, y).setRotation(s.rot);
    this.rival.setPosition(r.x, r.y).setRotation(r.angle);
    for (const [i, b] of this.labels.entries()) b.setAlpha(s.used.includes(i) ? 0.53 : 1);
    if (s.route.length) {
      stroke(g, [s.pos, ...s.route], 7, sea, 0.7);
      stroke(g, [s.pos, ...s.route], 3, aqua, 0.86);
      circle(g, ...s.route.at(-1), 22, 2, aqua);
    }
    if (s.phase === "sail" && s.route.length) {
      for (const sign of [-1, 1]) {
        const d = s.rot + sign * 0.27;
        line(
          g,
          x - 25 * Math.cos(d),
          y - 25 * Math.sin(d),
          x - 90 * Math.cos(d),
          y - 90 * Math.sin(d),
          4,
          aqua,
          0.36,
        );
      }
    }
    if (s.shot) {
      circle(g, x, y, 134 - (94 * s.shot) / 1.65, 3, amber);
      line(g, r.x, r.y, x, y, 2, amber, 0.8);
      const t = s.shot / 1.65;
      g.fillStyle(amber).fillCircle(r.x + (x - r.x) * t, r.y + (y - r.y) * t, 8);
    }
    if (s.decoy > 0) circle(g, x, y, 42 + (0.58 - s.decoy) * 240, 4, aqua, s.decoy / 0.58);
    for (const i of s.used) circle(g, ...ports[i].dock, 18, 2.7, aqua, 0.7);
  }
  update(_, dt) {
    this.hooks.update(Math.min(0.08, dt * 0.001));
  }
}
export function boot(hooks) {
  return new Phaser.Game({
    type: Phaser.CANVAS,
    width: 1200,
    height: 800,
    banner: false,
    parent: "sea",
    audio: { noAudio: true },
    input: { keyboard: false },
    scene: new Sounding(hooks),
  });
}
