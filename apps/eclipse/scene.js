import {asset} from "../assets.js";
import { width, height, ports, levels, beams, radius } from "./game.js";
import { sound } from "../sound.js";

const silver = 0xf5f3ec;
const tau = Math.PI * 2;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Keep ornamental details in reusable Phaser textures. Nothing in the physics
// step depends on this seed or on the number of frames rendered by the browser.
function materials(scene) {
  let seed = 317;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  function texture(name, size, paint) {
    const canvas = scene.textures.createCanvas(name, size, size);
    const c = canvas.context;
    c.translate(size / 2, size / 2);
    c.scale(size / 400, size / 400);
    paint(c);
    canvas.refresh();
  }
  function circle(c, r, color) {
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.fillStyle = color;
    c.fill();
  }
  function line(c, path, width, stroke, fill) {
    const p = new Path2D(path);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke(p);
  }
  texture("aureole", 144, (c) => {
    const g = c.createRadialGradient(0, 0, 1, 0, 0, 195);
    ["#fffefbe0", "#fffefc64", "#fffdfa1e", "#ffffff09", "#ffffff00"].forEach((color, i) =>
      g.addColorStop(i / 4, color),
    );
    circle(c, 200, g);
  });
  texture("moon", 960, (c) => {
    const halo = c.createRadialGradient(0, 0, 96, 0, 0, 199);
    for (const [f, a] of [
      [0, 0.95],
      [0.04, 0.54],
      [0.12, 0.28],
      [0.28, 0.13],
      [0.77, 0.016],
      [1, 0],
    ])
      halo.addColorStop(f, "rgba(255,254,245," + a + ")");
    circle(c, 200, halo);
    for (let i = 0; i < 2400; i++) {
      c.save();
      c.rotate(rand() * tau);
      const l = 104 + 78 * rand() ** 4;
      c.beginPath();
      c.moveTo(97, rand() * 10);
      c.lineTo(l, 0);
      c.strokeStyle = "rgba(254,251,230," + rand() * 0.09 + ")";
      c.lineWidth = rand() * 0.88;
      c.stroke();
      c.restore();
    }
    const disc = c.createRadialGradient(34, -43, 7, 7, -5, 121);
    disc.addColorStop(0, "#020203");
    disc.addColorStop(0.72, "#0e0e10");
    disc.addColorStop(1, "#444344");
    circle(c, 100, disc);
    c.save();
    c.clip();
    for (let i = 0; i < 3900; i++) {
      const a = rand() * tau,
        d = rand() ** 0.4 * 100;
      c.beginPath();
      c.arc(Math.cos(a) * d, Math.sin(a) * d, rand() ** 6 * 4 + 0.1, 0, tau);
      c.strokeStyle = rand() > 0.5 ? "#0004" : "#fff1";
      c.lineWidth = rand() * 0.8;
      c.stroke();
      c.fillStyle = rand() > 0.2 ? "#0002" : "#fff1";
      c.fill();
    }
    c.restore();
    for (let i = 0; i < 7; i++) {
      c.beginPath();
      c.arc(0, 0, 99 + rand() * 2, 0, tau);
      c.strokeStyle = i ? "#fffdee55" : "#fffdf4";
      c.lineWidth = i ? 0.5 : 1.1;
      c.stroke();
    }
    c.save();
    c.rotate(0.55);
    for (let i = 0; i < 120; i++) {
      c.beginPath();
      c.arc(0, 0, 98 + rand() * 6, 3.15 + rand(), 4.52 + rand());
      c.strokeStyle = "#fffdf333";
      c.lineWidth = 1;
      c.stroke();
    }
    c.restore();
  });
  // Two spirit vessels, an ivory paper crane and a black folded-wing raven.
  for (let i = 0; i < 2; i++)
    texture("boat" + i, 240, (c) => {
      const light = "#fffdf5",
        shade = "#121217",
        mid = "#9e9e9b";
      for (const sign of [-1, 1]) {
        c.save();
        c.scale(1, sign);
        line(
          c,
          "M173 0 L37 -18 Q-3 -73 -156 -140 L-61 -26 L-163 -48 L-87 0 Z",
          5,
          light,
          i ? shade : light,
        );
        line(c, "M36 -16 L-120 -115 L-49 -32 L-8 -11", 3, mid, i ? mid : "#747578");
        line(c, "M-155 -49 L-8 -18 L-83 0", 2, light, i ? shade : "#c2c0b8");
        for (let j = 0; j < 4; j++)
          line(c, "M-20 -24 L" + (-59 - j * 25) + " " + (-23 - j * 30), 2, light);
        c.restore();
      }
      line(c, "M-104 0 L-45 -16 L158 0 L-45 16 Z", 3, light, i ? light : shade);
      line(c, "M-192 0 L136 0", 3, i ? shade : light);
    });
  texture("dust", 32, (c) => circle(c, 168, "#fff"));
  texture("heavens", 1400, (c) => {
    // Soft stellar dust arcs behind the chart.
    for (let i = 0; i < 12500; i++) {
      const x = rand() * 400 - 200;
      const y = 0.002 * x * x - 95 + (rand() + rand() + rand() - 1.5) * 55;
      c.fillStyle = "rgba(215,209,190," + (0.02 + rand() * 0.1) + ")";
      c.beginPath();
      c.arc(x, y, 0.05 + rand() ** 3 * 0.4, 0, tau);
      c.fill();
    }
    for (let i = 0; i < 1900; i++) {
      const x = rand() * 400 - 200,
        y = rand() * 400 - 200;
      const r = 0.1 + rand() ** 5 * 0.46;
      c.fillStyle = "rgba(247,245,239," + (rand() * 0.5 + 0.1) + ")";
      c.beginPath();
      c.arc(x, y, r, 0, tau);
      c.fill();
      if (r > 0.545) {
        c.fillStyle = "#fff7";
        c.fillRect(x - 0.09, y - 1.6, 0.18, 3.2);
        c.fillRect(x - 1.3, y - 0.09, 2.6, 0.18);
      }
    }
  });
}

