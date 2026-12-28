import { asset } from "../assets.js";
import { allowed, progress, windowState } from "./game.js";

const ink = 0x0d0e11,
  white = 0xfafaf7;
const yFor = (i) => 352 + i * 106;
const xFor = (i) => 107 + 135 * i;
const shot = (t) => 829 - 705 * t;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const square = (g, x, y, r, w, c) => g.lineStyle(w, c).strokeRect(x - r, y - r, r * 2, r * 2);
const line = (g, x, y, a, b, w, c) => g.lineStyle(w, c).lineBetween(x, y, a, b);
function engine(g, x, y) {
  g.fillStyle(white).fillRoundedRect(x - 48, y - 40, 96, 80, 9);
  g.fillStyle(ink)
    .fillRect(x - 36, y - 20, 23, 33)
    .fillRect(x - 14, y - 9, 39, 22)
    .fillRect(x + 10, y - 23, 10, 15);
  g.fillRect(x - 40, y - 24, 31, 5)
    .fillRect(x + 7, y - 25, 16, 5)
    .fillTriangle(x + 25, y + 1, x + 25, y + 16, x + 40, y + 16);
  g.fillStyle(white).fillRect(x - 31, y - 16, 12, 12);
  for (const dx of [-26, -3, 17]) {
    g.fillStyle(ink).fillCircle(x + dx, y + 15, 10);
    g.fillStyle(white).fillCircle(x + dx, y + 15, 4);
  }
}
function gate(g, x, y) {
  square(g, x, y, 26, 3, white);
  for (let i = -18; i <= 18; i += 9) line(g, x + i, y - 25, x + i, y + 24, 3, white);
  g.fillStyle(ink).fillTriangle(x - 20, y + 26, x, y - 14, x + 20, y + 26);
}
function badge(g, x, y, k, active) {
  g.fillStyle(ink, 0.96).fillCircle(x, y, 34);
  g.lineStyle(active ? 3 : 1.5, white).strokeCircle(x, y, 34);
  if (k === "#") {
    for (const i of [-1, 1]) line(g, x - 12, y - 12 * i, x + 12, y + 12 * i, 5, white);
  } else if (k === "+") {
    line(g, x - 16, y, x + 16, y, 6, white);
    line(g, x, y - 16, x, y + 16, 6, white);
  } else if (k === "G") gate(g, x, y);
  else
    for (const dx of k === "1" ? [0] : [-10, 10]) {
      g.fillStyle(white)
        .fillTriangle(x + dx, y - 18, x + dx - 9, y, x + dx + 9, y)
        .fillTriangle(x + dx, y + 18, x + dx - 9, y, x + dx + 9, y);
    }
}
class Railway extends Phaser.Scene {
  constructor(hooks) {
    super("railway");
    Object.assign(this, { hooks });
  }
  preload() {
    this.load.once("loaderror", () => {
      this.failed = true;
      this.hooks.fail();
    });
    this.load.image("wolf", asset("wolf.webp"));
  }
  create() {
    if (this.failed) return;
    this.add.image(0, 0, "wolf").setOrigin(0).setDisplaySize(1200, 800);
    this.rails = this.add.graphics();
    this.tokens = this.add.graphics();
    this.missile = this.add.graphics();
    const flake = this.textures.createCanvas("snow", 10, 10);
    flake.context.fillStyle = "#fff";
    flake.context.fillRect(0, 3, 9, 5);
    flake.refresh();
    if (!reduced)
      this.add.particles(0, 0, "snow", {
        x: { min: 0, max: 1440 },
        y: -5,
        lifespan: 5500,
        frequency: 53,
        speedY: { min: 140, max: 290 },
        speedX: { min: -180, max: -40 },
        scale: { min: 0.2, max: 0.8 },
        rotate: { min: -40, max: 0 },
        alpha: { start: 0.85, end: 0.25 },
      });
    this.sparks = this.add.particles(0, 0, "snow", {
      emitting: false,
      speed: { min: 50, max: 530 },
      lifespan: 500,
      angle: { min: 0, max: 360 },
      gravityY: 390,
      alpha: { start: 1, end: 0 },
    });
    this.input.on("pointerdown", (pointer) => {
      if (pointer.y < 297) this.hooks.act();
      else if (pointer.y < 618) this.hooks.choose(Math.floor((pointer.y - 298) / 106));
    });
    this.game.canvas.setAttribute("aria-hidden", "true");
    this.hooks.ready(this);
  }
  impact(ok) {
    if (!reduced) this.cameras.main.shake(150, ok ? 0.003 : 0.009);
    this.sparks.explode(reduced ? 5 : 48, 190, 205);
  }
  staticBoard(s) {
    const g = this.rails.clear();
    g.fillStyle(ink, 0.78).fillRoundedRect(51, 294, 688, 328, 6);
    g.lineStyle(2, white, 0.8).strokeRoundedRect(51, 294, 688, 328, 6);
    for (let i = 0; i < 3; i++) {
      const y = yFor(i);
      for (let x = 71; x < 730; x += 18) line(g, x, y - 14, x, y + 14, 6, 0x656565);
      for (const d of [-1, 1]) line(g, 62, y + 9 * d, 726, y + 9 * d, 3, 0xa6a6a6);
      for (let c = 1; c <= 4; c++)
        if (s.columns[s.offset + c - 1]) {
          const x = xFor(c),
            k = s.columns[s.offset + c - 1][i];
          badge(g, x, y, k, c === 1);
          if (c === 1 && !allowed(s, i)) g.fillStyle(ink, 0.52).fillCircle(x, y, 35);
        }
    }
    g.fillStyle(ink, 0.89).fillRoundedRect(58, 165, 784, 80, 7);
    g.lineStyle(2, white, 0.65).strokeRoundedRect(58, 165, 784, 80, 7);
    for (let i = 0; i < 44; i++) line(g, 115 + i * 16, 226, 115 + i * 16, 233, 2, 0x888888);
    line(g, 100, 205, 824, 205, 2, 0x9c9c9c);
  }
  draw(s) {
    const g = this.tokens.clear(),
      y = yFor(s.row);
    if (s.row >= 0) {
      square(g, xFor(1), y, 46, 4, white);
      line(g, 137, yFor(s.train), 197, y, 6, white);
    }
    if (s.phase !== "rest" || s.result !== "block") this.previousRow = s.train;
    const t = reduced || s.phase !== "rest" ? 1 : Math.min(1, s.beat / 0.38);
    const row = s.train + (this.previousRow - s.train) * (1 - t) ** 3;
    engine(g, xFor(0) + 12 * Math.sin(t * Math.PI), yFor(row));
    const a = this.missile.clear();
    const live = windowState(s) === "live";
    const x = shot(s.phase === "attack" ? progress(s) : 0);
    const l = shot(0.91),
      r = shot(0.68);
    a.fillStyle(white, live ? 1 : 0.21).fillRect(l, 170, r - l, 70);
    for (let j = 0; j < 8; j++) line(a, l + j * 19, 234, l + 22 + j * 19, 176, 3, live ? ink : white);
    line(a, l, 168, l, 242, 4, white);
    line(a, r, 168, r, 242, 4, white);
    a.fillStyle(white).fillTriangle(82, 205, 111, 187, 111, 223);
    if (s.phase === "attack") {
      line(a, x, 205, x + 104, 205, 5, white);
      a.fillStyle(ink).fillCircle(x, 205, 28);
      a.lineStyle(3, white).strokeCircle(x, 205, 27);
      a.fillStyle(white).fillTriangle(x - 19, 205, x + 12, 191, x + 12, 219);
    }
  }
  update(_, dt) {
    if (!this.failed) this.hooks.tick(Math.min(0.1, dt * 0.001));
  }
}
export function boot(hooks) {
  return new Phaser.Game({
    type: Phaser.CANVAS,
    width: 1200,
    height: 800,
    parent: "art",
    banner: false,
    audio: { noAudio: true },
    scene: new Railway(hooks),
    input: { keyboard: false },
    fps: { target: 60 },
  });
}
