import { asset } from "../assets.js";
import {
  levels,
  leapTime,
  moves,
  destination,
  reach,
  progress,
  shieldWindow,
  width,
  height,
} from "./game.js";
const ink = 0x191b1f,
  paper = 0xfdfbf3;
const tau = Math.PI * 2,
  reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const muzzle = [655, 129],
  end = [304, 129];
const shellX = (p) => muzzle[0] - (muzzle[0] - end[0]) * p;
const lo = shellX(shieldWindow[1]),
  hi = shellX(shieldWindow[0]);

function line(g, a, b, w = 1, c = ink, alpha = 1) {
  g.lineStyle(w, c, alpha).lineBetween(a[0], a[1], b[0], b[1]);
}
function ring(g, x, y, r, w = 1, a = 1, c = ink) {
  g.lineStyle(w, c, a).strokeCircle(x, y, r);
}
function dot(g, x, y, r, c = ink, alpha = 1) {
  g.fillStyle(c, alpha).fillCircle(x, y, r);
}
function cross(g, x, y, r, w) {
  for (const d of [-1, 1]) {
    line(g, [x + d * (r - 8), y], [x + d * (r + 8), y], w);
    line(g, [x, y + d * (r - 8)], [x, y + d * (r + 8)], w);
  }
}

function mine(g, x, y, active, locked) {
  if (active) {
    ring(g, x, y, 29, 1.75);
    cross(g, x, y, 28, 2.6);
  }
  dot(g, x, y, 18, paper);
  ring(g, x, y, 18, 1.8, locked ? 0.4 : 1);
  dot(g, x, y, 15, ink, locked ? 0.4 : 1);
  const gem = [
    [x, y - 11],
    [x + 8, y],
    [x, y + 11],
    [x - 8, y],
  ];
  for (let i = 0; i < 4; i++) line(g, gem[i], gem[(i + 1) % 4], 2, paper);
  g.fillStyle(paper).fillTriangle(x, y - 10, x + 7, y, x, y + 10);
}
function mooring(g, x, y, active, loaded) {
  dot(g, x, y, 12, paper);
  ring(g, x, y, 12, 2, loaded ? 1 : 0.35);
  dot(g, x, y, 3.4, ink, loaded ? 1 : 0.35);
  if (active) {
    ring(g, x, y, 20, 1);
    cross(g, x, y, 20, 2);
  }
}
function connection(g, a, b, active, locked) {
  if (!locked) {
    line(g, a, b, active ? 4.6 : 1.8, ink, active ? 1 : 0.62);
    return;
  }
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    n = Math.round(Math.hypot(dx, dy) / 13);
  for (let i = 0; i < n; i++)
    line(
      g,
      [a[0] + (dx * i) / n, a[1] + (dy * i) / n],
      [a[0] + (dx * (i + 0.55)) / n, a[1] + (dy * (i + 0.55)) / n],
      1.7,
      ink,
      0.45,
    );
}
function arrow(g, a, b, t) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    l = Math.hypot(dx, dy);
  const px = a[0] + dx * t,
    py = a[1] + dy * t;
  const c = dx / l,
    s = dy / l;
  g.fillStyle(ink).fillTriangle(
    px + c * 10,
    py + s * 10,
    px - c * 6 - s * 7,
    py - s * 6 + c * 7,
    px - c * 6 + s * 7,
    py - s * 6 - c * 7,
  );
}