function star(g, x, y, r, filled) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8,
      len = i % 2 ? 0.29 * r : r;
    const px = x + Math.cos(a) * len,
      py = y + Math.sin(a) * len;
    if (!i) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.fillStyle(filled ? silver : 0x06090c).fillPath();
  g.lineStyle(2, silver).strokePath();
}
function ring(g, x, y, r, opacity = 1, w = 1) {
  g.lineStyle(w, silver, opacity).strokeCircle(x, y, r);
}
function stroke(g, x, y, x2, y2, opacity = 1, w = 1) {
  g.lineStyle(w, silver, opacity).lineBetween(x, y, x2, y2);
}

class Observatory extends Phaser.Scene {
  constructor(k, ready, fail) {
    super("Observatory");
    this.k = k;
    this.ready = ready;
    this.fail = fail;
  }
  preload() {
    this.load.once("loaderror", () => {
      this.failed = true;
      this.fail();
    });
    this.load.image("sky", asset("sky.webp"));
  }
  create() {
    if (this.failed) return;
    const k = this.k;
    materials(this);
    this.add
      .image(0, 0, "sky")
      .setOrigin(0)
      .setDisplaySize(width * k, height * k);
    this.add
      .image(0, 0, "heavens")
      .setOrigin(0)
      .setAlpha(0.8)
      .setDisplaySize(width * k, 500 * k);
    this.base = this.add.graphics().setScale(k);
    this.path = this.add.graphics().setScale(k).setDepth(3);
    this.guides = this.add.graphics().setScale(k).setDepth(4);
    this.lines = this.add.graphics().setScale(k).setDepth(6);
    this.boats = ports.map(([x, y], i) =>
      this.add
        .image(x * k, y * k, "boat" + i)
        .setDisplaySize(64 * k, 64 * k)
        .setDepth(7),
    );
    this.moons = [];
    this.lights = [];
    this.flares = this.add
      .particles(0, 0, "dust", {
        speed: { min: 40, max: 160 },
        lifespan: 680,
        scale: { start: 0.15, end: 0.02 },
        alpha: { start: 1, end: 0 },
        emitting: false,
      })
      .setDepth(8);
    this.glint = this.add
      .image(0, 0, "aureole")
      .setDisplaySize(130 * k, 130 * k)
      .setDepth(5);
    this.ready(this);
  }

