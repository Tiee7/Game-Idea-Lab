import {asset} from "../assets.js";
// All game logic stays in game.js. Phaser owns drawing, timing, sprites and effects.
// Keep texture frame coordinates in source pixels, separate from simulation units.
import { width, height } from "./game.js";

const frames = {
  archer: [0, 0, 622, 611],
  guard: [628, 0, 626, 611],
  mage: [0, 616, 622, 638],
  king: [628, 616, 626, 638],
};
const rooms = [
  {
    texture: "gate",
    color: "fire",
    torches: [
      [96, 29],
      [129, 29],
      [255, 29],
      [288, 29],
    ],
  },
  {
    texture: "crypt",
    color: "ice",
    torches: [
      [18, 41],
      [146, 34],
      [237, 34],
      [366, 41],
      [13, 213],
      [371, 213],
    ],
  },
  {
    texture: "throne",
    color: "fire",
    torches: [
      [91, 43],
      [295, 43],
      [7, 104],
      [376, 104],
      [8, 209],
      [375, 209],
    ],
  },
];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ADD = Phaser.BlendModes.ADD;
const tau = 2 * Math.PI;

// Bake falloff once, including the additive glows used for cast and hit events.
function material(scene, name, colors) {
  const tex = scene.textures.createCanvas(name, 128, 128);
  const ctx = tex.context;
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  tex.refresh();
}

function prepare(scene) {
  const actors = scene.textures.get("actors");
  for (const [key, frame] of Object.entries(frames)) actors.add(key, 0, ...frame);
  const stone = scene.textures.get("depths");
  stone.add("crypt", 0, 0, 0, 1024, 760);
  stone.add("throne", 0, 0, 766, 1024, 770);
  material(scene, "fire", ["#fff8bd", "#ff9d22ba", "#ff541353", "#ff611312", "#ff320000"]);
  material(scene, "ice", ["#d7ffff", "#33defab9", "#0098ca50", "#167bfd0f", "#225aff00"]);
  material(scene, "arcane", ["#fff7ff", "#e568ffdf", "#9e06ff6e", "#9000fd24", "#8d42ff00"]);
  material(scene, "shadow", ["#030308ee", "#030308c8", "#07030ac2", "#0603095a", "#06030900"]);
  material(scene, "spark", ["#fff", "#ffffbe", "#ffdc83ad", "#ff7b4600"]);
}

class Hall extends Phaser.Scene {
  constructor(host, scale) {
    super("Ember Hall");
    this.host = host;
    this.k = scale;
    this.sprites = new Map();
    this.shots = new Map();
    this.seen = new WeakSet();
    this.castle = 0;
    this.phase = 0;
  }

  preload() {
    this.load.on("loaderror", () => {
      this.failed = true;
    });
    for (const texture of ["actors", "gate", "depths"]) this.load.image(texture, asset(texture + ".webp"));
  }

  create() {
    if (this.failed) {
      this.host.error();
      return;
    }
    prepare(this);
    this.back = this.add.image(0, 0, "gate").setOrigin(0);
    this.fires = [];
    // Depths 50–270 belong to the actors. Feet define their order.
    this.floor = this.add.graphics().setScale(this.k).setDepth(6);
    this.glyphs = this.add.graphics().setScale(this.k).setDepth(280);
    this.sparks = this.add
      .particles(0, 0, "spark", {
        emitting: false,
        lifespan: { min: 170, max: 430 },
        maxParticles: 100,
        speed: { min: 65, max: 275 },
        gravityY: 180,
        angle: { min: -160, max: 20 },
        alpha: { start: 1, end: 0 },
        scale: { start: 0.085, end: 0 },
        blendMode: ADD,
      })
      .setDepth(285);
    this.ashes = this.add
      .particles(0, 0, "spark", {
        x: { min: 0, max: width * this.k },
        y: { min: 20, max: height * this.k },
        speedX: { min: -8, max: 26 },
        speedY: { min: -60, max: -9 },
        lifespan: 3300,
        scale: { start: 0.045, end: 0.005 },
        alpha: { start: 0.9, end: 0 },
        frequency: 71,
        blendMode: ADD,
        emitting: !reduced,
      })
      .setDepth(290);
    if (!reduced) this.ashes.fastForward(2500, 50);
    this.events.once("render", () => this.host.ready());
  }

  light(name, x, y, size, level) {
    return this.add
      .image(x * this.k, y * this.k, name)
      .setDisplaySize(size * this.k, size * this.k)
      .setBlendMode(ADD)
      .setDepth(level);
  }

