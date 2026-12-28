import { asset } from "../assets.js";
import { point, stations, angle } from "./game.js";
const black = 0x0b0d10,
  white = 0xffffff;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const circle = (g, x, y, r, w, color, a = 1) => g.lineStyle(w, color, a).strokeCircle(x, y, r);
const line = (g, x, y, a, b, w, color, alpha = 1) =>
  g.lineStyle(w, color, alpha).lineBetween(x, y, a, b);
function track(g) {
  for (const lane of [0, 1]) {
    const width = 794 + lane * 200,
      height = 476 + lane * 190;
    for (const [thickness, c, a] of [
      [85, black, 0.8],
      [81, white, 0.65],
      [73, black, 0.8],
      [58, 0x27282c, 0.78],
    ]) {
      g.lineStyle(thickness, c, a).strokeEllipse(600, 400, width, height, 156);
    }
    for (let i = 0; i < 144; i++)
      line(g, ...point(i / 24, lane), ...point((i + 0.5) / 24, lane), 2, white, 0.64);
    for (let i = 0; i < 36; i++) {
      const x = point(i / 6, lane);
      const t = angle(i / 6);
      const dx = 8 * Math.cos(t),
        dy = 8 * Math.sin(t);
      for (const sign of [-1, 1])
        line(g, x[0] + sign * dx, x[1] + sign * dy, x[0] - dy, x[1] + dx, 2, white, 0.48);
    }
  }
}
function car(g, rival) {
  const hi = rival ? black : white,
    low = rival ? white : black;
  g.fillStyle(black, 0.5).fillRoundedRect(-39, -20, 81, 49, 7);
  g.fillStyle(hi).fillRoundedRect(-36, -21, 72, 42, 6);
  g.lineStyle(3, low).strokeRoundedRect(-36, -21, 72, 42, 6);
  for (const k of [-1, 1]) {
    const y = k < 0 ? -26 : 14;
    g.fillStyle(black).fillRoundedRect(-32, y, 64, 12, 3);
    g.lineStyle(1.2, white).strokeRoundedRect(-32, y, 64, 12, 3);
    for (let x = -28; x < 31; x += 6) line(g, x, y + 1, x, y + 11, 2, 0x888888);
  }
  g.fillStyle(low).fillRoundedRect(-14, -12, 31, 24, 3);
  if (!rival) {
    circle(g, 2, 0, 9, 2, white);
    line(g, 5, 0, 44, 0, 9, black);
    line(g, 5, 0, 44, 0, 5, white);
  } else {
    for (const d of [-1, 1]) line(g, -6, 8 * d, 10, -8 * d, 4, black);
    g.fillStyle(black).fillTriangle(34, -11, 50, 0, 34, 11);
  }
}
function token(g, x, y, filled) {
  const hi = filled ? white : black,
    low = filled ? black : white;
  g.fillStyle(low).fillCircle(x, y, 26);
  circle(g, x, y, 25, 2, hi);
  g.fillStyle(hi)
    .fillTriangle(x - 12, y, x, y - 19, x + 12, y)
    .fillTriangle(x - 12, y, x, y + 19, x + 12, y);
}
function align(sprite, pos, lane, sign) {
  const [x, y] = point(pos, lane),
    [u, v] = point(pos + sign * 0.01, lane);
  sprite.setPosition(x, y).setRotation(Math.atan2(v - y, u - x));
}
class Circuit extends Phaser.Scene {
  constructor(hooks) {
    super("circuit");
    this.hooks = hooks;
  }
  preload() {
    this.load.once("loaderror", () => {
      this.failed = true;
      this.hooks.fail();
    });
    this.load.image("works", asset("works.webp"));
  }
  create() {
    if (this.failed) return;
    this.add.image(600, 400, "works").setDisplaySize(1200, 800);
    track(this.add.graphics());
    this.g = this.add.graphics();
    this.white = this.add.graphics();
    car(this.white, false);
    this.black = this.add.graphics();
    car(this.black, true);
    this.order = this.add
      .text(600, 400, "", {
        font: "bold 39px system-ui",
        backgroundColor: "#101114",
        padding: { x: 14, y: 8 },
      })
      .setOrigin(0.5);
    const p = this.textures.createCanvas("spark", 9, 4);
    p.context.fillStyle = "white";
    p.context.fillRect(0, 0, 9, 4);
    p.refresh();
    this.spark = this.add.particles(0, 0, "spark", {
      emitting: false,
      angle: { min: 0, max: 360 },
      lifespan: 440,
      speed: { min: 60, max: 350 },
      alpha: { start: 1, end: 0 },
    });
    this.input.on("pointerdown", ({ x, y }) => {
      const d = ((x - 600) / 447) ** 2 + ((y - 400) / 285) ** 2;
      if (d < 0.36) this.hooks.act();
      else this.hooks.steer(d > 1 ? 1 : 0);
    });
    this.hooks.ready(this);
  }
  impact(s, e) {
    const [x, y] = point(s.pos, s.lane);
    if (e === "hurt" && !reduce) this.cameras.main.shake(135, 0.007);
    if (["pulse", "hurt", "pair"].includes(e)) this.spark.explode(reduce ? 4 : 27, x, y);
  }
  paint(s, paused) {
    const g = this.g.clear();
    const [x, y] = point(s.pos, s.lane);
    align(this.white, s.pos, s.lane, 1);
    align(this.black, s.rival, s.rivalLane, -1);
    this.order.setText(
      paused
        ? "已暂停"
        : s.phase === "brief"
          ? "等待发车"
          : s.coreAt[s.station % 6] === -1
            ? (s.ring[s.station % 6] === s.target ? "保持" : "切入") +
              (s.ring[s.station % 6] ? "外圈" : "内圈")
            : "自由巡航",
    );
    for (const i of stations) {
      const [a, b] = point(i + 1, 0.5);
      const active = i === s.station % 6,
        paired = s.coreAt[i] !== -1;
      if (paired && s.coreAt[(i + 1) % 6] !== -1) {
        for (let k = 0; k < 8; k++)
          line(g, ...point(i + 1 + k / 8, 0.5), ...point(i + 1 + (k + 1) / 8, 0.5), 5, white);
      }
      g.fillStyle(paired ? white : black).fillCircle(a, b, 15);
      circle(g, a, b, 15, 2, white);
      if (paired) {
        line(g, a - 7, b, a - 2, b + 6, 3, black);
        line(g, a - 2, b + 6, a + 8, b - 6, 3, black);
      } else if (i >= s.reveal) {
        circle(g, a, b, 6, 2, white);
      } else {
        const [tx, ty] = point(i + 1, s.ring[i]);
        line(g, a, b, tx, ty, 4, white);
        if (active) circle(g, tx, ty, 35 + Math.sin(s.clock * 7) * 4, 4, white);
        token(g, tx, ty, true);
      }
    }
    if (s.boost) circle(g, x, y, 54, 4, white);
    if (s.blast >= 0 && s.clock - s.blast < 0.48)
      circle(g, x, y, (s.clock - s.blast) * 638, 6, white, 1 - (s.clock - s.blast) / 0.48);
    for (const scrap of s.debris) {
      const { x, y } = scrap;
      g.fillStyle(white).fillRect(x - 6, y - 6, 12, 12);
      g.lineStyle(2, black).strokeRect(x - 6, y - 6, 12, 12);
    }
    for (const bot of s.enemies) {
      const { x, y, boss } = bot,
        r = boss ? 22 : 14;
      g.fillStyle(black).fillCircle(x, y, r + 2);
      circle(g, x, y, r, 2, white);
      for (const d of [-1, 1]) {
        line(g, x - d * r, y - r * d, x + r * d, y + r * d, 4, white);
        line(g, x - r * d, y + r * d, x + r * d, y - r * d, 4, white);
      }
      if (boss) circle(g, x, y, r + 6, 3, black);
    }
    for (const flash of s.flashes) {
      line(g, flash.x, flash.y, flash.tx, flash.ty, 7, black, 0.65);
      line(g, flash.x, flash.y, flash.tx, flash.ty, 3, white);
      circle(g, flash.tx, flash.ty, 18, 4, white);
    }
    if (s.phase === "live") {
      const f = 1 - s.pos + s.station;
      g.fillStyle(black).fillRect(509, 439, 182, 10);
      g.fillStyle(white).fillRect(511, 441, 178 * f, 6);
    }
  }
  update(_, dt) {
    if (!this.failed) this.hooks.tick(Math.min(0.08, dt / 1000));
  }
}
export function boot(hooks) {
  return new Phaser.Game({
    type: Phaser.CANVAS,
    parent: "field",
    width: 1200,
    height: 800,
    banner: false,
    input: { keyboard: false },
    audio: { noAudio: true },
    scene: new Circuit(hooks),
  });
}