class Fleet extends Phaser.Scene {
  constructor(k, ready, tick, fail) {
    super("Fleet");
    this.k = k;
    this.ready = ready;
    this.tick = tick;
    this.fail = fail;
  }
  preload() {
    this.load.once("loaderror", () => {
      this.failed = true;
      this.fail();
    });
    this.load.image("armada", asset("armada.webp"));
    this.load.image("city", asset("city.webp"));
  }
  create() {
    if (this.failed) return;
    const k = this.k;
    const set = this.textures.get("armada");
    set.add("white", 0, 0, 0, 1024, 518);
    set.add("black", 0, 0, 518, 1024, 582);
    set.add("scout", 0, 0, 1100, 1024, 436);
    this.add
      .image(0, 0, "city")
      .setOrigin(0)
      .setDisplaySize(width * k, height * k);
    const flake = this.textures.createCanvas("flake", 12, 12);
    flake.context.fillStyle = "#222";
    flake.context.fillRect(0, 3, 12, 6);
    flake.refresh();
    this.wake = this.add
      .particles(0, 0, "flake", {
        emitting: false,
        angle: { min: 0, max: 360 },
        speed: { min: 48, max: 285 },
        lifespan: 530,
        scale: { start: 0.9, end: 0.06 },
        alpha: { start: 0.95, end: 0 },
        gravityY: 210,
      })
      .setDepth(6);
    if (!reduced)
      this.add
        .particles(0, 0, "flake", {
          x: { min: 0, max: width * k },
          y: { min: 0, max: height * k },
          lifespan: 3200,
          speedX: { min: 12, max: 45 },
          speedY: { min: 18, max: 50 },
          angle: 35,
          scale: { start: 0.25, end: 0.02 },
          alpha: { start: 0.42, end: 0 },
          frequency: 42,
        })
        .fastForward(3000, 100);
    if (!reduced) {
      const haze = this.textures.createCanvas("vapor", 64, 64);
      const c = haze.context,
        plume = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      plume.addColorStop(0, "#27292b99");
      plume.addColorStop(1, "#23282f00");
      c.fillStyle = plume;
      c.fillRect(0, 0, 64, 64);
      haze.refresh();
      for (const [cx, cy] of [
        [104, 42],
        [145, 42],
        [846, 24],
        [891, 26],
      ]) {
        this.add
          .particles(cx * k, cy * k, "vapor", {
            lifespan: 1600,
            scale: { start: 0.2, end: 1.45 },
            alpha: { start: 0.48, end: 0 },
            speedX: { min: -48, max: -17 },
            speedY: { min: -40, max: -12 },
            frequency: 80,
          })
          .fastForward(1500, 80);
      }
    }
    this.g = this.add.graphics().setScale(k);
    this.action = this.add.graphics().setScale(k).setDepth(4);
    const vessel = (frame, w, h) => this.add.sprite(0, 0, "armada", frame).setDisplaySize(w * k, h * k);
    this.white = vessel("white", 316, 160);
    this.black = vessel("black", 312, 177);
    this.scout = vessel("scout", 114, 49).setDepth(5);
    this.ready(this);
  }
  burst(x, y, count) {
    if (!reduced) this.wake.explode(count, x * this.k, y * this.k);
  }
  reset() {
    this.wake.killAll();
    this.hit = 0;
    this.key = null;
  }
  shoot(s, aim) {
    this.hit = 0;
    const [x, y] = levels[s.level].nodes[s.node];
    this.burst(x, y, 19);
  }
  collect(s) {
    const [x, y] = levels[s.level].edges[s.edge].ore;
    this.burst(x, y, 14);
    this.burst(...muzzle, 24);
  }
  impact(result) {
    this.hit = 0.24;
    const ok = result === "blocked";
    this.burst(ok ? (lo + hi) / 2 : end[0], end[1], 32);
    if (!ok && !reduced) this.cameras.main.shake(96, 0.004);
  }

  board(s, aim) {
    const key = [s.level, s.phase, aim, s.taken.length].join("/");
    if (key === this.key) return;
    this.key = key;
    const g = this.g,
      board = levels[s.level],
      choices = moves(s);
    g.clear();
    const from = board.nodes[s.node];
    if (s.phase === "aim") {
      const [x, y] = from;
      ring(g, x, y, reach(s), 1, 0.2);
      ring(g, x, y, reach(s) - 6, 0.65, 0.17);
      // Range markings expand as the airship recovers seals.
      for (let i = 0; i < 60; i++) {
        const a = (i * tau) / 60,
          c = Math.cos(a),
          sn = Math.sin(a),
          r = reach(s);
        line(
          g,
          [x + r * c, y + r * sn],
          [x + (r - (i % 5 ? 5 : 13)) * c, y + (r - (i % 5 ? 5 : 13)) * sn],
          1,
          ink,
          0.28,
        );
      }
    }
    const graph = board.edges,
      nodes = board.nodes;
    const selected = s.phase === "aim" || s.phase === "vault" ? aim : null;
    const used = s.taken;
    const landing = selected === null ? -1 : destination(graph[selected], s.node);
    const linked = new Set();
    graph.forEach((e, i) => {
      if (used.includes(i)) return;
      linked.add(e.a);
      linked.add(e.b);
      connection(g, nodes[e.a], nodes[e.b], selected === i, e.length > reach(s));
    });
    nodes.forEach(([x, y], i) => i !== s.node && mooring(g, x, y, i === landing, linked.has(i)));
    graph.forEach((e, i) => {
      if (used.includes(i)) return;
      mine(g, ...e.ore, selected === i, e.length > reach(s));
    });
    if (selected !== null) arrow(g, from, nodes[landing], 0.73);
    for (const i of choices) {
      if (i === selected) continue;
      const [x, y] = graph[i].ore;
      ring(g, x, y, 24, 1.3, 0.73);
    }
  }