  reset(run) {
    const board = levels[run.level],
      g = this.base,
      k = this.k;
    this.flight = null;
    this.flares.killAll();
    g.clear();
    for (const sprite of [...this.moons, ...this.lights]) sprite.destroy();
    this.moons = [];
    this.lights = [];
    for (const [x, y, r] of board.moons) {
      this.moons.push(
        this.add
          .image(x * k, y * k, "moon")
          .setDisplaySize(r * 4 * k, r * 4 * k)
          .setDepth(1),
      );
      ring(g, x, y, r + 22, 0.28, 0.75);
      ring(g, x, y, r + 55, 0.18, 0.7);
      ring(g, x, y, r + 96, 0.12, 0.7);
      for (let i = 0; i < 72; i++) {
        const a = (i * tau) / 72,
          c = Math.cos(a),
          s = Math.sin(a),
          d = r + 26;
        const l = i % 6 === 0 ? 9 : 3;
        stroke(g, x + c * d, y + s * d, x + c * (d + l), y + s * (d + l), 0.35, 1);
      }
    }
    // The eye casts a finite sightline. Both dotted strands stop at the lunar rim.
    for (const { x, y, nx, ny, distance } of beams(board)) {
      const x2 = x + nx * distance,
        y2 = y + ny * distance;
      stroke(g, x, y, x2, y2, 0.12, 16);
      stroke(g, x, y, x2, y2, 0.8, 1.5);
      for (let t = 15; t < distance - 6; t += 12) {
        for (const off of [-8, 8]) {
          const px = x + t * nx + off * ny,
            py = y + t * ny - off * nx;
          stroke(g, px, py, px + nx * 6, py + ny * 6, 0.58, 1.2);
        }
      }
      g.fillStyle(0x08080a).fillCircle(x, y, 23);
      ring(g, x, y, 24, 0.4);
      ring(g, x, y, 20);
      for (const sign of [-1, 1]) {
        stroke(g, x, y + sign * 9, x - 17, y, 1, 2);
        stroke(g, x, y + sign * 9, x + 17, y, 1, 2);
      }
      g.fillStyle(silver).fillCircle(x, y, 6);
      g.fillStyle(0x040407).fillCircle(x, y, 2.5);
    }
    for (const [x, y] of board.stars)
      this.lights.push(
        this.add
          .image(x * k, y * k, "aureole")
          .setDisplaySize(100 * k, 100 * k)
          .setDepth(2),
      );
  }
  aim(run, preview, previous) {
    this.run = run;
    this.preview = preview;
    const g = this.path;
    g.clear();
    // The previous vessel's fine line lets the other pilot plan a complementary route.
    for (let i = 1; i < previous.length; i++) {
      const a = previous[i - 1],
        b = previous[i];
      stroke(g, a.x, a.y, b.x, b.y, 0.23, 1);
    }
    for (let i = 0; i < preview.points.length; i += 4) {
      const p = preview.points[i];
      g.fillStyle(silver, i % 16 === 0 ? 1 : 0.82).fillCircle(p.x, p.y, i % 16 === 0 ? 2.5 : 1.4);
    }
    if (preview.end === "caught" || preview.end === "moon") {
      const p = preview.points.at(-1);
      for (const sign of [-1, 1]) stroke(g, p.x - 6, p.y - sign * 6, p.x + 6, p.y + sign * 6, 1, 2.4);
    }
    if (preview.spent !== null) {
      const p = preview.points[preview.spent];
      ring(g, p.x, p.y, 17, 0.9, 2.8);
      ring(g, p.x, p.y, 21, 0.55);
    }
    const a = preview.points[0],
      b = preview.points[1];
    this.boats.forEach((boat, i) => {
      const [x, y] = ports[i],
        active = i === run.round % 2;
      boat
        .setPosition(x * this.k, y * this.k)
        .setAlpha(active ? 1 : 0.56)
        .setRotation(active ? Math.atan2(b.y - a.y, b.x - a.x) : Math.PI * i);
    });
    this.mark();
    this.guides.clear();
  }