  enter(number) {
    const room = rooms[number - 1];
    this.castle = number;
    if (number === 1) this.back.setTexture("gate");
    else this.back.setTexture("depths", room.texture);
    this.back.setDisplaySize(width * this.k, height * this.k);
    for (const fx of this.fires) fx.destroy();
    this.fires = room.torches.map(([x, y]) => this.light(room.color, x, y, 50, 1));
    if (number === 2) this.fires.push(this.light("ice", 192, 35, 78, 1));
    if (number === 3) this.fires.push(this.light("fire", 192, 49, 72, 1));
    if (number > 1 && !reduced) this.cameras.main.fadeIn(270, 28, 15, 16);
  }

  // Shadow, halo and character reuse the same Phaser objects for the entire life.
  summon(actor) {
    const name = actor.type || "archer";
    const size = { archer: 40, guard: 33, mage: 36, king: 55 }[name];
    const magic = name === "archer" ? "fire" : name === "guard" ? "ice" : "arcane";
    return {
      size,
      phase: this.phase++ * 2.41,
      x: actor.x,
      y: actor.y,
      shadow: this.add
        .image(0, 0, "shadow")
        .setDisplaySize(size * this.k, size * this.k * 0.28)
        .setDepth(5),
      body: this.add.sprite(0, 0, "actors", name).setDisplaySize(size * this.k, size * this.k),
      halo: this.light(magic, 0, 0, size * 1.6, 4),
      focus: this.light(magic, 0, 0, size * 0.66, 260),
    };
  }

  pose(actor, player, time) {
    const { k } = this;
    const isPlayer = actor === player;
    const boss = actor.type === "king";
    let view = this.sprites.get(actor);
    if (!view) this.sprites.set(actor, (view = this.summon(actor)));
    const { size, body, halo, focus, shadow, phase } = view;
    const { x, y } = actor;
    const side = (isPlayer ? Math.cos(player.aim ?? 0) : player.x - x) < 0 ? -1 : 1;
    const walking = view.x !== x || view.y !== y;
    const wave = reduced ? 0 : Math.sin(time * (walking ? 14 : 3.2) + phase);
    const stagger = Math.max(0, actor.flash || 0) / 0.09;
    const swift = isPlayer && actor.dash > 0;
    const power = !isPlayer && actor.type !== "guard" ? Math.max(0, 1 - actor.fire / 0.65) : 0;
    const pulse = isPlayer ? Math.max(0, (actor.fire - 0.13) * 5) : power;
    const lift = actor.type === "mage" ? 3 + wave * 2 : walking ? Math.abs(wave) * 1.2 : wave * 0.32;
    const yBody = y - size * 0.12 - lift;
    body
      .setPosition((x - side * stagger * 2) * k, yBody * k)
      .setDepth(y + 10)
      .setFlipX(side < 0)
      .setAngle(side * (swift ? 14 : wave * (walking ? 2.2 : 0.6) - stagger * 7 - pulse * 4));
    shadow.setPosition(x * k, (y + size * 0.29) * k);
    halo.setPosition(x * k, y * k).setAlpha((isPlayer ? 0.43 : 0.14) + pulse * 0.35 + stagger * 0.4);
    focus
      .setPosition(
        (x + side * size * (actor.type === "mage" ? -0.19 : 0.33)) * k,
        (yBody - size * (actor.type === "mage" ? 0.36 : 0.12)) * k,
      )
      .setAlpha(0.18 + pulse * 0.72 + stagger * 0.45);
    view.x = x;
    view.y = y;

    const floor = this.floor;
    if (isPlayer) {
      // The amber arc shows dash recharge even when looking at the player.
      const base = y + size * 0.27;
      floor.lineStyle(0.7, 0x341611, 0.95).strokeEllipse(x, base, 28, 10);
      floor.lineStyle(0.62, 0xffd087, 0.95);
      const progress = 1 - player.cooldown / this.recharge;
      floor.beginPath();
      for (let i = 0; i <= 36 * progress; i++) {
        const a = (i * tau) / 36 - Math.PI / 2;
        const px = x + Math.cos(a) * 14,
          py = base + Math.sin(a) * 5;
        if (!i) floor.moveTo(px, py);
        else floor.lineTo(px, py);
      }
      floor.strokePath();
      if (player.shield > 0)
        this.glyphs
          .lineStyle(0.55, 0xffe0a0, Math.min(0.8, player.shield * 3))
          .strokeCircle(x, y - 3, 17);
    } else {
      if (actor.slow > 0) floor.lineStyle(0.6, 0x89e9ff, 0.8).strokeEllipse(x, y + size * 0.3, 20, 7);
      if (power) {
        // Telegraph the firing line (or radial volley) before the projectile spawns.
        const n = boss ? (actor.hp > actor.max / 2 ? 8 : 11) : 1;
        const aim = Math.atan2(player.y - y, player.x - x);
        for (let i = 0; i < n; i++) {
          const a = aim + (tau * i) / n,
            c = Math.cos(a),
            s = Math.sin(a);
          const len = boss ? 43 : Math.min(95, Math.hypot(player.x - x, player.y - y));
          floor
            .lineStyle(0.65, 0xf5a7ff, 0.28 + power * 0.6)
            .lineBetween(x, y, x + c * len, y + s * len);
        }
      }
      if (!boss && actor.hp < actor.max) {
        const top = y - size * 0.63 - 3;
        this.glyphs.fillStyle(0x0b060c).fillRect(x - 9, top, 18, 2.2);
        this.glyphs
          .fillStyle(stagger ? 0xffefd8 : 0xe26a65)
          .fillRect(x - 8.7, top + 0.35, (17.4 * actor.hp) / actor.max, 1.5);
      }
    }
  }