  update(ms, delta) {
    if (this.failed) return;
    const { s, aim } = this.tick(Math.min(delta / 1000, 0.1));
    this.board(s, aim);
    const k = this.k,
      g = this.action,
      time = reduced ? 0 : ms / 1000;
    const board = levels[s.level];
    const [x, y] = board.nodes[s.node];
    g.clear();
    this.hit = Math.max(0, this.hit - delta / 1000);
    const moving = s.phase === "vault",
      counter = s.phase === "counter";
    const charge = counter ? progress(s) : 0;
    const recoil = reduced ? 0 : Math.max(0, 1 - charge * 5) * Number(counter) * 6;
    this.white.setPosition(
      (162 - (reduced ? 0 : this.hit * 23)) * k,
      (91 + Math.sin(time * 1.2) * 2) * k,
    );
    this.black.setPosition((799 + recoil) * k, (94 + Math.sin(time * 1.3 + 1.4) * 2) * k);

    // The white ship's interceptor can only reach rounds inside the band.
    const [a, b] = end;
    const live = counter && charge >= shieldWindow[0] && charge <= shieldWindow[1];
    line(g, end, muzzle, counter ? 2 : 1, ink, counter ? 0.9 : 0.38);
    const Y = counter ? 19 : 11;
    g.fillStyle(ink, live ? 1 : counter ? 0.19 : 0.085).fillRect(lo, b - Y, hi - lo, 2 * Y);
    for (let x0 = lo + 5; x0 <= hi - 4; x0 += 9)
      line(g, [x0 - 4, b + Y], [x0 + 4, b - Y], 1.2, live ? paper : ink, live ? 0.35 : 0.49);
    for (const pos of [lo, hi]) line(g, [pos, b - Y - 5], [pos, b + Y + 5], 2.3);
    if (counter) {
      const px = shellX(charge);
      line(g, [px, b], [Math.min(px + 33, muzzle[0]), b], 4);
      dot(g, px, b, 14, paper);
      dot(g, px, b, 10);
      if (live) ring(g, px, b, 23, 2, 0.85);
    }
    if (this.hit > 0 && s.result === "blocked") {
      line(g, end, [(lo + hi) / 2, b], 3.5);
      ring(g, (lo + hi) / 2, b, (0.25 - this.hit) * 130, 2, this.hit * 3);
    }
    const flying = s.phase === "aim" || moving;
    const [ex, ey] = flying ? board.nodes[destination(board.edges[aim], s.node)] : [x + 120, y];
    const dx = ex - x,
      dy = ey - y;
    this.scout.setFlipX(dx < 0).setRotation(Math.atan2(dy, dx) - (dx < 0 ? Math.PI : 0));
    const t = moving ? s.clock / leapTime : 0;
    const alpha = 1 - (1 - t) ** 2;
    const px = x + dx * alpha,
      py = y + dy * alpha - (moving ? Math.sin(t * Math.PI) * 27 : Math.sin(time * 2) * 2);
    if (moving) {
      const f = Math.min(1, t * 4);
      line(g, [px, py], [x + f * dx, y + f * dy], 2, ink, 0.8);
      dot(g, x + f * dx, y + f * dy, 6);
      if (t > 0.24) ring(g, ex, ey, 20 + (t - 0.24) * 30, 2, 1 - t);
    }
    this.scout.setPosition(px * k, py * k);
  }
}

export function boot(parent, ready, tick, fail) {
  const k = parent.clientWidth < 560 ? 1 : 1.5;
  new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: width * k,
    height: height * k,
    backgroundColor: "#f8f8f7",
    banner: false,
    autoFocus: false,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false },
    fps: { smoothStep: false, limit: 50 },
    loader: { imageLoadType: "HTMLImageElement" },
    scene: new Fleet(k, ready, tick, fail),
  });
}