  mark(count = 0) {
    const { run, preview } = this,
      board = levels[run.level],
      g = this.lines;
    g.clear();
    board.stars.forEach(([x, y], i) => {
      const hit = preview.hits.findIndex((h) => h.index === i);
      const active = run.stars.includes(i) || (hit !== -1 && hit < count);
      this.lights[i].setAlpha(active ? 0.96 : hit !== -1 ? 0.52 : 0.17);
      if (!active) {
        ring(g, x, y, 23, hit !== -1 ? 0.76 : 0.27, 1);
        for (const dx of [-1, 1])
          for (const dy of [-1, 1])
            stroke(g, x + dx * 12, y + dy * 12, x + dx * 15, y + dy * 15, 0.74, 1.2);
      }
      star(g, x, y, active ? 14 : 17, active);
      if (active) ring(g, x, y, 20, 0.67);
    });
  }
  fly(plan, tally, done) {
    this.flight = { plan, tally, done, elapsed: 0, hit: 0, used: false };
  }
  update(time, delta) {
    if (!this.run) return;
    const current = this.run.round % 2,
      g = this.guides,
      k = this.k;
    const dynamic = this.boats[current];
    const flight = this.flight;
    const t = reduced ? 0 : time * 0.001;
    g.clear();
    if (flight) {
      const { plan } = flight;
      flight.elapsed += Math.min(100, delta);
      const index = Math.min(plan.points.length - 1, Math.floor(flight.elapsed * 0.17));
      const p = plan.points[index];
      const a = plan.points[Math.max(index - 1, 0)];
      if (index) dynamic.setRotation(Math.atan2(p.y - a.y, p.x - a.x));
      dynamic.setPosition(p.x * k, p.y * k);
      for (let i = Math.max(1, index - 31); i <= index; i++) {
        const b = plan.points[i],
          c = plan.points[i - 1];
        const brightness = 1 - (index - i) / 32;
        stroke(g, b.x, b.y, c.x, c.y, brightness, brightness * 5);
      }
      while (plan.hits[flight.hit]?.frame <= index) {
        const at = levels[this.run.level].stars[plan.hits[flight.hit].index];
        flight.hit++;
        flight.tally(flight.hit);
        this.mark(flight.hit);
        if (!reduced) this.flares.explode(25, at[0] * k, at[1] * k);
        sound("rune");
      }
      if (plan.spent !== null && index >= plan.spent && index <= plan.spent + 36) {
        if (!flight.used) {
          sound("dodge");
          flight.used = true;
        }
        ring(g, p.x, p.y, 39, 0.9, 3.4);
        ring(g, p.x, p.y, 44, 0.8);
      }
      if (index === plan.points.length - 1) {
        this.flight = null;
        if (plan.end === "moon" || plan.end === "caught") {
          sound("hurt");
          if (!reduced) this.flares.explode(15, p.x * k, p.y * k);
        }
        flight.done();
      }
    } else {
      // Pulse a marker along the predicted path; the ring shows its current reach.
      const length = this.preview.points.length;
      const marker =
        this.preview.points[reduced ? Math.floor(length / 2) : Math.floor((t * 70) % length)];
      g.fillStyle(silver).fillCircle(marker.x, marker.y, 3);
      for (const [x, y] of ports) ring(g, x, y, 36, 0.23);
    }
    this.glint.setPosition(dynamic.x, dynamic.y).setAlpha(0.32 + 0.09 * Math.sin(t * 4));
    ring(
      g,
      dynamic.x / k,
      dynamic.y / k,
      radius(this.run.stars.length + (this.flight?.hit ?? 0)),
      0.72,
      1.45,
    );
  }
}

export function boot(parent, ready, fail) {
  const k = parent.clientWidth < 630 ? 1 : 1.5;
  new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: width * k,
    height: height * k,
    backgroundColor: "#060607",
    banner: false,
    autoFocus: false,
    audio: { noAudio: true },
    fps: { smoothStep: false, limit: 50 },
    input: { keyboard: false, mouse: false, touch: false },
    loader: { imageLoadType: "HTMLImageElement" },
    scene: new Observatory(k, ready, fail),
  });
}