  projectile(b, friendly) {
    const { x, y, dir } = b;
    const dx = Math.cos(dir),
      dy = Math.sin(dir),
      g = this.glyphs;
    let light = this.shots.get(b);
    if (!light) {
      light = this.light(friendly ? "fire" : "arcane", x, y, friendly ? 19 : 23, 271);
      this.shots.set(b, light);
    }
    light.setPosition(x * this.k, y * this.k);
    if (friendly) {
      g.lineStyle(2, 0xff5714, 0.8).lineBetween(x, y, x - dx * 21, y - dy * 21);
      g.lineStyle(0.9, 0xfffacc).lineBetween(x + dx * 3, y + dy * 3, x - dx * 16, y - dy * 16);
      g.fillStyle(0xffffff).fillCircle(x, y, 1.85);
    } else {
      g.lineStyle(1.2, 0xb842ff, 0.74).lineBetween(x, y, x - dx * 10, y - dy * 10);
      g.fillStyle(0x9c28fa).fillCircle(x, y, 3.9);
      g.lineStyle(0.6, 0xffdeff).strokeCircle(x, y, 4);
      g.fillStyle(0xfff8ff).fillCircle(x, y, 2);
    }
  }

  effect(fx) {
    const { x, y, type, age } = fx;
    const t = age / 0.35;
    if (type === "trail") {
      this.floor.fillStyle(0xffdd83, 0.36 * (1 - t)).fillEllipse(x, y, 12 * (1 - t), 16 * (1 - t));
      return;
    }
    const harm = type === "harm",
      blast = type === "blaze",
      death = type === "shatter";
    if (!this.seen.has(fx)) {
      this.seen.add(fx);
      if (!reduced) {
        this.sparks.explode(death || blast ? 17 : 6, x * this.k, y * this.k);
        if (harm) this.cameras.main.shake(100, 0.005);
      }
    }
    this.glyphs
      .lineStyle(0.85, harm ? 0xff6060 : death ? 0xafc9fe : 0xffcf6c, 1 - t)
      .strokeCircle(x, y, 2 + (blast ? 56 : death ? 19 : 10) * Math.sqrt(t));
  }

  update(_, delta) {
    if (this.failed) return;
    const { run, clock } = this.host.advance(delta);
    if (run.room !== this.castle) this.enter(run.room);
    const playing = run.state === "play" || run.state === "ready";
    this.ashes.setActive(playing);
    this.sparks.setActive(playing);
    if (!playing) return;
    this.recharge = run.build.includes("step") ? 0.9 : 1.8;
    this.fires.forEach((f, i) =>
      f.setAlpha(
        0.33 + (reduced ? 0 : 0.11 * Math.sin(clock * 15 + i * 2) + 0.06 * Math.sin(clock * 25 + i)),
      ),
    );
    this.floor.clear();
    this.glyphs.clear();
    for (const [e, view] of this.sprites) {
      if (e !== run.player && !run.enemies.includes(e)) {
        for (const obj of [view.body, view.shadow, view.halo, view.focus]) obj.destroy();
        this.sprites.delete(e);
      }
    }
    for (const [b, light] of this.shots) {
      if (!run.orbs.includes(b) && !run.arrows.includes(b)) {
        light.destroy();
        this.shots.delete(b);
      }
    }
    this.pose(run.player, run.player, clock);
    for (const e of run.enemies) this.pose(e, run.player, clock);
    for (const b of run.arrows) this.projectile(b, true);
    for (const b of run.orbs) this.projectile(b, false);
    for (const fx of run.effects) this.effect(fx);
  }
}

export function boot(parent, host) {
  const scale = parent.clientWidth < 565 ? 2 : 3;
  new Phaser.Game({
    type: Phaser.CANVAS,
    width: width * scale,
    height: height * scale,
    loader: { imageLoadType: "HTMLImageElement" },
    fps: { smoothStep: false },
    parent,
    autoFocus: false,
    banner: false,
    backgroundColor: "#100e10",
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false },
    scene: new Hall(host, scale),
  });
}
